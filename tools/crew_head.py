"""Extract a neutral, anonymous head from MakeHuman MPFB's CC0 reference OBJ.

Optional rebuild only. Supply base.obj at the revision in assets/credits.csv.
Keep just the body surface above the collar, omitting rig geometry and helpers.
"""
import hashlib
from pathlib import Path
import sys


def extract(source, output):
    data = source.read_bytes()
    if hashlib.sha256(data).hexdigest() != "8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c":
        raise ValueError("Unexpected MakeHuman base mesh revision")
    verts, faces = [], []
    group = ""
    for line in data.decode().splitlines():
        if line.startswith("v "):
            verts.append(tuple(map(float, line.split()[1:4])))
        elif line.startswith("g "):
            group = line.split()[1]
        elif line.startswith("f ") and group == "body":
            face = [int(v.split("/")[0])-1 for v in line.split()[1:]]
            if min(verts[i][1] for i in face) > 5.98:
                faces.append(face)
    ids = {v: i for i, v in enumerate(sorted(set().union(*faces)), 1)}
    with output.open("w") as out:
        out.write("# CC0 MakeHuman MPFB head subset, decimetres. See assets/credits.csv and tools/crew_head.py.\n")
        for k in ids:
            out.write("v %.4f %.4f %.4f\n" % verts[k])
        for row in faces:
            out.write("f "+" ".join(str(ids[v]) for v in row)+"\n")


if __name__ == "__main__":
    extract(Path(sys.argv[1]), Path(__file__).resolve().parents[1]/"assets/crew/head.obj")
