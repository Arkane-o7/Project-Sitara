"""Steer the service propulsion system using only recorded player commands."""
import argparse
import math
from pathlib import Path
from insertion import order, advance, guidance
from piloting import LAUNCH, axes
from portable import PILOT, WASM, run, equivalent, commands


def authority(t, seq, mode):
    return f'cmd {t} {seq} 1 1 12 {mode}'


def stick(t, seq, pitch=0, yaw=0, roll=0):
    return f'cmd {t} {seq} 1 1 59 {axes(pitch, yaw, roll)}'


def check_axes(s):
    # Reconstruct local signed pitch and cross-track angle from the public
    # body quaternion and radial / transverse inertial components.
    w, x, y, z = s['q']
    nose = (2*(x*z+w*y), 2*(y*z-w*x), 1-2*(x*x+y*y))
    dot = lambda a, b: sum(i*j for i, j in zip(a, b))
    unit = lambda a: tuple(i/math.hypot(*a) for i in a)
    up, v = unit(s['r']), s['v']
    forward = unit([i-j*dot(up, v) for i, j in zip(v, up)])
    right = [forward[i-2]*up[i-1]-forward[i-1]*up[i-2] for i in range(3)]
    p = s['pilot']
    assert p['guide'] == 0 and p['staged'] and p['ready'] == 'none'
    assert abs(math.degrees(math.atan2(dot(nose, up), dot(nose, forward)))-p['actualPitch']) < 1e-7
    assert abs(math.degrees(math.asin(dot(nose, right)))-p['actualYaw']) < 1e-7
    assert abs(s['insertion']['along']-dot(nose, forward)) < 1e-11
    guidance(s)


