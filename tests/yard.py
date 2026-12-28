"""Operate all three readiness phases against a pilot, then fly the assembled vehicle."""
import argparse
import json
import math
from pathlib import Path

from abort import probes
from yard_panel import check as panel
from mission import Flight, HZ, connection
from portable import PILOT
from return_window import sunlight
from homeward import miss

WORKS = 49
ORDER = ('second-booster-seated', 'liquid-core-seated', 'upper-stage-seated',
         'orbital-module-seated', 'escape-tower-seated', 'bay-open', 'carrier-loaded',
         'turnback-stop', 'turnout-locked', 'carrier-arrived', 'pedestal-anchored', 'carrier-parked',
         'services-connected', 'core-supplied', 'lines-conditioned', 'upper-supplied',
         'yard-release')


def locks(exe):
    begin = 'cmd 0 1 1 3 49 0'
    checks = [('cmd 0 1 1 3 49 9', 1), ('cmd 0 1 1 3 49 1.5', 1),
              ('cmd 0 1 1 1 49 0', 6), (begin, 0), ('cmd 0 2 3 3 49 0', 5),
              ('cmd 0 2 3 3 49 2', 5), ('cmd 0 2 1 1 1 0', 5),
              ('cmd 0 2 3 3 49 1', 0), ('cmd 0 3 3 3 49 1', 5),
              ('cmd 0 3 3 3 49 2', 0), ('cmd 0 4 3 4 7 0', 0),
              ('cmd 0 5 3 3 49 3', 5), ('advance 320 3', 0),
              ('cmd 0 5 3 4 8 0', 0), ('cmd 0 6 3 4 11 4', 0),
              ('cmd 0 7 4 3 49 4', 6), ('cmd 0 7 3 3 49 4', 6)]
    assert probes(exe, checks)[-1]['state']['tick'] == '0'
    probes(exe, [('cmd 0 1 1 1 1 0', 0), ('cmd 0 2 1 3 49 0', 5)])


def inspect(s):
    panel(s)
    y = s['yard']
    assert y['live'] == (y['step'] < 18)
    assert len(y['trucks']) == 4
    assert 0 <= y['retreat'] <= y['park'] == 105
    assert -.0650001 <= y['ram'] <= .120001
    if y['step'] < 12:
        assert y['ram'] == y['jack'] and y['retreat'] == 0
    elif y['step'] > 12 or y['retreat'] > 0:
        assert y['ram'] == -.065 and y['jack'] == 0
    for i,t in enumerate(y['trucks']):
        assert abs(t['pivot'][0] - (7 if i&2 else -7))<1.e-6
        assert abs(t['pivot'][1] - (7 if i&1 else -7))<.044
        assert 0<=t['grade']<.003 and abs(t['swivel'])<.012
        assert math.isfinite(t['roll'])
    assert y['released'] == 2**(y['step']-1)-1
    assert y['inspected'] == y['released']+(2**(y['step']-1) if y['approved'] else 0)
    assert 0 <= y['feed'] <= 1
    assert abs(y['braking'] - y['speed']**2/.006) < 1e-6
    assert 0 <= y['fraction'] <= 1 and 0 <= y['gate'] <= 1
    assert 0 <= y['distance'] <= y['length'] and 0 <= y['speed'] <= 1/6
    assert abs(y['acceleration']) < .0030001
    assert not s['boarded'] and s['habitat']['occupants'] == s['firing'] == 0
    assert s['role'] == (3 if y['live'] else 1)
    if not y['live'] or y['stopped'] or not y['running']:
        assert s['rate'] == 1
    parts = s['parts']
    for i, p in enumerate(parts):
        assert p['attached'] == bool(s['attached'] & (1 << i))
        if not p['attached']:
            assert p['pending'] and 'r' not in p and p['released'] is None
    assert abs(s['mass']-sum(p['mass'] for p in parts if p['attached'])) < 1e-6
    assert abs(math.dist(s['r'], s['origin'])-math.hypot(*[
        y['offset'][0]+math.cos(y['yaw'])*s['com'][0]-math.sin(y['yaw'])*s['com'][1],
        y['offset'][1]+math.sin(y['yaw'])*s['com'][0]+math.cos(y['yaw'])*s['com'][1],
        y['offset'][2]+s['com'][2]])) < 1e-6
    assert abs(y['delivered']-y['vented']-parts[2]['propellant']-parts[3]['propellant']) < .0001
    return y


