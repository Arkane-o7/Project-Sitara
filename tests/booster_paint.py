"""Read both भारत signs from the exported triangles, looking at each face head on."""
from pathlib import Path
import sys

from profile import vertices


def contains(triangle, x, y):
    # Screen coordinates increase downwards. Reject back-facing triangles.
    return all((b[0]-a[0])*(y-a[1]) - (b[1]-a[1])*(x-a[0]) <= 1e-8
               for a, b in zip(triangle, triangle[1:]+triangle[:1]))


def check(path):
    signs = {"HS.1": [], "HS.2": []}
    for part, layer, points in vertices(path, triangles=True):
        if part not in signs or layer != "paint":
            continue
        side = 1 if part == "HS.2" else -1
        if all(side*north < -1 and 14.6 < z < 18 for _, north, z in points):
            signs[part].append([(side*x-3.92, 17.61-z) for x, _, z in points])

    # Probe in metres on the front elevation, independently of the glyph paths.
    # A loop over an open lower bowl used to turn भ into a different silhouette.
    for part, triangles in signs.items():
        def painted(x, y):
            return any(contains(t, x, y) for t in triangles)
        for name, x, y, expected in [
            ("loop", -.29, .09, False), ("loop rim", -.39, .09, True),
            ("lower stroke", -.21, .37, True), ("below stroke", -.21, .56, False),
            ("join", -.08, .32, True), ("headline", .21, .02, True),
            ("stem", .056, .52, True), ("gap", .2, .52, False),
            ("vowel", .34, .52, True), ("र", .05, 1.18, True),
            ("त", .13, 2.57, True),
        ]:
            if painted(x, y) != expected:
                raise ValueError(f"{path.name} {part} भारत failed at {name} ({x}, {y})")
        print(path.name, part, "भारत verified")


if __name__ == "__main__":
    for filename in ("vehicle.glb", "vehicle-low.glb"):
        check(Path(sys.argv[1])/filename)
