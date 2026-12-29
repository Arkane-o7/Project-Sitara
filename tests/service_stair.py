"""Check the walked approach against actual exported geometry in metres."""
import sys
from pathlib import Path

import numpy as np

from approach_pad import tops, triangles
from portable import run


def walk(pilot):
    steps = ['cmd 0 1 1 5 57 0', 'cmd 0 2 1 5 57 6', 'advance 2500 0',
             'cmd 2500 3 1 5 57 5', 'advance 3070 0', 'cmd 3070 4 1 5 57 5']
    states = run(pilot, steps + [f'advance {k} 0' for k in range(3072, 4491, 2)])
    samples = []
    for state in states[len(steps)-1:]:
        trip = state['state']['prep']['trip']
        samples.append(trip['feet'])
        if trip['stage'] == 'deck':
            break
        assert trip['stage'] == 'walk'
    assert samples[0] == [-27.85, -21.96, -7] and samples[-1] == [0, 4.25, 0]
    return np.array(samples)


def intersects(face, a, b):
    """Separating axes for a triangle and the swept axis-aligned body box.

    The three coordinate axes have already been tested in the broad pass.
    Check the face normal and the nine edge cross products. This retains
    oblique stringers as obstructions only at their actual height.
    """
    if np.any(face.max(axis=0) < a) or np.any(face.min(axis=0) > b):
        return False
    half = (b - a) / 2
    p = face - (a + b) / 2
    edges = np.roll(p, 1, axis=0) - p
    axes = np.vstack((np.cross(edges[0], edges[1]),
                      np.cross(edges[:, None, :], np.eye(3)).reshape(9, 3)))
    proj = p @ axes.T
    width = abs(axes) @ half
    return not np.any((proj.min(axis=0) > width) | (proj.max(axis=0) < -width))


def survey(faces, ids):
    """Independent width ratios from G142, then the actual contact seam."""
    def limits(part):
        a = faces[ids == part]
        assert len(a), part
        return a.min(axis=(0,1)), a.max(axis=(0,1))

    left, right = limits('SERVICE.lintel')
    near, far = limits('SERVICE.green')
    start, end = limits('SERVICE.exposed')
    # Pixel ratios in the G142 front comparison. The rail is further
    # from the lens than the door. Leave allowance for that baseline.
    width = far[0] - near[0]
    opening = right[0] - left[0]
    height = left[2] + 7
    assert abs(opening / width - 35 / 100) < .065
    assert abs(opening / height - 35 / 79) < .05
    assert abs((end[0] - start[0]) / width - 36 / 100) < .065
    lip = limits('SERVICE.lip')[1][1]
    sill, edge = limits('MOUNT.stair-sill')
    seam = sill[1] - lip
    assert .015 < seam < .025 and abs(edge[1] + 9.75) < 1.e-5
    assert .03 < left[2] + 7 - 1.92
    print('portal %.3f x %.3f m, exposed width %.3f m, fixed seam %.2f mm' %
          (opening, height, end[0]-start[0], seam*1000))


def inspect(path, route):
    faces, ids = triangles(path)
    survey(faces, ids)
    lo, hi = faces.min(axis=1), faces.max(axis=1)
    keep = (hi[:, 1] > -22.5) & (lo[:, 1] < 4.8) & (hi[:, 2] > -7.15)
    faces, ids, lo, hi = (a[keep] for a in (faces, ids, lo, hi))
    contacts, missed = {}, []
    max_delta = 0.
    # The route follows the mean slope. Support under the two feet must
    # be within one half riser. Retain the hard flat-ground tolerance.
    for start, end in zip(route, route[1:]):
        x, y, z = start
        slope = -6.9999 < z < -.0001
        near = ((hi[:, 0] > min(x, end[0]) - .31) & (lo[:, 0] < max(x, end[0]) + .31)
                & (hi[:, 1] > min(y, end[1]) - .31) & (lo[:, 1] < max(y, end[1]) + .31))
        floor = faces[near & (hi[:, 2] >= z - .12) & (lo[:, 2] <= z + .12)]
        for dx in (-.115, .115):
            surface = tops(floor, x + dx, y)
            error = np.min(abs(surface - z), initial=np.inf)
            if error > (.105 if slope else .035):
                missed.append((x + dx, y, z))
            else:
                max_delta = max(max_delta, error)
        # Sweep a suited chest, pack and helmet over the entire interval.
        # Also sweep the lower legs within one riser of the forward foot.
        for r, step in ((.30, .40), (.119, .224)):
            collision = near & (hi[:, 2] > z + step) & (lo[:, 2] < end[2] + 1.92)
            if not collision.any():
                continue
            low, high = lo[collision], hi[collision]
            block = ((high[:, 0] > min(x, end[0]) - r) & (low[:, 0] < max(x, end[0]) + r)
                     & (high[:, 1] > min(y, end[1]) - r) & (low[:, 1] < max(y, end[1]) + r))
            # Intermediate boxes also cover clearance between poses.
            for label, face in zip(ids[collision][block], faces[collision][block]):
                for i in range(4):
                    a = start + (end-start)*i/4
                    b = start + (end-start)*(i+1)/4
                    low = np.minimum(a,b) + [-r,-r,step]
                    high = np.maximum(a,b) + [r,r,1.92]
                    if intersects(face, low, high):
                        contacts.setdefault(str(label), tuple(round(float(v),3) for v in a))
    print(path.name, len(route), 'poses, missing', len(missed), missed[:1],
          'contact', contacts, 'peak tread error mm', round(max_delta * 1000, 2), flush=True)
    return not (missed or contacts)


if __name__ == '__main__':
    route = walk(Path(sys.argv[1]))
    results = [inspect(Path(sys.argv[2])/name, route) for name in ('pad.glb', 'pad-low.glb')]
    assert all(results)
