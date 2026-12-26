"""Check the exported interchange, independent of Blender, on every rebuild."""
import collections
import hashlib
import json
import math
from pathlib import Path
import struct
import sys

def require(condition, message):
    if not condition:
        raise ValueError(message)

def validate(folder):
    manifest = json.loads((folder / "assembly.json").read_text())
    require(manifest["unit"] == "m" and manifest["blender"] == "east north up", "unit/basis")
    components = {part["id"]: part for part in manifest["parts"]}
    stages = {"HS.1", "HS.2", "LC", "CY", "SM", "CM", "ES"}
    require(stages <= components.keys(), "missing stage")
    lo, hi = [components[x]["bounds_enu"] for x in stages], 53
    require(abs(min(pair[0][2] for pair in lo)) < 1e-5 and
            abs(max(pair[1][2] for pair in lo)-hi) < 1e-5, "vehicle height without mount")
    for part in components.values():
        require(part["provenance"] and part["sockets"] is not None, part["id"])
    for path in manifest["files"]:
        raw = (folder / path).read_bytes()
        require(hashlib.sha256(raw).hexdigest() == manifest["files"][path], path)
        magic, version, size, length, kind = struct.unpack_from("<4s4I", raw)
        require(magic == b"glTF" and version == 2 and size == len(raw) and kind == 0x4e4f534a, path)
        gltf = json.loads(raw[20:20 + length])
        buffer = raw[28 + length:]
        nodes = gltf["nodes"]
        def find(name):
            return next(node for node in nodes if node["name"] == name)
        triangles = 0
        for node in nodes:
            if "mesh" not in node:
                continue
            extra = node["extras"]
            require(extra["part"] in components, node["name"])
            mesh = gltf["meshes"][node["mesh"]]
            for primitive in mesh["primitives"]:
                positions = gltf["accessors"][primitive["attributes"]["POSITION"]]
                index = gltf["accessors"][primitive["indices"]]
                triangles += index["count"]//3
                require("material" in primitive and "NORMAL" in primitive["attributes"], node["name"])
                if extra["part"] in ("SLP", "ARM") and extra["surface"] != "services":
                    # Conservative rectangular swept envelope with 20+ cm allowance.
                    # The arm rotates 90 degrees about the root. Services separately disconnect.
                    pivot = components[extra["part"]]["pivot_enu"]
                    nearest = pivot[1] - positions["max"][2]
                    if extra["part"] == "ARM":
                        nearest = pivot[1] + positions["min"][0]
                    require(nearest >= 2.5, f"launch corridor {node['name']} reaches {nearest:.3f} m north")
                if extra["surface"] == "shell":
                    # After the exporter splits normals, reunite coincident vertices for edge tests.
                    def read(accessor, fmt):
                        view = gltf["bufferViews"][accessor["bufferView"]]
                        offset = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
                        stride = view.get("byteStride", struct.calcsize(fmt))
                        return [struct.unpack_from(fmt, buffer, offset + i*stride)
                                for i in range(accessor["count"])]
                    verts = read(positions, "<3f")
                    points = [verts[i] for i, in read(index, {5121:"B", 5123:"<H", 5125:"<I"}[index["componentType"]])]
                    edges = collections.Counter()
                    for a, b, c in zip(points[::3],points[1::3],points[2::3]):
                        edges.update(((a,b), (b,c), (c,a)))
                    require(all(a != b and n == 1 and edges[b,a] == 1 for (a,b),n in edges.items()),
                            f"open or inconsistent shell {node['name']}")
        if path.startswith("rig"):
            gauge = find("CAL.gauge")
            prim = gltf["meshes"][gauge["mesh"]]["primitives"][0]
            pos = gltf["accessors"][prim["attributes"]["POSITION"]]
            require(abs(pos["max"][1]-pos["min"][1]-1) < 1e-6, "one metre gauge")
            require(math.dist(find("CAL.socket")["translation"], [1, 3, -2]) < 1e-6, "basis conversion")
            require(find("CAL.01")["extras"]["part"] == "CAL", "orientation marker")
        if path.startswith("vehicle"):
            for stage in stages:
                require(find(stage)["extras"]["part"] == stage, stage)
        print(f"{path}: {len(nodes)} nodes, {triangles:,} triangles, {len(raw):,} bytes")
    print("PASS 53 m excluding mount, metre gauge, off-axis socket, component IDs, closed shells")

if __name__ == "__main__":
    validate(Path(sys.argv[1]))
