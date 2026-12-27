"""Ship-to-splash-to-stern checks on the same physical timeline."""
import argparse
import math
from pathlib import Path

from boat import GO, READY, dispatch, nav, sample, boat
from portable import run, commands, equivalent, PILOT

MET = 250291
SECURED = 250730
ABOARD = 250859
PULL = 250894
HAUL = 251302
ALIGNED = 271469
ARRIVAL = 273917
swim = dispatch + [sample(READY), nav(READY, 10, 5)]
line = swim + [sample(PULL), nav(PULL, 11, 6)]


def tow(row):
    return row['state']['recovery']['tow']


def buoy(exe, restore):
    ticks = [READY+1, MET-1, MET, SECURED-80, SECURED-1, SECURED, ABOARD-1, ABOARD]
    rows = run(exe, swim + [sample(t) for t in ticks[:4]] + ['save'] +
               [sample(t) for t in ticks[4:]] + ['save'])
    mid, end = rows[-6], rows[-1]
    start = rows[len(swim)-2]
    assert tow(start)['canSend'] and not tow(start)['canTow']
    mass = start['state']['mass'] + boat(start)['kg']
    for row in rows[len(swim)-1:]:
        s, t = row['state'], tow(row)
        at = int(s['tick'])
        assert abs(s['mass'] + boat(row)['kg'] + t['inWater'] - mass) < .001
        assert not t['canSend'] and t['canTow'] == (at >= ABOARD)
        assert t['inWater'] == (126 if at < MET else 88 if at < ABOARD else 0)
        assert (t['met'] is not None) == (at >= MET)
        assert (t['secured'] is not None) == (at >= SECURED)
        if t['swimmer']:
            a, b, z = s['r']
            c, sn = math.cos(s['rotation']), math.sin(s['rotation'])
            pos = [x/math.hypot(*s['r']) for x in (c*a+sn*b, -sn*a+c*b, z)]
            gap = s['radius']*math.dist(pos, t['swimmer'])
            assert 1.99 < gap < 11.
    assert tow(mid)['fill'] == .5 and tow(end)['fill'] == 1
    assert 0 < tow(end)['volume'] < 1.4 and 10 < tow(end)['travel'] < 30
    if restore:
        replay = run(exe, ['restore '+mid['save'], sample(ABOARD), 'save'])
        assert replay[0]['state'] == mid['state'] and replay[-1] == end
    print('Swimmer aboard. Tube inflation, combined mass, work, clearance and half-fill save passed.')
    return rows


def measure(row):
    t = tow(row)
    l = t['line']
    assert t['aboard'] and t['fill'] == 1 and t['capacity'] == 10600
    assert math.dist(l['force'], [-x for x in l['reaction']]) < 1e-9
    assert abs(math.dist(l['atBuoy'], l['eye']) - l['length']) < 1e-7
    assert abs(math.hypot(*l['force'])-l['tension']) < .001
    assert 0 <= l['tension'] <= t['peak'] < t['capacity']
    if l['length'] <= l['rest']:
        assert l['tension'] == 0
    else:
        # Independent interpolation using the published percent strain.
        x = (l['length']/l['rest']-1)*100
        y = x/3 if x < 3 else 1+(x-3)/2.3 if x < 5.3 else 2+(x-5.3)/1.4
        expected = max(0, y*.1*36284.6 + 1720*l['speed'])
        assert abs(expected-l['tension']) < 1e-6
    assert math.hypot(*boat(row)['motion']['thrust']) <= 5600.00001
    assert abs(row['state']['habitat']['energyResidualJ']) < .5


def passage(exe, restore):
    checkpoints = [PULL+1, HAUL-1, HAUL, HAUL+100, PULL+2800, PULL+9400,
                   ALIGNED-1, ALIGNED, ARRIVAL-1, ARRIVAL, ARRIVAL+2400]
    after = [sample(t) for t in checkpoints[6:]]
    rows = run(exe, line + [sample(t) for t in checkpoints[:6]] + ['save'] +
               after + ['save', f'seek {HAUL-1}', 'live'])
    states = rows[len(line):]
    for row in states:
        measure(row)
    start, slack, taut, _, cruise, later, mid, gate, align, slow, hand, standby, end, past, live = states
    assert tow(start)['hauling'] is None and tow(slack)['line']['tension'] == 0
    assert past['state'] == slack['state'] and live['state'] == standby['state']
    assert tow(taut)['line']['tension'] > 0 and tow(taut)['hauling'] == str(HAUL)
    assert taut['state']['limit'] == slack['state']['limit'] == 1
    assert cruise['state']['limit'] == 30 and boat(cruise)['order'] == 'tow'
    assert boat(later)['motion']['fromShip'] < boat(cruise)['motion']['fromShip']
    assert tow(gate)['aligned'] is None and tow(align)['aligned'] == str(ALIGNED)
    assert tow(slow)['arrived'] is None and tow(hand)['arrived'] == str(ARRIVAL)
    assert hand['state']['limit'] == slow['state']['limit'] == align['state']['limit'] == 1
    assert 40 < boat(standby)['motion']['fromShip'] < 46
    assert 4000 < tow(hand)['peak'] < 6000 and 0 < tow(hand)['tilt'] < 15
    assert hand['state']['habitat']['cabinJ'] < start['state']['habitat']['cabinJ']
    if restore:
        replay = run(exe, ['restore '+mid['save']] + after + ['save'])
        assert replay[0]['state'] == mid['state'] and replay[-1] == end
    print(f'Stern at {ARRIVAL}, peak {tow(hand)["peak"]:.1f} N and {tow(hand)["tilt"]:.2f} degrees. '
          'Elastic force, reaction, rate changes, resource drain, seek and stand-off passed.')
    return rows


