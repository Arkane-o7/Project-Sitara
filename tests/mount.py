"""Visibility from the physical flight optics in the two exported vehicle meshes."""
import json
import math
from pathlib import Path
import sys

from profile import vertices


def sub(a, b):
    return (a[0]-b[0], a[1]-b[1], a[2]-b[2])


def dot(a, b):
    return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]


def cross(a, b):
    return a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]


def hit(triangles, eye, ray):
    # Two-sided Möller–Trumbore, nearest positive distance in metres.
    ray = tuple(v / math.hypot(*ray) for v in ray)
    nearest = (math.inf, None, None)
    for name, layer, (a,b,c) in triangles:
        e, f = sub(b,a), sub(c,a)
        p = cross(ray, f)
        det = dot(e,p)
        if abs(det) < 1e-11:
            continue
        offset = sub(eye,a)
        u = dot(offset,p)/det
        if u < 0 or u > 1:
            continue
        q = cross(offset,e)
        v = dot(ray,q)/det
        if v < 0 or u+v > 1:
            continue
        d = dot(f,q)/det
        if 0 < d < nearest[0]:
            nearest = d, name, layer
    return nearest


def check(folder):
    assembly = json.loads((folder/"assembly.json").read_text())
    sockets = {p["id"]:p["sockets"] for p in assembly["parts"]}
    lenses = [("CY","west","HS.1"), ("CY","east","HS.2"),
              ("HS.1","rear","CY"), ("HS.2","rear","CY")]
    for part, tag, _ in lenses:
        for key in ["Eye","Look","Up"]:
            assert tag+key in sockets[part], f"missing {part}.{tag+key}"
    for asset in ("vehicle.glb","vehicle-low.glb"):
        tris = list(vertices(folder/asset, triangles=True))
        for part, tag, target in lenses:
            eye, aim, up = [sockets[part][tag+key] for key in ["Eye","Look","Up"]]
            fwd = sub(aim,eye)
            assert math.hypot(*cross(fwd,sub(up,eye)))>.9
            d, first, layer = hit(tris,eye,fwd)
            print(asset,part,tag,round(d,3),first,layer)
            assert first==target and 3.5<d<16, (part,tag,d,first,layer)
            if part=="CY":
                assert layer=="crown"
            d, first, layer = hit(tris,eye,sub(eye,aim))
            assert first==part and layer=="optics" and .005<d<.04, (part,tag,d,first,layer)


if __name__ == "__main__":
    check(Path(sys.argv[1] if len(sys.argv)>1 else "build/assets"))
