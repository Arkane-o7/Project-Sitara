"""Track the same open-water capsule through the gate and into a drained fixture."""
import argparse
import math
from pathlib import Path
from tow import sample, line, nav, ARRIVAL, boat
from portable import run, commands, equivalent, PILOT

BEGIN = ARRIVAL+500
CROSSING, ALIGNED = 275051, 276245
LATCH = ARRIVAL+3700
CLOSED = LATCH+360
BEARING, DRY = 278073, 281525


def order(t, n, value):
    return nav(t, n, value, 46)


def well(row):
    return row['state']['recovery']['well']


transfer = line+[sample(ARRIVAL), order(ARRIVAL, 12, 1)]
haul = transfer+[sample(BEGIN), order(BEGIN, 13, 2)]
cradle = haul+[sample(LATCH), order(LATCH, 14, 4), order(LATCH, 15, 5)]
drain = cradle+[sample(CLOSED), order(CLOSED, 16, 6)]
shelter = drain+[sample(DRY)]


def check_lines(w):
    assert len(w['lines']) == 5
    for i, l in enumerate(w['lines']):
        assert l['index'] == i and l['capacity'] == (5200 if not i else 3200)
        assert 0 <= l['tension'] <= l['capacity']
        assert math.dist(l['force'], [-v for v in l['reaction']]) < 1e-8
        assert abs(math.hypot(*l['force'])-l['tension']) < 1e-7
        length = math.dist(l['eye'], l['bridle'])
        assert abs(length-l['length']) < 1e-8 and l['rest'] <= length+1e-8
        if l['tension'] > .01:
            assert l['length'] > l['rest']


def entry(exe, restore):
    ticks = (BEGIN+400, CROSSING-1, CROSSING, CROSSING+1, ALIGNED-1, ALIGNED, LATCH)
    before = haul+[sample(t) for t in ticks[:2]]+['save']
    after = [sample(t) for t in ticks[2:]]+[order(LATCH, 14, 4), 'save']
    rows = run(exe, before+after+[f'seek {CROSSING-1}', 'live'])
    command = rows[len(line)+1]
    assert well(command)['start'] == str(ARRIVAL)
    assert well(command)['local'][1] > 55 and well(command)['clear'] is None
    assert command['state']['r'] == rows[len(line)]['state']['r']
    assert command['state']['v'] == rows[len(line)]['state']['v']
    assert command['state']['recovery']['tow']['line'] is None
    transit, before_gate, save = rows[len(haul):len(before)]
    cross, inside, pending, aligned, end, capture, saved, past, live = rows[len(before):]
    assert transit['state']['limit'] == 8 and past['state'] == before_gate['state']
    assert well(before_gate)['entered'] is None and well(before_gate)['local'][1] > 0
    assert well(cross)['entered'] == str(CROSSING) and well(cross)['local'][1] <= 0
    assert cross['state']['limit'] == inside['state']['limit'] == 1
    assert math.dist(well(inside)['local'], well(before_gate)['local']) < .16
    assert boat(before_gate)['visible'] and not boat(cross)['visible'] and not boat(inside)['visible']
    assert boat(before_gate)['local']['epoch'] == boat(inside)['local']['epoch']
    assert boat(inside)['range'] is not None and boat(pending)['range'] is None
    for row in [transit, before_gate, cross, inside, pending, aligned, end]:
        check_lines(well(row))
    assert well(pending)['ready'] is None and well(aligned)['ready'] == str(ALIGNED)
    assert .4 < well(end)['tightest'] < 2 and 1000 < well(end)['peak'] < 4000
    assert abs(well(end)['local'][1]+26.) < .2 and abs(well(end)['local'][0]) < .1
    assert well(capture)['secured'] == str(LATCH) and capture['state']['phase'] == 'secured'
    assert capture['state'] == live['state'] and well(live)['lines'] == []
    if restore:
        replay = run(exe, ['restore '+save['save']]+after)
        assert replay[0]['state'] == before_gate['state'] and replay[-1] == saved
    print('Ship changeover, five pull-only lines, gate crossing, alignment and latch passed.')
    return rows


