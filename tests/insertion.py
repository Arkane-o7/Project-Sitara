"""Pilot the real service bank and compare with the automatic command times."""
import argparse
from pathlib import Path
import math
from piloting import LAUNCH
from portable import PILOT, WASM, commands, equivalent, run


def order(tick, seq, action, actor=1, target=5):
    return f'cmd {tick} {seq} {actor} {target} 61 {action}'


def advance(tick, stop=0):
    return f'advance {tick} {stop}'


def guidance(snapshot):
    # Start with the public inertial vectors, without using displayed
    # apsides, energy, inclination or any parameters from the guide.
    mu, earth, j2 = 398600435507000., 6378136.6, .00108263
    r, v = snapshot['r'], snapshot['v']
    radius = math.hypot(*r)
    radial = sum(x*y for x,y in zip(r,v))/radius
    transverse = math.hypot(*(y-x*radial/radius for x,y in zip(r,v)))
    burn = snapshot['insertion']
    if snapshot['phase'] == 'transfer':
        # Vis-viva, eccentricity via the velocity components, quadrant
        # from radial motion. The time to apogee is osculating.
        a = 1/(2/radius - math.hypot(*v)**2/mu)
        e = math.hypot(radius*transverse**2/mu-1,radius*transverse*radial/mu)
        anomaly = math.copysign(math.acos(max(-1,min(1,(1-radius/a)/e))),radial)
        dt = (math.pi-anomaly+e*math.sin(anomaly))*math.sqrt(a**3/mu)
        apo = a*(1+e)
        reference = math.sqrt(mu/apo)-math.sqrt(mu*(2/apo-1/a))
        assert abs(dt-burn['apoIn']) < 1e-5
        assert (radial>0) == burn['ascending']
        assert abs(dt-reference*snapshot['mass']/4400-burn['igniteIn']) < 1e-5
    else:
        cos_i = (r[0]*v[1]-r[1]*v[0])/(radius*transverse)
        # Azimuth average of the quadrupole radial force. The service
        # guidance estimates a circular speed, not total inertial speed.
        acceleration = mu/radius**2*(1+.75*j2*(earth/radius)**2*(3*cos_i**2-1))
        reference = math.sqrt(acceleration*radius)-transverse
        assert burn['apoIn'] is None and burn['igniteIn'] is None
    assert abs(reference-burn['deltaV']) < 1e-6


def practice(exe):
    """Recreate a full uninterrupted transfer before testing the shortcut."""
    tick = 60357
    route = LAUNCH[:2]+['cmd 0 3 1 3 3 0', advance(20000), order(20000,4,1), advance(tick)]
    tail = ['save','log',advance(61257),order(61257,5,2),advance(65793),
            order(65793,6,3),advance(178142)]
    reference = run(exe, route+tail)
    cards = run(exe,['starts'])[0]['starts']
    assert [c['id'] for c in cards] == list(range(1,13)), 'Burn practice missing'
    assert [c['id'] for c in cards if c['ground']] == [9,10,11]
    burn = cards[-1]
    assert burn['role']==1 and burn['practice'] and not burn['ground']
    assert burn['ticks'] == tick-1200 and all(0<len(burn[k])<=52 for k in ('name','prior','condition','next'))
    steps = ['read','prepare 12','work 60356','discard','prepare 12','work 20000','work 40357','adopt']
    results = run(exe,steps+tail)
    assert all(r['state']==results[0]['state'] and not r['events'] for r in results[:7])
    assert not results[2]['preparation']['ready'] and results[6]['preparation']['ready']
    opened = results[7]
    assert opened['state'] == reference[len(route)-1]['state']
    assert opened['events'] == [e for r in reference[:len(route)] for e in r['events']]
    assert results[8:] == reference[len(route):]
    assert results[-1]['state']['phase']=='orbit'
    assert run(exe,['restore '+results[8]['save']])[0]['state'] == opened['state']
    assert opened['state']['insertion']['manual'] and opened['state']['rate']==1
    print('Practice start, interrupted load, events, tape, controls and final orbit match full flight.')
    return results


