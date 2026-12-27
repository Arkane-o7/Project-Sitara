"""Follow a three-seat recovery through the pressure boundary and onto the vessel."""
import argparse
import math
from pathlib import Path
from portable import run, commands, equivalent, PILOT
from boat import desk
from well import sample, nav, shelter, DRY, well


def aid(tick, seq, value):
    return nav(tick, seq, value, 47)


def pilot(tick, seq, action, value):
    return f'cmd {tick} {seq} 1 1 {action} {value}'


def exit_state(row):
    return row['state']['recovery']['egress']


BALANCED = DRY+107
OPEN = BALANCED+40
RECEIVED = OPEN+3*500
air = shelter+[aid(DRY, 17, 1)]
hatch = air+[sample(BALANCED), aid(BALANCED, 18, 2)]
opened = hatch+[sample(OPEN)]


def check_ledgers(row, initial):
    s = row['state']
    e = exit_state(row)
    h = s['habitat']
    people = sum(1-c['onCapsule'] for c in e['crew'])
    assert abs(initial+sum(e['exchangeKg'])-people*e['unitKg']-s['mass']) < 1e-7
    assert abs(h['airPa']-s['pressure']-e['difference']) < 1e-7
    assert abs(h['massResidualKg']) < 1e-7 and abs(h['energyResidualJ']) < .5
    assert h['occupants'] & e['received'] == 0
    assert min(s['inertia']) > 0


def pressure(exe, restore):
    prefix = air+[sample(DRY+30), 'save']
    after = [sample(DRY+80), sample(BALANCED-1), sample(BALANCED), aid(BALANCED, 18, 2),
             sample(OPEN-20), sample(OPEN-1), sample(OPEN), 'save']
    rows = run(exe, prefix+after+[f'seek {BALANCED-1}', 'live'])
    start, valve, vent, saved = rows[len(shelter)-1:len(prefix)]
    low, pending, equal, action, half, edge, open_row, final, past, present = rows[len(prefix):]
    x = exit_state(start)
    assert x['allowed'] == 1 and 500 < x['difference'] < 504 and 235 < x['force'] < 239
    assert exit_state(valve)['valve'] == str(DRY)
    assert 0 < exit_state(low)['difference'] < 40 < exit_state(vent)['difference'] < x['difference']
    assert exit_state(vent)['flow'] < 0 and all(m < 0 for m in exit_state(vent)['exchangeKg'])
    assert exit_state(pending)['balanced'] is None and exit_state(pending)['allowed'] == 0
    assert exit_state(equal)['balanced'] == str(BALANCED) and abs(exit_state(equal)['difference']) < .1
    assert exit_state(equal)['allowed'] == 2 and exit_state(action)['allowed'] == 0
    a = half['state']['access']
    assert not a['sealed'] and a['travel'] == .5 and a['door'] == 1 and .1 < a['inner'][0] < .4
    assert a['inner'][1] == .186 and a['outer'] == [0, 0, 0]
    assert exit_state(edge)['open'] is None and exit_state(open_row)['open'] == str(OPEN)
    assert open_row['state']['access']['inner'] == [.86, .186, 0]
    assert exit_state(open_row)['allowed'] == 28 and past['state'] == pending['state']
    assert present['state'] == final['state']
    for row in rows[len(shelter)-1:]:
        check_ledgers(row, start['state']['mass'])
    if restore:
        replay = run(exe, ['restore '+saved['save']]+after)
        assert replay[0]['state'] == vent['state'] and replay[-1] == final
    print('Manual relief, pressure dwell, travel, seat interlocks and gas ledger passed.')
    return rows


def handover(exe, restore):
    order = (2, 3, 1)
    path = opened.copy()
    for i, seat in enumerate(order):
        t = OPEN+500*i
        path.append(aid(t, 19+i, 2+seat))
        path.extend(sample(t+n) for n in (59, 60, 240, 300, 359, 360, 499, 500))
    split = len(opened)+5
    after = path[split:]+['save', sample(RECEIVED+700)]
    rows = run(exe, path[:split]+['save']+after+[f'seek {OPEN+300}', 'live'])
    last, later, past, live = rows[-4:]
    saved = rows[split]
    assert saved['state'] == past['state'] and last['state'] == later['state'] == live['state']
    before = rows[len(opened)-1]
    received = 0
    crew_heat = before['state']['habitat']['metabolicW']/3
    for i, seat in enumerate(order):
        order_at = len(opened)+i*9
        turn = (rows[:split]+rows[split+1:])[order_at:order_at+9]
        action, buckled, loose, ready, across, almost, clear, pending, done = turn
        for r in turn:
            check_ledgers(r, rows[len(shelter)-1]['state']['mass'])
            assert exit_state(r)['active'] == (0 if r is done else seat)
        flag = 1 << (seat-1)
        assert buckled['state']['access']['restraints'] & flag
        assert not (loose['state']['access']['restraints'] & flag)
        p = exit_state(ready)
        assert p['crew'][seat-1]['position'] == p['port'] and p['unitKg'] == 85
        assert exit_state(across)['crew'][seat-1]['onCapsule'] == .5
        assert 41 < action['state']['mass']-across['state']['mass'] < 44
        assert almost['state']['habitat']['occupants'] == 7 ^ received
        assert clear['state']['habitat']['occupants'] == 7 ^ (received | flag)
        assert abs(clear['state']['habitat']['metabolicW']-crew_heat*(2-i)) < 1e-7
        assert exit_state(clear)['crew'][seat-1]['activity'] == 'receiving'
        assert pending['state']['phase'] == 'deck' and exit_state(pending)['received'] == received
        assert 820 < well(before)['support']-well(done)['support'] < 845
        received |= flag
        assert exit_state(done)['received'] == received
        assert exit_state(done)['crew'][seat-1]['activity'] == 'aboard'
        before = done
    s = last['state']
    assert s['phase'] == 'recovered' and s['cause'] == 'none' and s['tick'] == str(RECEIVED)
    assert s['rate'] == s['limit'] == 0 and not s['boarded'] and s['access']['zone'] == 'well'
    assert s['access']['restraints'] == 0 and s['habitat']['occupants'] == 0
    assert len({tuple(c['position']) for c in exit_state(last)['crew']}) == 3
    events = [event for row in rows[:len(path)+1] for event in row['events']]
    assert [event['value'] for event in events if event['kind'] == 'crew-received'] == list(order)
    assert events[-1]['kind'] == 'crew-recovered'
    if restore:
        replay = run(exe, ['restore '+saved['save']]+after)
        assert replay[0]['state'] == saved['state'] and replay[-2] == last
    print('Three separate handovers, centre/right/left, restored the same cabin, cradle and final state.')
    return rows


