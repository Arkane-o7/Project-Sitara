"""Full command flights, including missed recovery, valve faults and recovery at sea."""
import argparse
import json
import math
from pathlib import Path
import subprocess
from portable import run, PILOT, equivalent
from return_profile import launch
from water_return import LOW, open_water

TOUCH = 246000
PRIME, FILLED = TOUCH + 40, TOUCH + 140
STEADY = 246264
END = TOUCH + 900
configure = open_water + ["advance 220000 0"]


def sample(t):
    return f'advance {t} 0'


def measure(s):
    a = s['sea']
    hit = a['strike']
    w = a['water']
    assert a['afloat'] and s['phase'] == 'afloat' and s['rig']['open'] == 0
    assert s['home']['entry'] and hit['surface'] == 'ocean' and not hit['nearShore']
    assert abs(math.hypot(*hit['relative']) - math.hypot(hit['side'], hit['normal'])) < 1e-8
    assert abs(hit['gap']) < 1e-6
    assert 0 <= int(a['touch']) / 20 - hit['world'] < .05
    assert s['terrain']['surface']=='ocean' and s['terrain']['level']==0
    assert abs(s['terrain']['height']-s['altitude'])<1e-6
    assert abs(s['altitude'] - w['level'] - w['clearance']) < 1e-6
    assert abs(math.hypot(*w['force']) / s['mass'] - s['proper']) < 1e-8
    assert abs(s['world'] - hit['world'] - w['elapsed']) < 1e-8
    assert len(w['floats']) == 6
    for i, bag in enumerate(w['floats']):
        assert 0 <= bag['fill'] <= 1 and bag['index'] == i
        assert abs(4*math.pi/3 * bag['radius']**3 - bag['fill']*(.72 if i < 3 else .4)) < 1e-9
        assert not (bag['stuck'] and bag['fill'] > 0)
    for c in s['rig']['canopies'][7:]:
        assert c['released'] == a['touch'] and c['tension'] == 0 and c['parent'] == -2


def normal(exe, restore):
    times = (LOW, TOUCH-1, TOUCH, PRIME-1, PRIME, PRIME+50, FILLED,
             STEADY-1, STEADY, TOUCH+399, TOUCH+400, END)
    labels = {}
    lines = open_water.copy()
    for t in times:
        labels[t] = len(lines)
        lines.append(sample(t))
        if t in (TOUCH-1, PRIME+50, END):
            lines.append('save')
    lines += [f'seek {TOUCH-1}', f'seek {TOUCH}', 'live']
    rows = run(exe, lines)
    states = {t: rows[i]['state'] for t, i in labels.items()}
    assert rows[-3]['state'] == states[TOUCH-1] and rows[-2]['state'] == states[TOUCH]
    assert rows[-1]['state'] == states[END]
    for t, s in states.items():
        if t < TOUCH:
            assert not s['sea']['strike'] and s['rig']['open'] == 3
            continue
        measure(s)
        assert s['sea']['strike'] == states[TOUCH]['sea']['strike']
        assert s['rate'] == (1 if t < TOUCH+400 else 10)
    events = [(e['kind'], e['value']) for e in rows[labels[TOUCH]]['events']]
    assert events[0][0] == 'splashdown' and events[1] == ('water-cutaway', 3)
    a = lambda t: states[t]['sea']
    assert abs(a(TOUCH)['strike']['approachLoad']-states[TOUCH-1]['proper'])<.1
    assert 8.4 < a(TOUCH)['strike']['normal'] < 8.7
    assert 3 < a(TOUCH)['strike']['side'] < 4 and 26 < a(TOUCH)['strike']['inclination'] < 28
    assert a(PRIME-1)['primary'] is None and a(PRIME)['primary'] == str(PRIME)
    assert a(PRIME+50)['water']['floats'][0]['fill'] == .5
    assert a(FILLED)['primaryEnd'] == str(FILLED) and a(END)['secondary'] is None
    assert a(STEADY-1)['upright'] is None and a(STEADY)['upright'] == str(STEADY)
    assert a(END)['water']['drift'] > 1. and 4 < a(END)['water']['peakG'] < 6
    assert states[END]['habitat']['cabinJ'] < states[TOUCH]['habitat']['cabinJ']
    assert states[END]['habitat']['exhaledKg'] > states[TOUCH]['habitat']['exhaledKg']
    rig = states[END]['rig']
    assert not rig['cover']['landed'] and all(c['landed'] for c in rig['canopies'][7:])
    assert all(c['parent'] == 10 and c['tension'] > 0 for c in rig['canopies'][:2])
    if restore:
        for t in (TOUCH-1, PRIME+50):
            restored = run(exe, ['restore ' + rows[labels[t]+1]['save'], sample(END), 'save'])
            assert restored[0]['state'] == states[t] and restored[1]['state'] == states[END]
            assert restored[-1]['save'] == rows[labels[END]+1]['save']
    print(f'Water at {TOUCH}, steady at {STEADY}. Two relative velocities, cutaway, '
          f'force, inflation, resources, drift and seek passed.')
    return rows

