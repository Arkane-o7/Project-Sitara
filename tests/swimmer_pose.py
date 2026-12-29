"""Audit every in-water presentation tick without assuming the event times.

Run against a pilot and optionally compare with the report from a prior build.
The mission hash excludes exactly one presentation transform and nothing else.
"""
from argparse import ArgumentParser
from hashlib import sha256
import json
import math
from pathlib import Path
from mission import connection
from recovery_scene import dot, eci

MASK = (0., .197, .208)


def digest(obj):
    return sha256(json.dumps(obj, sort_keys=True, separators=(',', ':'),
                             allow_nan=False).encode('utf8')).hexdigest()


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return y*k-z*j, z*i-x*k, x*j-y*i


def rotate(q, v):
    w, *u = q
    t = cross(u, v)
    return [x+2*(w*y+z) for x, y, z in zip(v, t, cross(u, t))]


def course(a, b, n):
    def tangent(v):
        return [i-j*dot(v, n) for i, j in zip(v, n)]
    a, b = tangent(a), tangent(b)
    return math.degrees(math.atan2(dot(n, cross(a, b)), dot(a, b)))


def vector(a, b):
    return [x-y for x, y in zip(a, b)]


def examine(exe):
    states, visual, step, heave, bearing = {}, {}, {}, {}, {}
    with connection(exe) as send:
        send('prepare 7')
        send('work 5146158')
        run = send('adopt')
        record = digest(send('save')['save'])
        events = {e['kind']: int(e['tick']) for e in run['events']}
        start, meet, secured, end = [events[k] for k in
            ('swimmer-away', 'recovery-buoy', 'buoy-secured', 'swimmer-aboard')]
        assert start < meet < secured < end
        last = None
        for t in range(start-1, end+1):
            row = send(f'seek {t}')
            s = row['state']
            assert int(s['tick']) == t
            tow = s['recovery']['tow']
            poses = s['recovery']['view']['poses']
            in_water = start <= t < end
            assert bool(tow['inWater']) == in_water
            assert sum(p['id'] == 'REC.Swimmer' for p in poses) == int(in_water)
            assert sum(p['id'] == 'REC.Diver' for p in poses) == int(not in_water)
            if in_water:
                actor = next(p for p in poses if p['id'] == 'REC.Swimmer')
                q, r = actor['q'], actor['r']
                assert math.isclose(dot(q, q), 1., abs_tol=1e-9)
                up = eci(s, tow['swimmer'])
                radial = dot(up, r)-s['radius']
                offset = vector(r, [v*dot(up, r) for v in up])
                assert math.hypot(*offset) < .13
                mask = radial + dot(rotate(q, MASK), up)
                assert abs(mask) < 1.5
                boat = next(p for p in poses if p['id'] == 'REC.Boat')
                heading = rotate(q, (0, 1, 0))
                if t <= meet or secured-2 <= t <= secured+70 or t == end-1:
                    bearing[t] = (course(heading, vector(s['r'], r), up),
                                  course(heading, vector(boat['r'], r), up))
                if last:
                    step[t] = math.degrees(2*math.acos(min(1., abs(dot(q, last[0])))))
                    heave[t] = abs(radial-last[1])
                last = q, radial
                visual[t] = digest(actor)
                poses.remove(actor)
            states[t] = digest(row)
        for t in (end-1, secured+1, secured, meet+1, meet, start):
            poses = send(f'seek {t}')['state']['recovery']['view']['poses']
            assert digest(next(p for p in poses if p['id'] == 'REC.Swimmer')) == visual[t]
        assert send('live')['state'] == run['state']
        assert digest(send('save')['save']) == record
    report = {'record': record, 'mission': digest(states), 'poses': digest(visual),
              'ticks': [start, meet, secured, end]}
    print(json.dumps(report))
    print(len(step), 'steps, peak degrees/tick', max(step.values()), 'at', max(step, key=step.get),
          'peak radial m/tick', max(heave.values()), 'at', max(heave, key=heave.get))
    for t in (start, meet, secured-1, secured, secured+14, secured+29, secured+50, end-1):
        print(t, 'degrees to capsule, boat', *[round(a, 2) for a in bearing[t]])
    return report, step, heave, bearing


def main():
    args = ArgumentParser()
    args.add_argument('pilot', type=Path)
    args.add_argument('--out', type=Path)
    args.add_argument('--before', type=Path)
    args.add_argument('--peer', type=Path)
    p = args.parse_args()
    result, step, heave, bearing = examine(p.pilot)
    if p.out:
        with p.out.open('x') as f:
            json.dump(result, f, indent=2)
    if p.before:
        old = json.loads(p.before.read_text())
        for key in ('ticks', 'record', 'mission'):
            assert result[key] == old[key], key
        print('unchanged save, flight, events and other transforms')
    if p.peer:
        assert result == json.loads(p.peer.read_text())
        print('peer matched every tick including swimmer poses')
    start, meet, secured, end = result['ticks']
    # Per-tick continuity budgets for a composed shot at 20 Hz. They are
    # art direction checks for this seed, not medical or operational limits.
    assert max(step.values()) < 12., max(step, key=step.get)
    assert max(heave.values()) < .09, max(heave, key=heave.get)
    assert abs(bearing[meet][0]) < 20 and abs(bearing[secured-1][0]) < 20
    assert abs(bearing[secured+50][1]) < 20 and abs(bearing[end-1][1]) < 20


if __name__ == '__main__':
    main()
