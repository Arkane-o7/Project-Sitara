"""Read the live entry forecast and then fly to contact with ordinary pilot inputs."""
import argparse
import math
from pathlib import Path

from portable import commands, equivalent, PILOT, run, WASM
from return_profile import launch, DROP, ENTRY

AT = 5088110
PRACTICE = ['prepare 2', f'work {AT}', 'adopt', f'cmd {AT} 15 1 4 9 1']
SAMPLE = 3000


def distance(a, b):
    # Independent haversine check. Positions in the replies are degrees.
    lat, lon, phi, lam = map(math.radians, (a['latitude'], a['longitude'], b['latitude'], b['longitude']))
    hav = math.sin((phi-lat)/2)**2 + math.cos(lat)*math.cos(phi)*math.sin((lam-lon)/2)**2
    return 2*6378136.6*math.asin(math.sqrt(hav))


def read(before, row, after):
    assert before['save']==after['save']
    assert before['state']==row['state']==after['state']
    p, s = row['landing'], row['state']
    for key in ('model', 'run', 'branch', 'tick', 'events'):
        assert p[key]==s[key], key
    assert p['goalDeg']==s['entry']['bankDemandDeg'] and p['bankDeg']==s['entry']['bankDeg']
    return p


def trial(exe, start, change=None, offset=SAMPLE):
    at = AT+offset
    steps = PRACTICE + ([f'cmd {AT} 16 1 1 31 {start}'] if start else [])
    query = ['save','landing','save']
    steps += query + [f'advance {at} 0'] + query
    if change is not None:
        steps += [f'cmd {at} 17 1 1 31 {change}']
    steps += query + [f'advance {at+600} 0'] + query + [f'advance {AT+20000} 0']
    rows = run(exe, steps)
    snapshots = [(read(rows[i-1], r, rows[i+1]), r['state']) for i,r in enumerate(rows) if 'landing' in r]
    assert len(snapshots)==4
    initial, before, after, later = [p for p,_ in snapshots]
    if start==0:
        assert initial['hold']==initial['level']
    if change==0:
        assert before['level']==after['hold']
    if change is None:
        assert before==after
    final = rows[-1]['state']
    strike = final['sea']['strike']
    assert final['phase']=='afloat' and strike['surface']=='ocean'
    for i,(p,s) in enumerate(snapshots):
        w=s['home']['window']
        target={'latitude':w['targetLat'],'longitude':w['targetLon']}
        assert abs(strike['miss']-distance(strike,target))<1e-5
        for option in (p['hold'],p['level']):
            assert option and option['surface']=='ocean'
            assert abs(option['miss']-distance(option,target))<1e-5
        if i<2 and change is not None:
            continue
        error=distance(p['hold'],strike)
        dt=p['hold']['seconds']+s['world']-strike['world']
        print(start,change,s['tick'],'forecast error %.2f km, %+.2f s'%(error/1000,dt),flush=True)
        assert error<3000 and abs(dt)<8,(start,change,error,dt)
        assert (p['hold']['miss']<=w['radius'])==(distance(strike,target)<=w['radius'])
    return [p for p,_ in snapshots]+[strike]


def late_reversal(exe):
    # After two successive rolls, the final 180-degree request can take
    # more than 160 s to settle. Heat, trim and load evolve all the while.
    steps=PRACTICE + [f'cmd {AT} 16 1 1 31 45','advance 5091110 0','cmd 5091110 17 1 1 31 -90',
                      'advance 5093720 0','cmd 5093720 18 1 1 31 90','save','landing','save',
                      'advance 5097220 0','landing','advance 5108110 0']
    rows=run(exe,steps)
    p=read(*rows[-6:-3])
    locked=rows[-2]['landing']
    strike=rows[-1]['state']['sea']['strike']
    assert p['hold'] and p['level'] and locked['hold'] and locked['level'] is None
    assert distance(p['hold'],strike)<3000 and distance(locked['hold'],strike)<3000
    print('Two reversals, bank closeout, forecast error %.2f km'%(distance(p['hold'],strike)/1000),flush=True)
    return [p,locked,strike]


def fault(exe):
    steps = launch+[f'advance {DROP} 0',f'cmd {DROP} 7 5 1 30 .05',f'advance {ENTRY} 0',
                    'save','landing','save','advance 220000 0']
    rows = run(exe,steps)
    p=read(*rows[-4:-1])
    assert p['hold'] is None and p['level'] is None
    assert rows[-1]['state']['cause']=='shield-breach'
    return p


def early(exe):
    # Deliberately depart outside any planned recovery pass. There is no
    # target to measure a miss against. A terrain crossing must stay visible.
    result=run(exe, launch+[f'advance {ENTRY} 0','landing','advance 236000 0'])
    p=result[-2]['landing']['hold']
    strike=result[-1]['state']['sea']['strike']
    assert p['miss'] is None and strike['miss'] is None and p['surface']==strike['surface']=='land'
    assert distance(p,strike)<15000
    return p


def contact(exe):
    # The first contact is fixed throughout drift. A search crew's display
    # may only use the recovery instruments until the crew is aboard.
    steps=PRACTICE+['cmd 5088110 16 1 1 31 45','advance 5105021 0',
                    'advance 5105022 0','advance 5108110 0','save',
                    'cmd 5108110 17 1 4 11 7','seek 5105021','seek 5105022','live']
    rows=run(exe,steps)
    before,at,later=[r['state'] for r in rows[-8:-5]]
    hit=at['sea']['strike']
    assert before['sea']['strike'] is None and at['sea']['touch']==at['tick']
    assert hit['surface']=='ocean' and hit['miss']>at['home']['window']['radius']
    assert later['sea']['strike']==hit and later['r']!=at['r']
    ship,prior,replay,live=[r['state'] for r in rows[-4:]]
    assert ship['role']==7 and ship['sea']['strike']['miss'] is None and live==ship
    assert prior==before and replay==at
    restored=run(exe,['restore '+rows[-5]['save']])[0]['state']
    assert restored==later
    print('Verified first contact across drift, recovery role, replay and restore.')
    return hit


def suite(exe, brief):
    commands(exe,[('landing',5),('landing 1',1)])
    results=[early(exe),fault(exe),contact(exe)]
    if not brief:
        results.append(late_reversal(exe))
    for case in ([(45,0)] if brief else [(0,),(45,),(-45,),(90,),(-90,),(45,0),(-45,45,4400),(90,-60,4600)]):
        results.append(trial(exe,*case))
    return results


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--pilot',type=Path,default=PILOT)
    parser.add_argument('--peer',type=Path,nargs='?',const=WASM)
    parser.add_argument('--brief',action='store_true')
    args=parser.parse_args()
    native=suite(args.pilot,args.brief)
    if args.peer:
        equivalent(native,suite(args.peer,args.brief),{})
    print('Entry forecast, unplanned land crossing, read isolation and first contact passed.')