def missed(exe, restore):
    rows = run(exe, launch + [sample(231921), sample(232730), 'save', 'seek 231921', 'live'])
    before, land = [row['state'] for row in rows[-5:-3]]
    assert before['phase'] == 'descent' and land['tick'] == '231922'
    assert land['phase'] == 'failed' and land['cause'] == 'land-impact'
    assert land['sea']['strike']['surface'] == 'land' and land['sea']['water'] is None
    ground = land['terrain']
    assert abs(ground['level']-345.986) < .20 and 1 < ground['height'] < 2
    assert 0 < before['terrain']['height'] - ground['height'] < 1
    assert before['sea']['water'] is None
    assert abs(ground['level'] - land['sea']['strike']['level']) < 1e-6
    assert abs(ground['height'] + ground['level'] - land['altitude']) < 1e-6
    assert land['altitude'] > 1 and abs(land['sea']['strike']['gap']) < 1e-6
    assert rows[-2]['state'] == before and rows[-1]['state'] == land
    if restore:
        assert run(exe, ['restore ' + rows[-3]['save']])[0]['state'] == land
    print('Inland impact ended the recovery before the CM centre reached the datum.')
    return rows


def impact(exe, restore):
    rows = run(exe, configure + ['cmd 220000 7 5 1 32 7', sample(242000), 'save'])
    fatal = rows[-2]['state']
    assert fatal['phase'] == 'failed' and fatal['cause'] == 'hard-water-impact'
    a = fatal['sea']
    assert a['strike']['normal'] > 90 and a['strike']['surface'] == 'ocean'
    assert not a['afloat'] and a['primary'] is None and a['upright'] is None
    assert fatal['proper']==a['strike']['approachLoad'] and fatal['proper']>1.
    assert not a['solved'] and a['water']['peakG'] is None and a['water']['force'] is None
    if restore:
        assert run(exe, ['restore ' + rows[-1]['save']])[0]['state'] == fatal
    print('No mains. Hard-water exit preserves measured approach, excludes an unsupported load.')
    return rows


def valves(exe, restore):
    program = configure + ['cmd 220000 7 5 3 34 3', 'cmd 220000 8 5 1 35 7',
                           sample(FILLED), sample(FILLED+60), 'save', sample(FILLED+120), sample(246700)]
    rows = run(exe, program)
    start, mid, end, rough = [rows[i]['state'] for i in (-5, -4, -2, -1)]
    for s in [start, mid, end, rough]:
        measure(s)
        assert s['sea']['swell'] == 3 and s['sea']['jammed'] == 7
        assert all(x['fill'] == 0 for x in s['sea']['water']['floats'][:3])
    assert [e['kind'] for e in rows[-5]['events']][-3:] == [
        'primary-inflation', 'flotation-shortfall', 'secondary-command']
    assert mid['sea']['secondary'] == str(FILLED) and mid['sea']['water']['floats'][3]['fill'] == .5
    assert end['sea']['secondaryEnd'] == str(FILLED+120)
    assert all(x['fill'] == 1 for x in end['sea']['water']['floats'][3:])
    assert rough['rate'] == 1 and not rough['sea']['upright']
    if restore:
        replay = run(exe, ['restore ' + rows[-3]['save'], sample(246700)])
        assert replay[0]['state'] == mid and replay[1]['state'] == rough
    print('Three jammed valves, rough water, independent backup bank and unstable warp guard passed.')
    return rows


