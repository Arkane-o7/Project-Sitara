"""Exercise the shared return panel on both sides of the relief and role controls."""
import argparse
import math
from pathlib import Path

from mission import Flight, connection, operations
from portable import PILOT, equivalent
from return_window import ORBIT
from locator import local
from splash import TOUCH
from well import shelter


def check(state):
    panel = state['returnDesk']
    if not panel:
        return
    options = panel['options']
    assert len(panel['meters']) == 6 and len(options) <= 10
    assert panel['title'] and panel['note'] and len(panel['note']) <= 110
    assert len({o['label'] for o in options}) == len(options)
    for m in panel['meters']:
        assert m['value'] is None or math.isfinite(m['value'])
        assert m['label'] and m['unit'] and 0 <= m['decimals'] <= 3
    if state['paused'] or state['phase'] == 'recovered':
        assert not any(o['enabled'] for o in options)
    else:
        assert options[-1]['action'] == 11 and options[-1]['enabled']
        assert options[-1]['value'] == (1 if state['role'] == 7 else 7)
    for o in options:
        assert not o['step'] or o['min'] <= o['value'] <= o['max']
        if o['action'] == 47:
            flag = 1 << (o['value']-1)
            enabled = bool(state['recovery']['egress']['allowed'] & flag)
            assert o['enabled'] == (enabled and not state['paused'])


def plan(exe):
    with connection(exe) as send:
        f = Flight(send)
        for cmd in ORBIT[:-1]:
            f.send(cmd)
        f.at(int(ORBIT[-1].split()[1]))
        assert f.state['returnDesk']['options'][0]['value'] == 1
        rows = [f.state]
        plan = operations(f)
        rows.append(f.state)
        assert f.state['returnDesk']['title'] == 'Burn scheduled'
        rows.append(f.command(11, 7, 3))
        assert f.state['returnDesk']['title'] in ('On station', 'Ship underway')
        rows.append(f.command(7, target=4))
        rows.append(f.command(8, target=4))
        rows.append(f.command(11, 1, 3))
        rows.append(f.command(37, 0))
        assert not f.state['recovery']['ship']['assigned']
        assert f.tick < int(plan['prepare'])
        rows.append(f.command(29, 1))
        assert f.state['returnDesk']['options'][0]['confirm']
        rows.append(f.command(29, 0))
        assert f.state['returnDesk'] == rows[-3]['returnDesk']
    for s in rows:
        check(s)
    print('Three-day estimate, planning, late crew actions, station, pause, cancellation and drift passed.')
    return rows


def water(exe):
    with connection(exe) as send:
        rows = [send(line)['state'] for line in local]
        def act(action, value=0, target=1):
            now = rows[-1]
            s = send(f"cmd {now['tick']} {now['sequence']+1} {now['role']} {target} {action} {value}")['state']
            rows.append(s)
            return s['returnDesk']
        def goto(t):
            rows.append(send(f'advance {t} 0')['state'])
            return rows[-1]['returnDesk']
        d = goto(228000)
        assert d['title'] == 'Atmospheric entry' and d['options'][0]['action'] == 31
        assert act(31, 5)['meters'][-1]['value'] == 5
        act(31, 0)
        assert goto(232000)['title'] == 'Entry blackout'
        assert goto(TOUCH)['title'] == 'Water contact'
        goto(TOUCH+300)
        assert act(38, 2)['meters'][-2]['value'] == 0
        assert act(38, 3)['meters'][-2]['value'] > 0
        assert act(11, 7, 3)['title'] in ('Radio fix', 'Flash sighting')
        goto(TOUCH+500)
        o = act(41, 1, 6)['options']
        assert [x['action'] for x in o if x['step']] == [43, 44]
        assert next(x['value'] for x in o if x['action'] == 43) == 0
        assert next(x['value'] for x in act(43, 359.9, 6)['options'] if x['action'] == 43) == 0
        assert next(x['value'] for x in act(43, 359, 6)['options'] if x['action'] == 43) == 359
        act(43, 25, 6)
        act(44, 3.5, 6)
        assert goto(TOUCH+520)['options'][-2]['value'] == 3.5
        act(41, 1, 6)
    for s in rows:
        check(s)
    print('Bank, blackout, locator switch, delayed reports, helm, throttle and tracking passed.')
    return rows


def deck(exe):
    with connection(exe) as send:
        rows = [send(line)['state'] for line in shelter]
        t = int(rows[-1]['tick'])
        instructions = [f'cmd {t} 17 7 6 47 1', f'advance {t+150} 0', f'cmd {t+150} 18 7 6 47 2',
                        f'advance {t+190} 0', f'cmd {t+190} 19 7 3 11 1', f'cmd {t+190} 20 1 1 17 0',
                        f'cmd {t+190} 21 1 1 47 3', f'advance {t+630} 0']
        rows.extend(send(line)['state'] for line in instructions)
        assert rows[-1]['crew'] == 2 and rows[-1]['returnDesk']['meters'][-1]['value'] == 1
        assert rows[-1]['returnDesk']['options'][1]['value'] == 4
    for s in rows:
        check(s)
    print('Loaded tow, supports, valves, access and next occupied seat passed.')
    return rows


if __name__ == '__main__':
    tests = (plan, water, deck)
    parser = argparse.ArgumentParser()
    parser.add_argument('--native', type=Path, default=PILOT)
    parser.add_argument('--wasm', type=Path)
    parser.add_argument('--case', choices=[t.__name__ for t in tests])
    args = parser.parse_args()
    for test in tests:
        if not args.case or test.__name__ == args.case:
            native = test(args.native)
            if args.wasm:
                equivalent(native, test(args.wasm), {})
                print(test.__name__, 'desk readings and actions matched across both pilots.')
