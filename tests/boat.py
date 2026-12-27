"""Exercise the recovery desk against the live short flight, including loss of sight."""
import argparse
import math
from pathlib import Path

from locator import local, TOUCH, sample, BURN, distance
from portable import PILOT, run, equivalent, commands

GO = TOUCH + 480
SEEN = 249309
ALONG = 249896
READY = TOUCH + 4200


def nav(tick, sequence, value=1, action=41):
    return f'cmd {tick} {sequence} 7 6 {action} {value}'


def desk(tick, sequence, role=1, who=7):
    return f'cmd {tick} {sequence} {role} 4 11 {who}'


dispatch = local + [sample(TOUCH), desk(TOUCH, 8), sample(GO), nav(GO, 9)]


def boat(row):
    return row['state']['recovery']['boat']


def approach(exe, restore):
    rows = run(exe, dispatch + [sample(GO+400), sample(SEEN-1), sample(SEEN), 'save',
                                sample(ALONG-1), sample(ALONG), sample(READY),
                                f'seek {SEEN-1}', f'seek {ALONG}', 'live', 'save'])
    underway, far, seen, saved, busy, first, near, seek, review, live, final = rows[-11:]
    assert rows[-12]['state']['role'] == 7 and boat(rows[-12])['started'] == str(GO)
    assert 9 < boat(underway)['motion']['speed'] < 10 and underway['state']['limit'] == 10
    assert far['state']['limit'] == 10 and seen['state']['limit'] == 1
    assert boat(far)['local'] is None and boat(far)['range'] is None
    assert boat(seen)['seen'] == str(SEEN) and 155 < boat(seen)['range'] < 161
    assert seen['state']['recovery']['best'] == boat(seen)['local']
    assert not boat(busy)['ready'] and boat(first)['ready']
    assert boat(first)['alongside'] == str(ALONG) and boat(first)['steady'] == 4
    assert seek['state'] == far['state'] and review['state'] == first['state']
    assert near['state'] == live['state'] == final['state']
    start=boat(rows[-12])['motion']
    for row in (seen, busy, first, near):
        s = row['state']
        b = boat(row)
        m = b['motion']
        assert math.hypot(*m['thrust']) <= 5600.0001
        # The registered rail changes release attitude and splash location.
        # Compare against the actual transit. The new straight line alone
        # exceeds the former 1450 m ceiling before the RHIB is alongside.
        chord=math.dist(start['up'],m['up'])*s['radius']
        assert 0 < chord <= m['travel'] < chord+8 and m['work'] > 0
        if row is first:
            assert abs(m['travel']-1471.839) < .1
        assert abs(math.hypot(*m['normal'])-1) < 1e-10 and abs(m['level']) <= .54
        assert abs(distance(m, s)-b['range']) < .9
        assert math.isclose(math.hypot(*m['velocity']), m['speed'])
        assert abs(sum(a*b for a, b in zip(m['up'], m['heading']))) < 1e-9
    if restore:
        replay = run(exe, ['restore ' + saved['save'], sample(ALONG), sample(READY), 'save'])
        assert replay[0]['state'] == seen['state'] and replay[1]['state'] == first['state']
        assert replay[2]['state'] == near['state'] and replay[-1]['save'] == final['save']
    print('Direct fix at', (SEEN-GO)/20, 's, matching course, 4 s stable, seek and saved approach passed.')
    return rows


def detour(exe, restore):
    off = READY+600
    rows = run(exe, dispatch + [sample(READY), nav(READY, 10, 250, 43),
                                sample(off), 'save', nav(off, 11), sample(off+500),
                                sample(off+1400), 'save'])
    near, steering, left, saved, _, reacquired, returned, final = rows[-8:]
    assert boat(near)['ready'] and not boat(steering)['ready']
    assert boat(left)['order'] == 'manual' and boat(left)['lost']
    assert boat(left)['range'] is None and left['state']['recovery']['best']['source'] == 'radio'
    assert 235 < boat(left)['motion']['bearing'] < 270
    assert boat(reacquired)['visible'] and not boat(reacquired)['ready']
    assert any(e['kind'] == 'boat-reacquired' for e in reacquired['events'])
    assert boat(returned)['ready'] and 7 < boat(returned)['range'] < 11
    if restore:
        replay = run(exe, ['restore ' + saved['save'], nav(off, 11), sample(off+1400), 'save'])
        assert replay[0]['state'] == left['state'] and replay[-1]['save'] == final['save']
    print('Lost sight on manual heading, returned around the hull and regained stand-off.')
    return rows


def return_to_ship(exe, restore):
    t = TOUCH+800
    rows = run(exe, dispatch + [sample(t), nav(t, 10, 4, 44), nav(t, 11, 74, 43),
                                sample(t+520), nav(t+520, 12, 3), sample(t+810),
                                nav(t+810, 13, 4), sample(t+2700), nav(t+2700, 14, 2)])
    manual, _, held, recall, home, outbound = rows[-6:]
    assert boat(manual)['limit'] == 4 and 3.5 < boat(manual)['motion']['speed'] < 4.5
    assert boat(held)['order'] == 'hold' and boat(held)['motion']['speed'] < .4
    assert boat(recall)['order'] == 'recall' and boat(home)['dispatch']
    assert boat(home)['motion'] is None and boat(outbound)['order'] == 'fixed'
    assert not boat(outbound)['local'] and boat(outbound)['assigned']['source'] == 'radio'
    print('Manual helm, assigned speed, hold, recall and relaunch to a fixed report passed.')
    return rows