def manual(exe, restore):
    rows = run(exe, configure + ['cmd 220000 7 5 3 34 0',sample(245999),sample(246000),
                                'cmd 246000 8 1 1 36 2',sample(246030),'save',sample(246120)])
    first, before, request, partial, _, end = [r['state'] for r in rows[-6:]]
    assert first['sea']['touch'] == '245999' and first['sea']['strike']['level'] == 0
    assert before['sea']['canSecondary'] and not request['sea']['canSecondary']
    assert request['sea']['secondary'] == '246000' and request['sea']['primary'] is None
    assert partial['sea']['water']['floats'][4]['fill'] == .15625
    assert end['sea']['secondaryEnd'] == '246120' and end['sea']['primary'] == '246039'
    measure(end)
    if restore:
        assert run(exe, ['restore ' + rows[-2]['save'], sample(246120)])[-1]['state'] == end
    print('Calm surface and manual secondary inflation before automatic primary operation passed.')
    return rows

def guards(exe, restore):
    trials = [('cmd 0 1 5 3 34 2', 5), ('cmd 0 1 5 1 35 1', 5), ('cmd 0 1 1 1 36 1', 5)]
    trials += [(cmd, 0) for cmd in configure] + [
        ('cmd 220000 7 1 3 34 2', 6), ('cmd 220000 7 5 1 34 2', 6),
        ('cmd 220000 7 5 3 34 4', 1), ('cmd 220000 7 5 3 34 1', 5),
        ('cmd 220000 7 1 1 35 7', 6), ('cmd 220000 7 5 1 35 64', 1),
        ('cmd 220000 7 5 1 35 3.2', 1), ('cmd 220000 7 5 1 35 0', 1),
        ('cmd 220000 7 1 1 36 1', 5), (sample(LOW), 0),
        (f'cmd {LOW} 7 5 3 34 2', 5), (sample(TOUCH), 0),
        (f'cmd {TOUCH} 7 1 1 36 1', 5), (f'cmd {TOUCH} 7 5 1 35 1', 5),
        (sample(TOUCH+1), 0), ('cmd 246001 7 2 1 36 1', 6),
        ('cmd 246001 7 1 1 36 3', 1), ('cmd 246001 7 1 1 21 -64', 0),
        ('cmd 246001 8 1 1 36 1', 5), (sample(PRIME+5), 0),
        (f'cmd {PRIME+5} 8 1 1 21 64', 0), (sample(PRIME+6), 0),
        (f'cmd {PRIME+6} 9 1 1 36 1', 5), (f'cmd {PRIME+6} 9 1 1 36 2', 0),
        (f'cmd {PRIME+6} 10 1 1 36 2', 5)]
    args = ['node', Path(__file__).with_name('worker.mjs'), exe] if exe.suffix == '.mjs' else [exe]
    lines = ['read'] + [c for c, _ in trials]
    raw = subprocess.check_output(args, input='\n'.join(lines)+'\n', text=True, timeout=60)
    rows = [json.loads(line) for line in raw.splitlines()]
    assert len(rows) == len(lines)
    for i, (cmd, expected) in enumerate(trials, 1):
        assert rows[i]['result'] == expected, (cmd, rows[i]['message'])
        if expected:
            assert rows[i]['state'] == rows[i-1]['state']
    assert rows[-6]['state']['sea']['primary'] is None
    assert rows[-1]['state']['sea']['primary'] == rows[-1]['state']['sea']['secondary'] == str(PRIME+6)
    print('Wrong role, time, valve, weather and duplicate commands preserved state. Bus restoration passed.')
    return rows


def branch(exe, restore):
    rows = run(exe, configure + ['cmd 220000 7 5 1 35 63', sample(STEADY+40), 'save',
                                 'branch 219999 2', sample(STEADY+40), 'save'])
    broken = rows[-5]['state']
    control = rows[-2]['state']
    assert control['branch'] == 2 and not control['sea']['jammed']
    assert broken['sea']['jammed'] == 63 and broken['sea']['secondaryEnd']
    assert broken['sea']['strike'] == control['sea']['strike']
    assert all(x['fill'] == 0 for x in broken['sea']['water']['floats'])
    assert control['sea']['water']['floats'][0]['fill'] == 1
    assert rows[-4]['save'] != rows[-1]['save']
    print('Both banks blocked. Rewind before valve fault preserved splash geometry and restored inflation.')
    return rows


if __name__ == '__main__':
    tests = (normal, missed, impact, valves, manual, guards, branch)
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
