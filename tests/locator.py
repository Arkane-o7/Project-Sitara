"""Open-water flights with and without a receiver on station, including interrupted power."""
import argparse
import json
import math
from pathlib import Path
import subprocess

from portable import PILOT, run, equivalent
from return_profile import geometry
from water_return import BURN, open_water
from splash import TOUCH, sample


def reserve():
    rows = ['cmd 0 1 5 3 40 1']
    for step in open_water:
        if step.startswith('cmd '):
            c = step.split()
            c[2] = str(int(c[2])+1)
            step = ' '.join(c)
        rows.append(step)
    return rows


local = reserve()
SENT = TOUCH + 60
ARRIVED = SENT + 9
OVERDUE = TOUCH + 1200
MISSED = TOUCH + 12000


def distance(fix, state):
    _, lat, lon = geometry(state)
    a, b = map(math.radians, (fix['latitude'], lat))
    angle = math.radians(fix['longitude']-lon)
    h = math.sin(.5*(a-b))**2 + math.cos(a)*math.cos(b)*math.sin(.5*angle)**2
    return 2*state['radius']*math.asin(math.sqrt(h))


def signals(exe, restore):
    # Take the bus down one tick after transmission. Save while the radio
    # report is still in transit. Reject any early observation at the ship.
    route = local + [sample(BURN+3000), sample(199507), sample(TOUCH),
                     sample(SENT-1), sample(SENT), sample(SENT+1),
                     f'cmd {SENT+1} 8 1 1 21 -64', 'save']
    after = [sample(ARRIVED-1), sample(ARRIVED), sample(ARRIVED+500),
             f'cmd {ARRIVED+500} 9 1 1 21 64', sample(SENT+569), 'save']
    rows = run(exe, route+after)
    states = [r['state'] for r in rows]
    fixes = [s['recovery'] for s in states]
    def at(t):
        return fixes[next(i for i, s in enumerate(states) if s['tick'] == str(t))]
    ship = at(BURN+3000)['ship']
    assert ship['assigned'] and 0 < ship['speed'] <= 6
    assert at(199507)['ship']['speed'] == 0
    assert abs(at(TOUCH)['best']['range']-1800) < .001
    assert at(SENT-1)['best']['source'] == 'prediction' and not at(SENT-1)['operating']
    sent = at(SENT)
    assert sent['first'] == sent['sent'] == str(SENT) and sent['draw'] == 30
    assert sent['flash'] and sent['best'] == sent['optical'] and sent['radio'] is None
    assert at(ARRIVED-1)['radio'] is None
    assert not at(ARRIVED-1)['flash'] and not at(ARRIVED-1)['draw']
    radio = at(ARRIVED)['best']
    assert radio['source'] == 'radio' and radio['epoch'] == str(SENT)
    assert radio['received'] == str(ARRIVED) and abs(radio['uncertainty']-20.675) < 1e-8
    tx = next(s for s in states if s['tick'] == str(SENT))
    error = distance(radio, tx)
    assert 0 < error <= 20 and distance(sent['best'], tx) <= sent['best']['uncertainty']
    old = at(ARRIVED+500)['best']
    assert old['epoch'] == str(SENT) and old['uncertainty'] == radio['uncertainty'] + 37.5
    assert fixes[-1]['best']['epoch'] == str(SENT+560) and fixes[-1]['draw'] == 30
    assert sum(e['kind'] == 'locator-heard' for row in rows for e in row['events']) == 1
    if restore:
        restored = run(exe, ['restore ' + rows[len(route)-1]['save']] + after)
        assert restored[0]['state'] == states[len(route)-1]
        assert restored[1:] == rows[len(route):]
    print(f'Radio error {error:.2f} m, stale radius {old["uncertainty"]:.3f} m, power recovery passed.')
    return rows


def faults(exe, restore):
    # Disable location transmission before entry. Optical sighting survives.
    # A sibling run switches off the light instead. Rewind before both faults.
    trials = local+[sample(220000), 'cmd 220000 8 5 1 39 1', sample(SENT+100), 'save',
                    'branch 219999 2', sample(220000), 'cmd 220000 8 5 1 39 2',
                    sample(SENT), sample(ARRIVED), 'save', 'branch 219999 3', sample(ARRIVED)]
    rows = run(exe, trials)
    flash = rows[-10]['state']['recovery']
    dark = rows[-5]['state']['recovery']
    radio = rows[-4]['state']['recovery']
    twin = rows[-1]['state']['recovery']
    assert flash['fault'] == 1 and flash['draw'] == 12 and flash['radio'] is None
    assert flash['optical']['epoch'] == str(SENT+80)
    assert dark['optical'] is None and dark['first'] is None
    assert radio['fault'] == 2 and radio['draw'] == 18 and radio['first'] == str(ARRIVED)
    assert not twin['fault'] and twin['radio'] == radio['radio'] and twin['optical']
    if restore:
        for i in (-9, -3):
            replay = run(exe, ['restore ' + rows[i]['save']])
            assert replay[0]['state'] == rows[i]['state']
    print('Independent failures, visual-only, radio-only and undamaged branches passed.')
    return rows