def search(exe, restore):
    on = TOUCH+6200
    lines = local+[sample(TOUCH), f'cmd {TOUCH} 8 1 1 38 0', desk(TOUCH, 9), sample(GO), nav(GO, 10),
                   sample(on), 'save']
    after = [desk(on, 11, 7, 1), f'cmd {on} 12 1 1 38 3', sample(on+100), sample(on+3600)]
    rows = run(exe, lines+after)
    blind, saved, _, _, contact, found = rows[-6:]
    r = blind['state']['recovery']
    assert r['first'] is None and r['overdue'] and r['best']['source'] == 'prediction'
    assert r['boat']['leg'] >= 2 and r['boat']['order'] == 'search'
    assert r['boat']['range'] is None and r['boat']['local'] is None
    assert boat(contact)['order'] == 'follow' and contact['state']['limit'] == 1
    assert contact['state']['recovery']['best']['source'] == 'radio'
    assert boat(found)['ready'] and found['state']['role'] == 1
    if restore:
        replay = run(exe, ['restore ' + saved['save']]+after)
        assert replay[1:] == rows[-len(after):]
    print('No aids, expanding square from forecast, late contact and reacquisition passed.')
    return rows


def failures(exe, restore):
    rows = run(exe, dispatch + [nav(GO, 10, 180, 43), sample(GO+990), 'save',
                                f'branch {GO-1} 2', sample(GO), nav(GO, 9), sample(READY)])
    failed, saved, before, _, _, reset = rows[-6:]
    assert failed['state']['cause'] == 'vessel-contact' and failed['state']['phase'] == 'failed'
    assert not boat(before)['started'] and boat(reset)['ready'] and reset['state']['branch'] == 2
    if restore:
        assert run(exe, ['restore ' + saved['save']])[0]['state'] == failed['state']
    print('Collision with support ship failed. Rewind and clean approach survived.')
    return rows


def rough(exe, restore):
    rows = run(exe, local + [f'cmd {BURN} 8 5 3 34 3', sample(TOUCH+40), desk(TOUCH+40, 9),
                             sample(GO+40), nav(GO+40, 10), sample(READY+1000), 'save'])
    state = rows[-1]['state']
    b = boat(rows[-1])
    assert state['sea']['swell'] == 3 and state['sea']['upright'] is None
    assert b['visible'] and b['range'] < 12 and not b['ready']
    assert state['limit'] == 1 and state['phase'] == 'afloat'
    if restore:
        assert run(exe, ['restore ' + rows[-1]['save']])[0]['state'] == state
    print('Rough sea. Boat close, CM unstable, handover withheld.')
    return rows


def delay(exe, restore):
    end = TOUCH + 6600
    slow = GO+2400
    rows = run(exe, local + [f'cmd {BURN} 8 5 6 42 120', sample(TOUCH), desk(TOUCH, 9), sample(GO),
                             'save', sample(slow), nav(slow, 10), sample(end), 'save',
                             f'branch {BURN-1} 2', sample(BURN), local[-1], sample(TOUCH),
                             desk(TOUCH, 8), sample(GO), nav(GO, 9), sample(end)])
    blocked, save, ready, departing, late = rows[len(local)+3:len(local)+8]
    control = rows[-1]
    assert boat(blocked)['available'] == str(slow) and not boat(blocked)['dispatch']
    assert boat(ready)['dispatch'] and boat(departing)['started'] == str(slow)
    assert boat(control)['ready'] and boat(late)['ready']
    delta = (int(boat(late)['alongside'])-int(boat(control)['alongside']))/20
    assert 100 < delta < 140 and boat(control)['delay'] == 0
    assert control['state']['sea'] == late['state']['sea']
    if restore:
        replay = run(exe, ['restore ' + save['save'], sample(slow), nav(slow, 10), sample(end)])
        assert replay[-1]['state'] == late['state']
    print(f'Delayed response took an extra {delta:.2f} s. Unattached boat leaves CM unchanged.')
    return rows


def guards(exe, restore):
    trials = [(desk(0, 1), 5), ('cmd 0 1 5 6 42 40', 5), ('cmd 0 1 1 6 41 1', 6)]
    trials += [(x, 0) for x in local]
    trials += [(f'cmd {BURN} 8 5 6 42 0', 1), (f'cmd {BURN} 8 5 6 42 1.5', 1),
               (f'cmd {BURN} 8 5 6 42 1201', 1), (f'cmd {BURN} 8 1 6 42 80', 6),
               (f'cmd {BURN} 8 5 3 42 80', 6), (desk(BURN, 8), 0),
               (nav(BURN, 9), 5), (sample(TOUCH), 0), (nav(TOUCH, 9), 5), (sample(GO), 0),
               (f'cmd {GO} 9 1 6 41 1', 6), (f'cmd {GO} 9 7 1 41 1', 6),
               (f'cmd {GO} 9 7 1 38 0', 6), (nav(GO, 9, 0), 1), (nav(GO, 9, 2.5), 1),
               (nav(GO, 9, 3), 5), (nav(GO, 9, 4), 5), (nav(GO, 9, 15, 43), 5),
               (nav(GO, 9), 0), (nav(GO, 10), 5), (nav(GO, 10, 360, 43), 1),
               (nav(GO, 10, -1, 43), 1), (nav(GO, 10, 10, 44), 1),
               (f'cmd {GO} 10 5 6 42 20', 5), (desk(GO, 10, 7, 1), 0),
               (nav(GO, 11, 2), 6), (sample(READY), 0)]
    rows = commands(exe, trials)
    assert rows[-1]['state']['role'] == 1 and boat(rows[-1])['ready']
    print('Recovery authority, bounds, delay, timing and duty handoff passed.')
    return rows


if __name__ == '__main__':
    tests = (approach, detour, return_to_ship, search, failures, rough, delay, guards)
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