def preparation(f, manual, held):
    ordinary = f.state
    order = lambda code: inspect(f.command(WORKS, code, 3))
    first = order(0)
    assert first['distance'] == 0 and first['payload'] == 2 and first['delta'][2] > 0
    assert f.state['attached'] == 1
    anchor=None
    def check_return(state):
        assert anchor is not None
        for fixed,truck in zip(anchor,state['trucks']):
            # Reprojecting the tangent through ENU costs a few ulps.
            assert math.dist(fixed['pivot'],truck['pivot'])<1.e-12,(fixed,truck)
            assert fixed['grade']==truck['grade']==0
            assert abs(fixed['roll']-truck['roll']-2*state['retreat'])<1.e-10
    f.command(9, 1000, 4)
    for index in range(1, 18):
        y = inspect(f.state)
        assert y['step'] == index
        if index < 6:
            assert 0 < y['hookKg'] <= 450000 and y['lowering'] == 0
            before = f.state['mass']
        if index in (1, 6, 13):
            assert not y['automatic'] and not y['running']
        if manual:
            assert order(1)['approved']
            y = order(2)
        elif not y['running']:
            y = order(4)
        assert y['running'] and y['automatic'] != manual
        if index in (1, 6, 8, 10, 12, 14, 16):
            n = 1000 if index == 10 else 180 if index in (8, 12) else int(y['duration']*.5)
            after = inspect(f.at(f.tick+n*HZ))
            assert 0 < after['fraction'] < 1
            if index == 1:
                assert 0 < after['delta'][2] < first['delta'][2] and after['lowering'] > 0
            if index == 6:
                assert abs(after['gate']-.5) < 1.e-7
            if index in (8, 10):
                assert after['speed'] > 0 and after['direction'] == (-1 if index == 8 else 1)
            if index == 12:
                assert after['speed'] > 0 and after['direction'] == -1
                assert 0 < after['retreat'] < after['park'] and after['offset'] == [0, 0, 0]
                assert after['distance'] == after['length'] and f.state['arm'] == 1
                check_return(after)
            if held and index in (8, 12, 16):
                if not manual:
                    assert not order(5)['automatic']
                held_at = order(3)
                assert held_at['stopped'] and held_at['flow'] == 0
                f.capture({8:'braking', 12:'withdrawal', 16:'venting'}[index])
                stopped = inspect(f.at(f.tick+100*HZ))
                if index in (8, 12):
                    if index==12:
                        check_return(stopped)
                    key = 'distance' if index == 8 else 'retreat'
                    assert 0 < stopped[key]-held_at[key] < 5 and stopped['speed'] == 0
                else:
                    assert stopped['fraction'] < held_at['fraction'] and stopped['loss'] > 0
                    assert stopped['delivered'] == held_at['delivered']
                order(3)
                if not manual:
                    order(4)
        while f.state['yard']['step'] == index:
            inspect(f.advance(f.tick+18000*HZ))
        if index < 6:
            assert abs(f.state['mass']-before-y['hookKg']) < 1e-6
        if index == 8:
            turn = inspect(f.state)
            assert turn['distance'] == turn['turnback'] and turn['speed'] == 0
        if index == 11:
            assert inspect(f.state)['offset'] == [0, 0, 0] and f.state['arm'] == 1
            anchor=f.state['yard']['trucks']
        if index == 12:
            check_return(inspect(f.state))
    final = inspect(f.state)
    assert final['retreat'] == final['park'] and final['speed'] == 0
    assert final['released'] == 131071 and final['finished'] == f.state['tick']
    assert f.state['mass'] == ordinary['mass'] and f.state['parts'] == ordinary['parts']
    assert f.state['arm'] == f.state['umbilical'] == f.state['plug'] == 0
    assert [e['kind'] for e in f.events if e['kind'] in ORDER] == list(ORDER)
    print(f"Ground work {f.tick/HZ:.2f} s, pumped {final['delivered']:.3f} kg, "
          f"vapour {final['vented']:.3f} kg, retained {final['delivered']-final['vented']:.3f} kg.", flush=True)
    return f.state