def empty(exe, restore):
    ticks = [CLOSED+100, BEARING-1, BEARING, BEARING+600, BEARING+1200, DRY-1, DRY]
    prefix = cradle+[sample(LATCH+180), sample(CLOSED), order(CLOSED, 16, 6)]
    before = prefix+[sample(t) for t in ticks[:4]]+['save']
    after = [sample(t) for t in ticks[4:]]+['save']
    rows = run(exe, before+after)
    half, closed, pump = rows[len(cradle):len(prefix)]
    assert well(half)['gate'] == .5 and well(closed)['gate'] == 1
    assert well(closed)['closed'] == str(CLOSED) and well(pump)['drain'] == str(CLOSED)
    water, off, on, partial, saved = rows[len(prefix):len(before)]
    later, drying, dry, final = rows[len(before):]
    assert water['state']['limit'] == 20 and on['state']['limit'] == 1
    assert well(off)['bearing'] is None and off['state']['sea']['afloat']
    assert well(on)['bearing'] == str(BEARING) and not on['state']['sea']['afloat']
    assert 0 < well(on)['support'] < well(partial)['support'] < well(later)['support']
    last_depth = 1.65
    for row in (water, off, on, partial, later, drying, dry):
        w = well(row)
        s = row['state']
        wet = s['sea']['water']
        under = wet['volume']+wet['bagVolume']+s['recovery']['tow']['volume']
        liquid = w['width']*w['length']*w['depth']-under
        assert abs(liquid+w['pumped']-w['available']) < .001
        assert 0 <= w['depth'] <= last_depth and 0 <= w['pumped'] <= w['available']
        last_depth = w['depth']
    x = well(dry)
    assert 1200 < x['available'] < 1300 and x['pumped'] == x['available']
    assert well(drying)['dry'] is None and x['dry'] == str(DRY) and x['tightest'] > .5
    assert dry['state']['phase'] == 'deck' and dry['state']['recovery']['draw'] == 0
    assert abs(dry['state']['proper']*dry['state']['mass']-x['support']) < 1.
    assert dry['state']['habitat']['cabinJ'] < water['state']['habitat']['cabinJ']
    assert math.hypot(*x['velocity']) < .01 and dry['state']['wind'] == [0, 0, 0]
    if restore:
        replay = run(exe, ['restore '+saved['save']]+after)
        assert replay[0]['state'] == partial['state'] and replay[-1] == final
    print(f'Gate sealed, {x["pumped"]:.2f} cubic metres removed, cradle {x["support"]:.2f} N, dry at {DRY}.')
    return rows


def ease(exe, restore):
    let_go, resume = ARRIVAL+1260, ARRIVAL+1800
    end = ARRIVAL+5000
    after = [sample(resume), order(resume, 15, 2), sample(end)]
    rows = run(exe, haul+[sample(let_go), order(let_go, 14, 3), 'save']+after)
    full, slack, saved, drift, pull, finish = rows[-6:]
    assert well(full)['moving'] and not well(slack)['moving'] and well(pull)['moving']
    assert sum(l['tension'] for l in well(drift)['lines']) < .01
    assert math.dist(well(slack)['local'], well(drift)['local']) > 4.
    assert int(well(finish)['entered']) > CROSSING+200 and well(finish)['ready']
    if restore:
        replay = run(exe, ['restore '+saved['save']]+after)
        assert replay[0]['state'] == slack['state'] and replay[1:] == rows[-3:]
    print('Ease for 27 s, drift, reapply tension, late stern crossing and alignment passed.')
    return rows


def adrift(exe, restore):
    rows = run(exe, transfer+[sample(ARRIVAL+30000), 'save', f'branch {BEGIN-1} 2',
                              sample(BEGIN), order(BEGIN, 13, 2), sample(LATCH)])
    failure, saved, branch, _, _, success = rows[-6:]
    assert failure['state']['cause'] == 'well-adrift' and not well(failure)['entered']
    assert well(branch)['clear'] and well(success)['ready'] and success['state']['branch'] == 2
    if restore:
        assert run(exe, ['restore '+saved['save']])[0]['state'] == failure['state']
    print('Drift beyond reach, rewind after transfer, send haul order and recover to fixture passed.')
    return rows


def guards(exe, restore):
    trials = [('cmd 0 1 1 6 46 1', 6)] + [(c, 0) for c in line] + [
        (sample(ARRIVAL-1), 0), (order(ARRIVAL-1, 12, 1), 5), (sample(ARRIVAL), 0),
        (order(ARRIVAL, 12, 0), 1), (order(ARRIVAL, 12, 1.5), 1),
        (f'cmd {ARRIVAL} 12 7 1 46 1', 6), (order(ARRIVAL, 12, 1), 0),
        (order(ARRIVAL, 13, 2), 5), (order(ARRIVAL, 13, 1), 5), (sample(BEGIN), 0),
        (order(BEGIN, 13, 3), 5), (order(BEGIN, 13, 2), 0), (sample(ALIGNED-1), 0),
        (order(ALIGNED-1, 14, 4), 5), (sample(LATCH), 0), (order(LATCH, 14, 5), 5),
        (order(LATCH, 14, 4), 0), (order(LATCH, 15, 4), 5), (order(LATCH, 15, 6), 5),
        (order(LATCH, 15, 5), 0), (sample(CLOSED-1), 0), (order(CLOSED-1, 16, 6), 5),
        (sample(CLOSED), 0), (order(CLOSED, 16, 6), 0), (order(CLOSED, 17, 6), 5)]
    rows = commands(exe,trials)
    assert well(rows[-1])['drain'] == str(CLOSED)
    print('Desk, time, team clearance, latch, gate and drainage interlocks passed.')
    return rows


if __name__ == '__main__':
    tests = (entry, empty, ease, adrift, guards)
    parser = argparse.ArgumentParser()
    parser.add_argument('--native', type=Path, default=PILOT)
    parser.add_argument('--wasm', type=Path)
    parser.add_argument('--restore', action='store_true')
    parser.add_argument('--case', choices=[t.__name__ for t in tests])
    args = parser.parse_args()
    for test in tests:
        if not args.case or test.__name__ == args.case:
            native = test(args.native, args.restore)
            if args.wasm:
                equivalent(native, test(args.wasm, args.restore), {})
                print(test.__name__, 'native/WASM snapshots and events match')
