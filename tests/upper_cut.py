"""Fly the C32-G transfer injection, with the same actuator in both pilots."""
import argparse
import math
from pathlib import Path
from piloting import ASSIST, LAUNCH
from portable import PILOT, WASM, commands, equivalent, run

START = 7280
CUE = 17109
CUT = 17509
FINISH = 178142


def order(tick, seq, action, actor=1, target=2):
    return f'cmd {tick} {seq} {actor} {target} 64 {action}'


def advance(tick, stop=0):
    return f'advance {tick} {stop}'


def guide(s):
    # Independent of the reported orbital elements, mass flow, energy,
    # acceleration and nose vector. Use the published inertial state and
    # the rehearsal's specified propulsive parameters and transfer apsides.
    mu, isp, force = 398600435507000., 448., 215746.3
    a = 6378136.6 + (400000 + 180000)/2
    radius, speed = math.hypot(*s['r']), math.hypot(*s['v'])
    dv = math.sqrt(mu*(2/radius-1/a)) - speed
    w, x, y, z = s['q']
    nose = [2*(x*z+w*y), 2*(y*z-w*x), 1-2*(x*x+y*y)]
    cosine = sum(ax*v for ax,v in zip(nose,s['v']))/speed
    ve = 9.80665*isp
    flow = force/ve
    kg = s['parts'][3]['propellant']
    cue = s['upper']
    assert s['firing'] == 8 and s['thrust'] == force
    assert abs(cue['deltaV']-dv) < 1e-7
    assert abs(cue['fuelIn']-kg/flow) < 1e-7
    if dv < 0 or cosine <= 0 or dv > -cosine*ve*math.log1p(-kg/s['mass']):
        assert cue['cutIn'] is None
    else:
        t = -s['mass']*math.expm1(-dv/(cosine*ve))/flow
        assert abs(cue['cutIn']-t) < 1e-6, (s['tick'],t,cue)