def exercise(exe):
    start = LAUNCH+[advance(60357)]
    assist = start+[authority(60357, 4, 1)]
    coast = run(exe, assist+['cmd 60357 5 1 4 9 1000', stick(60357, 6, 100, -75, 65),
                             advance(60358), advance(60497), stick(60497, 7), advance(61100)])
    base, armed, fast, hand, first, deflected, release, settle = [x['state'] for x in coast[-8:]]
    assert not base['insertion']['jetControl'] and armed['insertion']['jetControl']
    assert armed['q'] == base['q'] and armed['mass'] == base['mass']
    assert fast['rate'] > 1 and hand['rate'] == 1 and release['rate'] == 1
    assert first['steering']['jets'] in (2, 4, 6)
    assert first['firing'] == 0 and first['thrust'] == 0
    cost = first['steering']['jets']*100*.05/(9.80665*285)
    assert abs(first['steering']['spentKg']-cost) < 1e-10
    assert abs(base['mass']-first['mass']-cost) < 1e-8
    assert deflected['pilot']['stick'] == [1, -.75, .65]
    for s in (base, deflected, settle):
        check_axes(s)
    assert deflected['pilot']['actualPitch'] < -1 and deflected['pilot']['actualYaw'] < -.5
    assert deflected['omega'][2] > .003 and release['pilot']['stick'] == [0, 0, 0]
    assert abs(settle['pilot']['actualPitch']) < .5 and abs(settle['pilot']['actualYaw']) < .5
    assert settle['pilot']['pitch'] == 0 and settle['pilot']['yaw'] == 0
    assert settle['steering']['spentKg'] > deflected['steering']['spentKg'] > cost
    assert abs(base['mass']-settle['mass']-settle['steering']['spentKg']) < 1e-7
    other = run(exe, start+[advance(61100)])[-1]['state']
    # Even here mass loss changes drag acceleration. Bound that difference
    # by expending the entire jet allocation at the start of this arc.
    dt = (int(settle['tick'])-int(base['tick']))*.05
    assert 0 < settle['dynamic'] < base['dynamic']
    dv = base['proper']*settle['steering']['spentKg']/settle['mass']*dt
    assert math.dist(other['v'], settle['v']) < 1.05*dv
    assert math.dist(other['r'], settle['r']) < .55*dv*dt
    print('Opposed jet pulses, fuel, axes, roll, fast time, neutral recovery and drag-limited separation passed.')
    # Keep the same steering through manual ignition and powered flight.
    # An armed firing, a stick change and a cutoff are independent orders.
    path = assist+[order(60357, 5, 1), advance(61257), order(61257, 6, 2),
                   stick(61257, 7, -90, 70, -90), advance(61417), 'save',
                   stick(61417, 8), advance(65793), order(65793, 9, 3), advance(180000)]
    manual = run(exe, path)
    before, lit, hand, flown, saved, clear, gate, cut, orbit = [x['state'] for x in manual[-9:]]
    assert before['phase'] == 'transfer' and before['insertion']['manual']
    assert lit['phase'] == 'circularizing' and lit['authority'] == 1
    assert hand['thrust'] == 2200 and hand['insertion']['manual']
    assert flown['pilot']['actualPitch'] > 1. and flown['pilot']['actualYaw'] > 1.
    assert flown['omega'][2] < -.003 and flown['insertion']['along'] < .999
    assert saved == flown and clear['q'] == flown['q']
    assert clear['pilot']['stick'] == [0, 0, 0] and clear['insertion']['manual']
    for s in (lit, hand, flown, gate):
        check_axes(s)
    main = 2200*(65793-61257)*.05/(9.80665*315)
    assert abs(base['mass']-cut['mass']-main-cut['steering']['spentKg']) < 1e-7
    assert cut['phase'] == 'qualifying' and cut['authority'] == 0 and 'pilot' not in cut
    assert cut['thrust'] == cut['steering']['jets'] == 0 and cut['mass'] == orbit['mass']
    assert orbit['phase'] == 'orbit' and orbit['turns'] >= 1
    assert cut['steering']['spentKg'] == orbit['steering']['spentKg']
    assert all(x == 0 for x in lit['serviceDv'].values())
    assert cut['serviceDv'] == orbit['serviceDv']
    assert flown['serviceDv']['radial'] > .04
    assert flown['serviceDv']['normal'] < -.03
    assert 'serviceDv' not in before
    for s in (flown, gate):
        v = s['serviceDv']
        # Bound main engine delta-v by burning the rocket-equation mass
        # with all jet losses either after or before the main flow.
        main_mass = s['insertion']['elapsed']*2200/(9.80665*315)
        initial, final_mass = lit['mass'], s['mass']
        assert 315*9.80665*math.log(initial/(initial-main_mass)) < v['total']
        assert v['total'] < 315*9.80665*math.log((final_mass+main_mass)/final_mass)
        assert math.hypot(v['radial'], v['transverse'], v['normal']) <= v['total']+1e-10
    nominal = run(exe, start+[advance(61417), advance(65793)])[-2]['state']
    assert math.dist(nominal['v'], flown['v']) > .025
    print('Main + steering use %.6f + %.6f kg. Separation during burn %.4f m/s.' %
          (main, cut['steering']['spentKg'], math.dist(nominal['v'], flown['v'])))
    resumed = run(exe, ['restore '+manual[-5]['save']]+path[-4:])
    assert resumed[0]['state'] == flown and resumed[1:] == manual[-4:]

    direct = start+[authority(60357, 4, 2), stick(60357, 5, 100), advance(60477),
                    stick(60477, 6), advance(61257), advance(62000)]
    # Sweep back from a deliberate miss on a sibling using the same stick.
    miss = run(exe, direct+[advance(180000), 'branch 62000 2', stick(62000, 7, -100),
                           advance(62120), stick(62120, 8), advance(64000), advance(180000)])
    kept, failed, fork, align, final = [miss[i]['state'] for i in (-8, -7, -6, -2, -1)]
    assert failed['cause'] == 'insertion-outside-band' and 'pilot' not in failed
    d = failed['serviceDv']
    # A nearly fixed -18 degree target throughout the burn sends about a
    # third of each forward impulse inward. This is a moving basis.
    assert d['radial'] < -15 and abs(d['normal']) < .3
    assert 55 < d['transverse'] < d['total'] < 70
    assert abs(d['radial']/d['transverse']+math.tan(math.radians(18))) < .01
    assert abs(final['serviceDv']['radial']) < abs(d['radial'])*.3
    print('Integrated service impulse in moving RTN (m/s)', d)
    assert kept['authority'] == 2 and kept['insertion']['manual'] is False
    assert abs(kept['pilot']['pitch']+18.) < 1e-9 and abs(kept['pilot']['actualPitch']+18.) < .5
    assert kept['insertion']['along'] < .96
    for field in ('r','v','q','pilot','mass','steering','insertion'):
        assert fork[field] == kept[field], field
    assert align['authority'] == 2 and abs(align['pilot']['pitch']) < 1e-9
    assert abs(align['pilot']['actualPitch']) < .5
    assert final['branch'] == 2 and final['phase'] == 'orbit'
    assert final['inBand'] and final['turns'] >= 1
    print('Direct miss %.3f x %.3f km. Corrected branch %.3f x %.3f km after a lap.' %
          (failed['perigee']/1000, failed['apogee']/1000, final['perigee']/1000, final['apogee']/1000))

    guards = commands(exe, [(op, 0) for op in start]+[
        (stick(60357, 4, 5), 5), ('cmd 60357 4 1 1 60 1', 5), ('cmd 60357 4 1 1 60 2', 5),
        ('cmd 60357 4 1 5 12 1', 6), ('cmd 60357 4 2 1 12 1', 6),
        (authority(60357, 4, 3), 1), (authority(60357, 4, 2), 0),
        (authority(60357, 5, 2), 5), ('cmd 60357 5 1 1 59 0.5', 1),
        (stick(60357, 5, 50), 0), (advance(60400), 0),
        ('cmd 60400 6 1 4 7 0', 0), (stick(60400, 7), 5), ('cmd 60400 7 1 4 8 0', 0),
        (stick(60400, 8, 80), 0), ('cmd 60400 9 1 1 21 -64', 0),
        (authority(60400, 10, 1), 5), (stick(60400, 10, 80), 5), (advance(60410), 0),
        ('cmd 60410 10 1 1 21 64', 0), (authority(60410, 11, 1), 0), (stick(60410, 12, 80), 0),
        (order(60410, 13, 1), 0), ('cmd 60410 14 1 4 11 2', 0), (advance(180000), 0)])
    paused = next(x['state'] for x in guards if x['state']['paused'])
    dark, returned = guards[-7]['state'], guards[-2]['state']
    assert paused['pilot']['stick'] == [0, 0, 0]
    assert not dark['habitat']['powered'] and dark['authority'] == dark['steering']['jets'] == 0
    assert dark['pilot']['stick'] == [0, 0, 0]
    assert returned['role'] == 2 and returned['authority'] == 0
    assert returned['pilot']['stick'] == [0, 0, 0] and not returned['insertion']['manual']
    assert returned['insertion']['jetControl'] and guards[-1]['state']['phase'] == 'orbit'
    print('Role, target, stage, stick, bus loss, pause, restore and guidance handover passed.')
    change = run(exe, start+[advance(62000), authority(62000, 4, 1), stick(62000, 5, -50, 35),
                             advance(62016), authority(62016, 6, 2), advance(62150),
                             authority(62150, 7, 0), advance(62380), advance(180000)])
    old, new, held, off, level, end = [row['state'] for row in change[-6:]]
    assert old['phase'] == 'circularizing' and not old['insertion']['manual']
    assert 2 < old['pilot']['pitch'] < 3 and old['pilot']['yaw'] > 1
    for axis in ('pitch', 'yaw'):
        assert old['pilot'][axis] == new['pilot'][axis] == held['pilot'][axis]
        assert off['pilot'][axis] == 0
    assert new['pilot']['stick'] == [0, 0, 0]
    assert off['q'] == held['q'] and off['authority'] == 0 and off['insertion']['jetControl']
    assert abs(level['pilot']['actualPitch']) < .5 and level['steering']['spentKg'] > off['steering']['spentKg']
    assert end['phase'] == 'orbit'
    return [coast, manual, miss, guards, change]


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--native', type=Path, default=PILOT)
    parser.add_argument('--peer', action='store_true')
    args = parser.parse_args()
    results = exercise(args.native)
    if args.peer:
        stats = {}
        other = exercise(WASM)
        equivalent(results, other, stats)
        for exe, original in ((WASM, results[1]), (args.native, other[1])):
            loaded = run(exe, ['restore '+original[-5]['save'], stick(61417, 8),
                               advance(65793), order(65793, 9, 3), advance(180000)])
            equivalent(loaded[0]['state'], original[-5]['state'], stats)
            equivalent(loaded[1:], original[-4:], stats)
        print('Native and WebAssembly agree including cross-loaded steering', stats)