def weak(exe, restore):
    trials = swim + [sample(PULL), f'cmd {PULL} 11 5 6 45 .05', nav(PULL, 12, 6),
                     sample(HAUL+100), 'save', f'branch {PULL-1} 2',
                     sample(PULL), nav(PULL, 11, 6), sample(HAUL+100)]
    rows = run(exe, trials)
    broken, saved, fork, _, _, normal = rows[-6:]
    assert broken['state']['cause'] == 'tow-link-lost'
    assert [e['kind'] for e in broken['events']][-2:] == ['tow-released', 'tow-link-lost']
    assert broken['events'][-2]['value'] > 530
    assert tow(broken)['line']['tension'] == 0 and tow(broken)['parted'] == str(HAUL)
    assert tow(fork)['aboard'] and tow(normal)['capacity'] == 10600
    assert normal['state']['phase'] == 'afloat' and tow(normal)['hauling'] == str(HAUL)
    if restore:
        assert run(exe, ['restore '+saved['save']])[0]['state'] == broken['state']
    print('Weakened link releases, restore retains failure and branch before fault carries load.')
    return rows


def helm(exe, restore):
    slow, halt = PULL+1200, PULL+6200
    rows = run(exe, line + [sample(slow), nav(slow, 12, .75, 44), sample(halt),
                            nav(halt, 13, 0, 44), sample(halt+800), 'save',
                            nav(halt+800, 14, 1.4, 44), sample(halt+3200)])
    _, change, low, stop, still, saved, advance, cruise = rows[-8:]
    assert boat(change)['limit'] == .75 and boat(low)['motion']['speed'] < 1.15
    assert stop['state']['limit'] == 1 and boat(still)['motion']['speed'] < .4
    assert tow(still)['line']['tension'] == 0 and boat(advance)['limit'] == 1.4
    assert boat(cruise)['motion']['fromShip'] < boat(still)['motion']['fromShip'] - 90.
    if restore:
        alternate = run(exe, ['restore '+saved['save'], sample(halt+3200)])
        assert boat(alternate[-1])['motion']['fromShip'] > boat(cruise)['motion']['fromShip'] + 90.
    print('Slow, station-keep in current, resume under load and compare a held sibling passed.')
    return rows


def guards(exe, restore):
    trials = [('cmd 0 1 5 6 45 .1', 5)] + [(x, 0) for x in dispatch]
    trials += [(nav(GO, 10, 5), 5), (nav(GO, 10, 6), 5), (sample(READY), 0),
               (f'cmd {READY} 10 1 6 41 5', 6), (nav(READY, 10, 6), 5),
               (f'cmd {READY} 10 7 6 45 .05', 6), (f'cmd {READY} 10 5 6 45 0', 1),
               (f'cmd {READY} 10 5 6 45 1', 1), (nav(READY, 10, 5), 0),
               (nav(READY, 11, 5), 5), (nav(READY, 11, 4), 5),
               (nav(READY, 11, 185, 43), 5), (sample(ABOARD-1), 0),
               (nav(ABOARD-1, 11, 6), 5), (sample(PULL), 0), (nav(PULL, 11, 6), 0),
               (nav(PULL, 12, 6), 5), (nav(PULL, 12, 5, 44), 5),
               (f'cmd {PULL} 12 5 6 45 .05', 5), (nav(PULL, 12, 3), 5)]
    rows = commands(exe, trials)
    assert tow(rows[-1])['underway'] == str(PULL)
    print('Crew safety interlocks, authority, duplicate, speed and link fault guards passed.')
    return rows


if __name__ == '__main__':
    tests = (buoy, passage, weak, helm, guards)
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