def exercise(exe):
    # Reference branch, identical trajectory and propellant when the player
    # deliberately hits both of the guidance computer's original ticks.
    ignite, cut = 61257, 65793
    prefix = LAUNCH + [advance(20000)]
    auto = run(exe, prefix + [advance(ignite), advance(cut), advance(178142)])
    coast, start, verify, orbit = (r['state'] for r in auto[-4:])
    assert coast['phase'] == 'transfer' and 'insertion' in coast
    assert not coast['insertion']['manual'] and start['phase'] == 'circularizing'
    assert verify['phase'] == 'qualifying' and orbit['phase'] == 'orbit'
    assert 'insertion' not in verify and 'insertion' not in orbit
    assert [int(e['tick']) for r in auto for e in r.get('events', [])
            if e['kind'] in ('service-start', 'service-cutoff')] == [ignite, cut]

    # Reject commands in the wrong phase, on the wrong role or target, in
    # pause, and a double-press at ignition. Every rejection is read-only.
    guards = commands(exe, [(order(0, 1, 1), 5)] + [(op, 0) for op in prefix] + [
        (order(20000, 4, 1, actor=2), 6), (order(20000, 4, 1, target=1), 6),
        (order(20000, 4, 1.5), 1), (order(20000, 4, 4), 1), (order(20000, 4, -1), 1),
        (order(20000, 4, 2), 5), (order(20000, 4, 1), 0), (order(20000, 5, 1), 5),
        (order(20000, 5, 3), 5), ('cmd 20000 5 1 4 7 0', 0), (order(20000, 6, 2), 5),
        ('cmd 20000 6 1 4 8 0', 0), (advance(ignite), 0), (order(ignite, 7, 2), 0),
        (order(ignite, 8, 2), 5), (order(ignite, 8, 3), 5), (advance(cut), 0),
        (order(cut, 8, 3), 0), (order(cut, 9, 1), 5)])
    prefix += [order(20000, 4, 1)]
    path = prefix + [advance(ignite), order(ignite, 5, 2), advance(62000), 'save',
                     advance(cut), order(cut, 6, 3), advance(178142)]
    manual = run(exe, path)
    before, firing, held, ready, stopped, complete = [manual[i]['state'] for i in (-7,-6,-4,-3,-2,-1)]
    assert before['insertion']['manual'] and before['phase'] == 'transfer'
    assert before['limit'] == 1 and -.1 < before['insertion']['igniteIn'] <= 0
    assert before['insertion']['apoIn'] > 100 and before['insertion']['deltaV'] > 55
    assert before['firing'] == 0 and before['thrust'] == 0
    assert firing['firing'] == 16 and firing['thrust'] == 2200
    assert held['mass'] < firing['mass'] and held['perigee'] > firing['perigee']
    assert held['insertion']['elapsed'] == (62000-ignite)*.05
    assert 0 < held['insertion']['deltaV'] < firing['insertion']['deltaV']
    for sample in [coast, before, firing, held, ready]:
        guidance(sample)
    used = (cut-ignite)*.05*2200/(9.80665*315)
    assert abs(firing['mass']-stopped['mass']-used) < 1e-6
    assert ready['insertion']['deltaV'] <= 0 and ready['limit'] == 1
    assert ready['firing'] == 16 and stopped['firing'] == 0 and stopped['inBand']
    assert stopped['mass'] == ready['mass'] and stopped['phase'] == 'qualifying'
    assert complete['phase'] == 'orbit' and complete['turns'] >= 1
    for a, b in [(start, firing), (verify, stopped), (orbit, complete)]:
        for field in ['r', 'v', 'q', 'omega', 'mass', 'perigee', 'apogee']:
            assert a[field] == b[field], field
    restored = run(exe, ['restore ' + manual[-4]['save']] + path[-3:])
    assert restored[0]['state'] == held and restored[1:] == manual[-3:]
    print('Manual and guided trajectories identical at both commands and after a real orbit.',
          round(firing['mass']-stopped['mass'], 3), 'kg consumed.')

    # Same seed, prolonged thrust versus an early cutoff. Rewind the bad burn
    # at its midpoint, release control and let the automatic cutoff complete.
    path = prefix + [advance(ignite), order(ignite, 5, 2)]
    late = run(exe, path + [advance(cut+1000), order(cut+1000, 6, 3)])
    early = run(exe, path + [advance(62000), order(62000, 6, 3),
                'branch 61800 2', order(61800, 6, 0), advance(178142)])
    a,b = early[-4]['state'],late[-1]['state']
    assert a['cause'] == b['cause'] == 'insertion-outside-band'
    assert b['mass'] < stopped['mass'] < a['mass'] and a['perigee'] < stopped['perigee']
    assert b['apogee'] > stopped['apogee']
    assert early[-3]['state']['insertion']['manual'] and early[-1]['state']['branch'] == 2
    assert early[-1]['state']['phase'] == 'orbit' and early[-1]['state']['v'] == orbit['v']
    print('Early periapsis and late apoapsis (km)', round(a['perigee']/1000,2),
          round(b['apogee']/1000,2), 'and recovered on branch 2.')

    # With the same automatic cutoff law, 15 s of delay shifts the
    # certified orbit. Waiting 150 s moves insertion outside the band.
    trials = []
    for delay in (300,3000):
        at = ignite+delay
        rows = run(exe, prefix + [advance(at), order(at,5,2), order(at,6,0), advance(178142)])
        guidance(rows[-4]['state'])
        assert rows[-4]['state']['phase'] == 'transfer'
        trials.append(rows)
    shifted, missed_apo = (x[-1]['state'] for x in trials)
    assert shifted['phase'] == 'orbit' and shifted['v'] != orbit['v']
    assert missed_apo['cause'] == 'insertion-outside-band'

    warp = run(exe, prefix + ['cmd 20000 5 1 4 9 1000', advance(80000,2), advance(80000,2),
                              advance(ignite), order(ignite,6,2), advance(80000,2)])
    assert [x['state']['rate'] for x in warp[-6:]] == [500,5,1,1,10,1]
    assert int(warp[-4]['state']['tick']) < ignite and 11 < warp[-4]['state']['insertion']['igniteIn'] <= 12
    assert int(warp[-1]['state']['tick']) < cut and 2.9 < warp[-1]['state']['insertion']['deltaV'] <= 3
    missed = run(exe, prefix + [advance(180000)])
    assert missed[-1]['state']['cause'] == 'burn-window-missed'
    delegated = run(exe, prefix + ['cmd 20000 5 1 4 11 2', advance(178142)])
    assert not delegated[-2]['state']['insertion']['manual']
    assert delegated[-1]['state']['phase'] == 'orbit'
    return [auto, guards, manual, late, early, warp, missed, delegated, *trials, practice(exe)]


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--native', type=Path, default=PILOT)
    parser.add_argument('--peer',action='store_true')
    args=parser.parse_args()
    results=exercise(args.native)
    if args.peer:
        stats={}
        other=exercise(WASM)
        equivalent(results,other,stats)
        for target,source in ((args.native,other),(WASM,results)):
            trial=source[2]
            restored=run(target,['restore '+trial[-4]['save'],advance(65793),
                                 order(65793,6,3),advance(178142)])
            equivalent(restored[1:],trial[-3:],stats)
        print('Cross-loaded mid-burn tapes agree',stats)