def exercise(exe):
    auto = run(exe, ASSIST + [advance(START-1),advance(START),advance(CUE),advance(CUT-1),
                              advance(CUT),advance(CUT+60),advance(FINISH)])
    assert 'upper' not in auto[-7]['state']
    for r in auto[-6:-3]:
        assert 'upper' in r['state'], 'Missing live C32-G guidance'
        assert not r['state']['upper']['manual']
        guide(r['state'])
    assert [r['state']['phase'] for r in auto[-3:]] == ['ascent','transfer','orbit']
    assert all('upper' not in r['state'] for r in auto[-3:])
    assert [int(e['tick']) for r in auto for e in r['events'] if e['kind']=='upper-cutoff']==[CUT]
    guards = commands(exe, [(order(0,1,1),5)] + [(line,0) for line in LAUNCH] + [
        (advance(START-1),0),(order(START-1,4,1),5),(advance(START),0),
        (order(START,4,1,actor=2),6),(order(START,4,1,actor=5),6),(order(START,4,1,target=1),6),
        (order(START,4,1.5),1),(order(START,4,-1),1),(order(START,4,3),1),
        (order(START,4,0),5),(order(START,4,2),5),(order(START,4,1),0),
        (order(START,5,1),5),(order(START,5,2),5),(advance(CUE),0),
        (f'cmd {CUE} 5 1 4 7 0',0),(order(CUE,6,2),5),(f'cmd {CUE} 6 1 4 8 0',0),
        (order(CUE,7,2),0),(order(CUE,8,2),5),(order(CUE,8,1),5)])
    route = ASSIST + [advance(CUE), order(CUE,5,1)]
    manual = run(exe,route+[advance(CUT-20), 'save', advance(CUT), order(CUT,6,2),
                             advance(CUT+60),advance(FINISH)])
    start, near, _, edge, stop, transfer, orbit = [r['state'] for r in manual[-7:]]
    for sample in (start,near,edge):
        guide(sample)
        assert sample['upper']['manual']
    assert 19 < start['upper']['cutIn'] < 21 and 0 < near['upper']['cutIn'] < 1.1
    assert start['rate']==1 and near['rate']==edge['rate']==.25
    assert 10 < near['upper']['deltaV'] < 11 and -.6 < edge['upper']['deltaV'] < 0
    assert stop['thrust']==stop['firing']==0 and 'upper' not in stop and stop['mass']==edge['mass']
    assert abs(near['mass']-stop['mass']-215746.3/(448*9.80665)) < 1e-6
    assert [e['tick'] for r in manual for e in r['events'] if e['kind']=='upper-target']==[str(CUT)], 'Missing crossing for retry'
    assert [e['kind'] for e in manual[-3]['events']]==['pilot-cutoff','upper-cutoff']
    assert [e['kind'] for e in manual[-2]['events']][:2]==['module-release','coasting']
    assert orbit['phase']=='orbit'
    for hand, guided in zip((stop,transfer,orbit),auto[-3:]):
        for k in ('phase','tick','mass','r','v','q','apogee','perigee','thrust','turns'):
            assert hand[k]==guided['state'][k], k
    print(f"Hand cutoff at T+{stop['met']:.2f}, {near['apogee']/1000:.2f} to {stop['apogee']/1000:.2f} km in 1 s. Verified orbit matches automatic.")
    trials = []
    for offset,expected in ((-200,'unsafe-transfer'),(-20,'insertion-outside-band'),
                             (-6,'coast-outside-band'),(-4,'none'),(4,'none'),
                             (6,'coast-outside-band'),(20,'insertion-outside-band')):
        at = CUT+offset
        retrial = ['branch 17200 2',advance(CUT),order(CUT,6,2),advance(FINISH)] if expected!='none' else []
        rows = run(exe,route+[advance(at),order(at,6,2),advance(185000)]+retrial)
        before,after,result = [r['state'] for r in rows[len(route):len(route)+3]]
        guide(before)
        assert before['mass']==after['mass'] and after['thrust']==0
        assert result['cause']==expected and result['phase']==('failed' if retrial else 'orbit')
        if retrial:
            assert rows[-4]['state']['upper']['manual'] and rows[-1]['state']['branch']==2
            assert rows[-1]['state']['v']==orbit['v'] and rows[-1]['state']['r']==orbit['r']
        print('Cut offset',offset/20,'s, projected high point',round(after['apogee']/1000,1),'km,',expected)
        trials.append(rows)
    warp = run(exe, ASSIST+[advance(15900),order(15900,5,1),'cmd 15900 6 1 4 9 1000']+[advance(30000,2)]*5)
    assert [r['state']['rate'] for r in warp[-6:]]==[50,1,.25,1,50,0]
    assert 15 < warp[-4]['state']['upper']['deltaV'] < 17
    assert -18 < warp[-3]['state']['upper']['deltaV'] < -16
    assert warp[-1]['state']['cause']=='upper-depleted' and warp[-1]['state']['parts'][3]['propellant']<1e-8
    assert 'upper' not in warp[-1]['state']
    assert [e['tick'] for r in warp for e in r['events'] if e['kind']=='upper-target']==[str(CUT)]
    late = run(exe,route+[advance(CUT+1),order(CUT+1,6,0),advance(FINISH)])
    assert late[-2]['state']['thrust']==0 and late[-1]['state']['phase']=='orbit'
    assert [e['kind'] for e in late[-2]['events']]==['manual-upper','upper-cutoff']
    delegate = run(exe,LAUNCH+[advance(CUE),order(CUE,4,1),f'cmd {CUE} 5 1 4 11 2',advance(FINISH)])
    assert not delegate[-2]['state']['upper']['manual'] and delegate[-1]['state']['phase']=='orbit'
    injection = run(exe,ASSIST+['cmd 0 5 5 2 10 810',advance(CUE),order(CUE,6,1),advance(CUT)])
    assert injection[-1]['state']['phase']=='failed' and int(injection[-1]['state']['tick'])==17400
    assert 'early-cutoff' in [e['kind'] for e in injection[-1]['events']]
    # Cross the target direction and keep turning until thrust does
    # negative work. The timer must not promise a cutoff on a bad aim.
    steer = run(exe,ASSIST+[advance(16000),order(16000,5,1),'cmd 16000 6 1 1 12 2',
                            'cmd 16000 7 1 1 59 -100',advance(16200),advance(16400),advance(16700)])
    for r in steer[-3:]:
        guide(r['state'])
    turned = steer[-1]['state']
    assert turned['pilot']['actualPitch']>100 and turned['upper']['deltaV']>0
    assert turned['upper']['cutIn'] is None and turned['upper']['fuelIn']>0
    assert 0 < steer[-3]['state']['upper']['cutIn'] < steer[-3]['state']['upper']['fuelIn']
    return [auto, guards, manual, *trials, warp, late, delegate, injection, steer, practice(exe)]


def practice(exe):
    cards = run(exe,['starts'])[0]['starts']
    assert [c['id'] for c in cards]==list(range(1,14)), 'Missing cutoff practice'
    card = cards[12]
    assert card['practice'] and card['role']==1 and not card['ground'] and card['ticks']==CUE-1200
    assert all(0<len(card[k])<=52 for k in ('name','prior','condition','next'))
    route = LAUNCH[:2]+['cmd 0 3 1 3 3 0',ASSIST[-1],advance(16000),order(16000,5,1),advance(CUE)]
    tail = ['save','log',advance(CUT),order(CUT,6,2),advance(FINISH)]
    uninterrupted = run(exe,route+tail)
    steps = ['read','prepare 13','work 17108','discard','prepare 13','work 15600','work 1509','adopt']
    results = run(exe,steps+tail)
    assert all(r['state']==results[0]['state'] and not r['events'] for r in results[:7])
    assert not results[2]['preparation']['ready'] and results[6]['preparation']['ready']
    opened = results[7]
    assert opened['state']==uninterrupted[len(route)-1]['state']
    assert opened['events']==[e for r in uninterrupted[:len(route)] for e in r['events']]
    assert opened['state']['upper']['manual'] and opened['state']['authority']==1
    assert results[8:]==uninterrupted[len(route):]
    assert run(exe,['restore '+results[8]['save']])[0]['state']==opened['state']
    assert results[-1]['state']['phase']=='orbit'
    print('Practice cutoff matches uninterrupted launch, fuel, events, command log, save and orbit.')
    return results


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
            restored=run(target,['restore '+trial[-5]['save'],advance(CUT),order(CUT,6,2),
                                 advance(CUT+60),advance(FINISH)])
            equivalent(restored[1:],trial[-4:],stats)
        print('Cross-loaded C32-G saves and inertial states agree',stats)
