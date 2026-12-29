"""Check the Earth-fixed return trace against inertial samples and flight."""
import argparse
from pathlib import Path
import math
from portable import PILOT, WASM, equivalent, run
from return_profile import launch, BURN, OFF, DROP, ENTRY
from return_window import ARM, ORBIT, INTENT, CONSENT


def compare(row, source):
    s, view = row['state'], row['forecast']
    assert view['target']=='stack' and view['tick']==s['tick'] and view['events']==s['events']
    assert 'returnPath' in view, 'Need samples from the selected return prediction'
    trace = view['returnPath']
    assert trace['source']==source
    h = s['home']
    plan = (h['window'] if source=='window' else h)['plan']
    hit = plan['nominalLanding']
    assert trace['at']==plan['at'] and int(plan['at'])>=0
    seq = trace['path']
    assert len(seq)%7==0 and 50<len(seq)//7<250
    points = [seq[i:i+7] for i in range(0,len(seq),7)]
    assert points[0][0]==0 and points[-1][0]==hit['afterBurn']
    assert all(0<q[0]-p[0]<=30.01 for p,q in zip(points,points[1:]))
    assert 0<plan['burn']<trace['split']<plan['flight']<hit['afterBurn']
    named = {p[0]:p for p in points}
    assert plan['burn'] in named
    # Project every point to Earth separately. The rotation at arrival
    # differs appreciably from both now and retrograde ignition.
    for t,x,y,z,gx,gy,gz in points:
        radius = math.hypot(x,y,z)
        theta = math.tau*(float(trace['at'])/20+t)/86164.09054
        c,b = math.cos(theta), math.sin(theta)
        scale = s['radius']/radius
        assert math.dist([gx,gy,gz],[scale*(x*c+y*b),scale*(-x*b+y*c),scale*z])<.001
    def distance(p):
        return math.hypot(*p[1:4])-s['radius']
    assert abs(distance(named[trace['split']])-h['automatic'])<.1
    assert abs(distance(named[plan['flight']])-h['interface'])<.1
    assert abs(distance(points[-1])-hit['level'])<.2
    for p,ref in [(named[plan['flight']],plan),(points[-1],hit)]:
        x,y,z=p[4:]
        assert abs(math.degrees(math.atan2(z,math.hypot(x,y)))-ref['latitude'])<1e-7
        assert abs(math.degrees(math.atan2(y,x))-ref['longitude'])<1e-7
    print(source,len(points),'samples from',trace['at'],'to',hit['surface'],
          round(hit['latitude'],4),round(hit['longitude'],4))
    return named


def trials(exe):
    select = ORBIT+['forecast 0',INTENT,'save','forecast 0','save',CONSENT,'forecast 0',
        f'cmd {ARM} 7 1 1 37 0','forecast 0',f'cmd {ARM} 8 1 1 37 2','forecast 0',
        'forecast 1','save',f'seek {ARM-1}','forecast 0','live','forecast 0']
    rows=run(exe,select)
    base,_,first,day,after,_,approved,_,cancelled,_,early,other,saved,_,past,_,back=rows[len(ORBIT):]
    compare(day,'window')
    assert first['save']==after['save'] and approved['forecast']['returnPath']==day['forecast']['returnPath']
    for r in (base,cancelled,other,past):
        assert 'returnPath' not in r['forecast']
    compare(early,'window')
    assert early['forecast']['returnPath']!=day['forecast']['returnPath']
    assert early['forecast']==back['forecast']
    assert run(exe,['restore '+saved['save'],'forecast 0'])[-1]['forecast']==early['forecast']

    manual = run(exe,launch[:6]+['forecast 0']+launch[6:]+['forecast 0',f'advance {OFF} 0',
                 f'advance {DROP} 0',f'advance {ENTRY} 0','forecast 0','advance 240000 0'])
    compare(manual[6],'aim')
    path = compare(manual[-6],'burn')
    assert manual[-2]['forecast']['returnPath']==manual[-6]['forecast']['returnPath']
    s=manual[-6]['state']
    assert path[0][1:4]==s['r']
    p=s['home']['plan']
    assert p['nominalLanding']['surface']=='land' and manual[-1]['state']['cause']=='land-impact'
    gaps = []
    for t,live in zip([p['burn'],manual[-6]['forecast']['returnPath']['split'],p['flight']],manual[-5:-2]):
        at=int(live['state']['tick'])
        assert abs((at-BURN)/20-t)<1
        gaps.append(math.dist(path[t][1:4],live['state']['r']))
    assert max(gaps)<500, gaps
    print('Manual burn position gaps at cutoff, separation and entry (m)',*[round(x,1) for x in gaps])
    # Fly both approved windows without crew inputs after scheduling. The
    # ignition solve replaces the preliminary plot. It stays a prediction
    # after arrival, separate from the recorded first surface crossing.
    trips=[]
    for mode,selection in [(1,day),(2,early)]:
        tick=int(selection['forecast']['returnPath']['at'])
        trip=run(exe,ORBIT+[INTENT[:-1]+str(mode),CONSENT,'forecast 0',
            f'advance {tick} 0','forecast 0',f'advance {tick+55100} 0','forecast 0'])
        proposal,fire,contact=trip[-5::2]
        assert proposal['forecast']['returnPath']==selection['forecast']['returnPath']
        route=compare(fire,'burn')
        assert fire['state']['home']['start']==str(tick)
        assert contact['forecast']['returnPath']==fire['forecast']['returnPath']
        assert selection['forecast']['returnPath']['path']!=fire['forecast']['returnPath']['path']
        sea=contact['state']['sea']
        actual=sea['strike']
        assert actual['surface']=='ocean' and actual['miss']<contact['state']['home']['window']['radius']
        dt=max(route)
        elapsed=(int(sea['touch'])-tick)/20
        # The strike is inertial. Compare in the rotating frame despite the
        # slightly different crossing times and local wave displacement.
        lat,lon=map(math.radians,(actual['latitude'],actual['longitude']))
        actual_ground=[fire['state']['radius']*x for x in
                       (math.cos(lon)*math.cos(lat),math.sin(lon)*math.cos(lat),math.sin(lat))]
        gap=math.dist(actual_ground,route[dt][4:])
        assert abs(elapsed-dt)<5 and gap<1500,(elapsed,dt,gap)
        print('Window',mode,'ignition forecast vs splash (s, m)',round(dt-elapsed,2),round(gap,1))
        trips.append(trip)
    return rows, manual, trips


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--native',type=Path,default=PILOT)
    ap.add_argument('--peer',action='store_true')
    args=ap.parse_args()
    first=trials(args.native)
    if args.peer:
        second=trials(WASM)
        stats={}
        equivalent(list(first),list(second),stats)
        print('Cross-client return forecasts agree',stats)
