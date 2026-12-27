"""Intersect the actual exported escape shells with both stowed modules."""
from collections import defaultdict
import math
from pathlib import Path
import sys
import numpy as np
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tests'))
from profile import vertices


def bvh(triangles):
    return BVHTree.FromPolygons(triangles.reshape(-1, 3).tolist(),
        np.arange(3*len(triangles)).reshape(-1, 3).tolist(), all_triangles=True)


def bore(triangles):
    # Distance from the axis to any edge, accounting for the flats on
    # polygonal cylinders in the lower resolution export.
    a = triangles[:, :, :2]
    d = np.roll(a, 1, axis=1)-a
    along = np.clip(-np.sum(a*d, axis=2)/np.maximum(1e-12, np.sum(d*d, axis=2)), 0, 1)
    return np.linalg.norm(a+d*along[:, :, None], axis=2).min()


def verify(path):
    layers = defaultdict(list)
    for part, layer, tri in vertices(path, triangles=True):
        if part == 'ES' and min(z for x,y,z in tri) < 39.71:
            layers[part].append(tri)
        if part in ('SM', 'CM') or (part == 'CY' and layer == 'collar'):
            layers[part].append(tri)
    shell, service, crew = [np.asarray(layers[key]) for key in ('ES', 'SM', 'CM')]
    stowed = bvh(service)
    first = shell[:, :, 2].min()
    radial = bore(shell)
    out = max(np.linalg.norm(service[:, :, :2], axis=2).flat)
    bottom = np.min(shell[:, :, 2], axis=1)
    lip = shell[bottom < first+.55]
    collisions = []
    for j in range(1, 61):
        rise = j*.05
        if bvh(lip + (0, 0, rise)).overlap(stowed):
            collisions.append(rise)
    print(path.name, "lip z", first, "bore", radial, "service", out,
          "swept hits", len(collisions), "first", collisions[:1], "last", collisions[-1:])
    assert not collisions, "The escape system sweeps through a folded service wing"
    assert abs(first-34.44) < .0001 and radial > 2.14
    assert out < 2.11 and radial-out > .03
    assert crew[:, :, 2].max()-first < 5.27
    assert np.linalg.norm(crew[:, :, :2], axis=2).max() <= 1.75001
    collar = np.asarray(layers['CY'])
    assert len(collar) and not bvh(collar).overlap(stowed)
    assert math.isclose(collar[:, :, 2].max(), first, abs_tol=1e-5)


folder = Path(sys.argv[sys.argv.index('--')+1])
for name in ('vehicle.glb', 'vehicle-low.glb'):
    verify(folder/name)