def orbit(f):
    f.command(1)
    f.command(2)
    f.command(3, target=3)
    f.command(9, 1000, 4)
    s = f.phase('orbit', 12000)
    assert s['inBand'] and s['habitat']['powered']
    assert s['yard']['finished'] and int(s['releaseTick']) > int(s['yard']['finished'])
    f.capture('orbit')


def return_home(f):
    # A later launch changes the hour of landing. Check the Sun independently
    # and leave the nighttime check for the separate regular-pad flight.
    from mission import recover, CRITICAL, RESCUE
    w = f.command(37, 1)['home']['window']
    assert w['pending'] and 0 < w['range'] < w['radius']
    plan = w['plan']
    site = plan['nominalLanding']
    deg = sunlight(site['latitude'], site['longitude'], w['when'])
    assert abs(deg-w['sunDeg']) < .6
    assert f.command(37, 3)['recovery']['ship']['assigned']
    f.at(int(plan['at']))
    assert f.state['phase'] == 'deboost'
    f.phase('entry', 3000)
    f.capture('entry')
    s = f.phase('afloat', 1200)
    f.capture('afloat')
    assert abs(s['met']-259200) < 7200
    error, delay = miss(plan, s['sea']['strike'], s['radius'])
    print(f"Landing at {s['met']/3600:.3f} h MET. Solar elevation {deg:.2f} deg. "
          f"Orbit forecast errors {error:.1f} m, {delay:+.2f} s.", flush=True)
    assert error < 10000 and abs(delay) < 12
    recover(f)
    kinds = [e['kind'] for e in f.events]
    i = 0
    for key in RESCUE:
        i = kinds.index(key, i)+1
    assert f.critical == dict.fromkeys(CRITICAL, 1)
    assert f.state['recovery']['egress']['received'] == 7 and not f.state['boarded']


def fly(exe, root, full):
    locks(exe)
    folder = root/('wasm' if exe.suffix == '.mjs' else 'native') if root else None
    with connection(exe) as send:
        manual = preparation(Flight(send), True, False)
    with connection(exe) as send:
        delegated = preparation(Flight(send), False, False)
        for k in ('tick', 'world', 'r', 'v', 'q', 'omega', 'mass', 'parts', 'yard', 'role'):
            assert delegated[k] == manual[k], k
        print("Manual and delegated assembly, transport and loading agree exactly.", flush=True)
    with connection(exe) as send:
        f = Flight(send, folder)
        actual = preparation(f, False, True)
        assert int(actual['tick']) > int(manual['tick'])
        assert actual['yard']['vented'] > manual['yard']['vented']
        f.capture('ready')
        orbit(f)
        if full:
            return_home(f)
        for name, expected in f.frames.items():
            got = send('seek '+expected['tick'])
            assert got['state'] == expected and got['events'] == f.events[:expected['events']], name
        assert send('live')['state'] == f.state
        commands = send('log')['commands']
        assert len(commands) == len(f.inputs)
    for name in ('braking', 'withdrawal', 'venting', 'ready'):
        save, count = f.saves[name]
        with connection(exe) as send:
            restored = send('restore '+save)
            assert restored['state'] == f.frames[name]
            for line in f.inputs[count:]:
                at = line.split()[1]
                if int(at) > int(f.frames['orbit']['tick']):
                    break
                send('advance '+at+' 0')
                send(line)
            send('advance '+f.frames['orbit']['tick']+' 0')
            assert send('save')['save'] == f.saves['orbit'][0]
            assert send('read')['state'] == f.frames['orbit']
    print('All four saves resumed to the same orbit. Replay and live return passed.', flush=True)
    result = dict(stops=f.stops, events=f.events, inputs=f.inputs, commands=commands, frames=f.frames)
    if folder:
        (folder/'flight.json').write_text(json.dumps(result, indent=2)+'\n')
    return result, f.saves


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--pilot', type=Path, default=PILOT)
    p.add_argument('--compare', type=Path)
    p.add_argument('--output', type=Path)
    p.add_argument('--full', action='store_true')
    options = p.parse_args()
    main = fly(options.pilot, options.output, options.full)
    if options.compare:
        tested = fly(options.compare, options.output, options.full)
        assert tested == main
        print('All recorded native and WebAssembly views, stops, saves, input and events agree exactly.')