def missed(exe, restore):
    rows = run(exe, open_water + [sample(TOUCH), sample(SENT), sample(OVERDUE-61),
                    sample(OVERDUE-60), sample(OVERDUE), 'save', sample(OVERDUE+61),
                    sample(MISSED-101), sample(MISSED-100), sample(MISSED+1), 'save'])
    touch, sent, fast, guard, overdue, _, free, later, slow, end, _ = [r['state'] for r in rows[-11:]]
    x = sent['recovery']
    assert not x['ship']['assigned'] and x['sent'] == str(SENT) and x['flash']
    assert x['best']['range'] > 1e6 and x['best']['source'] == 'prediction'
    assert fast['limit'] == free['limit'] == later['limit'] == 10
    assert guard['limit'] == overdue['limit'] == slow['limit'] == 1
    assert overdue['recovery']['overdue'] == str(OVERDUE) and overdue['recovery']['first'] is None
    assert end['tick'] == str(MISSED) and end['cause'] == 'contact-missed'
    assert end['phase'] == 'failed' and end['sea']['upright']
    assert end['recovery']['first'] is None and end['habitat']['cabinJ'] < touch['habitat']['cabinJ']
    if restore:
        replay = run(exe, ['restore ' + rows[-6]['save'], sample(MISSED+1), 'save'])
        assert replay[0]['state'] == overdue and replay[-1] == rows[-1]
    print('Distant vessel, out-of-range transmission, rate guards and failed rendezvous passed.')
    return rows


def guards(exe, restore):
    trials = [('cmd 0 1 1 3 40 1', 6), ('cmd 0 1 5 1 40 1', 6), ('cmd 0 1 5 3 40 2', 1),
              ('cmd 0 1 5 3 40 0', 5), ('cmd 0 1 1 1 38 0', 5), ('cmd 0 1 5 1 39 3', 5)]
    trials += [(c, 0) for c in local] + [
        (f'cmd {BURN} 8 5 3 40 0', 5), (f'cmd {BURN} 8 1 1 38 1', 5),
        (f'cmd {BURN} 8 1 1 39 1', 6), (f'cmd {BURN} 8 5 1 39 4', 1),
        (f'cmd {BURN} 8 5 1 39 1.5', 1), (sample(TOUCH), 0),
        (f'cmd {TOUCH} 8 5 1 39 1', 0), (f'cmd {TOUCH} 9 5 1 39 2', 5),
        (f'cmd {TOUCH} 9 2 1 38 0', 6), (f'cmd {TOUCH} 9 1 3 38 0', 6),
        (f'cmd {TOUCH} 9 1 1 38 4', 1), (f'cmd {TOUCH} 9 1 1 38 2.5', 1),
        (f'cmd {TOUCH} 9 1 1 38 0', 0), (f'cmd {TOUCH} 10 1 1 38 0', 5),
        (sample(OVERDUE), 0), (f'cmd {OVERDUE} 10 1 1 38 3', 0), (sample(OVERDUE+40), 0)]
    args = ['node', Path(__file__).with_name('worker.mjs'), exe] if exe.suffix == '.mjs' else [exe]
    lines = ['read'] + [c for c, _ in trials]
    raw = subprocess.check_output(args, input='\n'.join(lines)+'\n', text=True, timeout=60)
    rows = [json.loads(line) for line in raw.splitlines()]
    assert len(rows) == len(lines)
    for i, (cmd, expected) in enumerate(trials, 1):
        assert rows[i]['result'] == expected, (cmd, rows[i]['message'])
        if expected:
            assert rows[i]['state'] == rows[i-1]['state']
    found = rows[-1]['state']['recovery']
    assert found['first'] == str(OVERDUE+40) and found['overdue'] == str(OVERDUE)
    assert found['draw'] == 12 and found['best']['source'] == 'flash'
    print('Role, target, phase, range, repeated switch and late restoration passed.')
    return rows


if __name__ == '__main__':
    tests = (signals, faults, missed, guards)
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