def manual(exe, restore):
    # Use the cabin's own hatch and belt controls, with the electrical
    # bus off, then cross back to the deck before the last handover.
    t = DRY+190
    prefix = shelter+[desk(DRY, 17, 7, 1), pilot(DRY, 18, 21, -64), pilot(DRY, 19, 47, 1),
                      sample(t-40), pilot(t-40, 20, 16, 0), sample(t-20), 'save']
    after = [sample(t), pilot(t, 21, 13, 3), pilot(t, 22, 17, 0), pilot(t, 23, 47, 5),
             sample(t+440), pilot(t+440, 24, 47, 3), sample(t+940), desk(t+940, 25),
             aid(t+940, 26, 4), sample(t+1440), 'save']
    rows = run(exe, prefix+after)
    saved = rows[len(prefix)-1]
    assert saved['state']['access']['travel'] == .5
    full, selected, free, moving, right, _, left, _, _, final, last = rows[len(prefix):]
    assert full['state']['crew'] == 1 and selected['state']['crew'] == 3
    assert exit_state(free)['crew'][2]['activity'] == 'ready' and free['state']['access']['restraints'] == 3
    assert exit_state(moving)['crew'][2]['released'] == str(t)
    assert exit_state(right)['received'] == 4 and right['state']['crew'] == 1
    assert exit_state(left)['received'] == 5 and left['state']['crew'] == 2
    assert final['state']['phase'] == 'recovered' and final['state']['tick'] == str(t+1440)
    for r in rows[len(shelter)+1:]:
        h = r['state']['habitat']
        assert not h['powered'] and h['drawnW'] == 0 and h['alarms'] & 1
        check_ledgers(r, rows[len(shelter)-1]['state']['mass'])
    if restore:
        replay = run(exe, ['restore '+saved['save']]+after)
        assert replay[0]['state'] == saved['state'] and replay[-1] == last
    print('Unpowered manual hatch and right/left/centre handovers passed.')
    return rows


def guards(exe, restore):
    t = OPEN
    attempts = [(c, 0) for c in shelter[:-1]]+[
        (aid(DRY-1, 17, 1), 0), (sample(DRY), 0),
        (aid(DRY, 18, 0), 1), (aid(DRY, 18, 3.2), 1), (aid(DRY, 18, 6), 1),
        (aid(DRY, 18, 2), 5), (aid(DRY, 18, 3), 5), (pilot(DRY, 18, 47, 1), 6),
        (aid(DRY, 18, 1), 0), (aid(DRY, 19, 1), 5), (sample(BALANCED-1), 0),
        (aid(BALANCED-1, 19, 2), 5), (sample(BALANCED), 0), (aid(BALANCED, 19, 2), 0),
        (sample(t-1), 0), (aid(t-1, 20, 3), 5), (sample(t), 0),
        (desk(t, 20, 7, 1), 0), (pilot(t, 21, 47, 4), 6), (pilot(t, 21, 47, 3), 0),
        (sample(t+75), 0), (pilot(t+75, 22, 17, 0), 5), (sample(t+500), 0),
        (pilot(t+500, 22, 13, 1), 5), (desk(t+500, 22), 0), (aid(t+500, 23, 3), 5),
        (aid(t+500, 23, 4), 0), (aid(t+500, 24, 5), 5), (sample(t+1000), 0),
        (aid(t+1000, 24, 5), 0), (sample(RECEIVED), 0), (aid(RECEIVED, 25, 1), 5),
        (aid(RECEIVED+1, 25, 2), 5), ('save', 0)]
    rows = commands(exe, attempts)
    dry = next(r for r in rows if r['state']['tick'] == str(DRY))
    assert any(e['kind'] == 'command-rejected' and e['value'] == 17 for e in dry['events'])
    assert exit_state(dry)['valve'] is None and rows[-1]['state']['phase'] == 'recovered'
    if restore:
        replay = run(exe, ['restore '+rows[-1]['save'], 'save'])
        assert replay[-1] == rows[-1]
    print('Early valve, latch, occupants, authority, repeated crew, pending and final guards passed.')
    return rows


if __name__ == '__main__':
    tests = (pressure, handover, manual, guards)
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
