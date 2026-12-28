"""Exercise the actual moving-pad snapshot against the authoring alignment.

With an asset directory, also apply it to the exported GLB pivots.
The coordinate checks use neither a renderer nor the C++ pose functions.
"""
import argparse
import json
import math
from pathlib import Path
import sys

from mission import connection, Flight, HZ
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from yard_path import ALIGNMENT, BASE

AXLES=(-2.875,-.985,.985,2.875)
DOORS=(29.5,24.7,22.5)


def add(a,b):
    return tuple(x+y for x,y in zip(a,b))


def rot(q,p):
    w,x,y,z=q
    a,b,c=p
    u,v,h=2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)
    return (a+w*u+y*h-z*v,b+w*v+z*u-x*h,c+w*h+x*v-y*u)


def turn(a,p):
    x,y,z=p
    c,s=math.cos(a),math.sin(a)
    return c*x-s*y,s*x+c*y,z


def near(a,b,key,tol=1.e-8):
    assert math.dist(a,b)<tol,(key,a,b,math.dist(a,b))


def audit(s,pivots):
    y=s['yard']
    if y['live']:
        assert (y['ventAge']>0 if y['loss'] else y['ventAge']==-1)
    else:
        assert y['ventAge']==0
    assert 'poses' in y,'The scene must include the mobile and independent ground components'
    poses={p['id']:p for p in y['poses']}
    assert len(poses)==len(y['poses'])==33
    assert not {'ARM','UMB','SERVICE','LPS','SLP','SVAB','VAB','RAIL'}.intersection(poses)
    assert sum(p['mass'] for p in s['parts'] if p.get('suspended'))==y['hookKg']
    for i,p in enumerate(s['parts']):
        assert bool(p.get('suspended'))==(y['segment']==1 and y['payload']&(1<<i)!=0)
        if p.get('suspended'):
            assert p['pending'] and 'r' not in p
    def move(key,point):
        m=poses[key]
        q=m['rotation']
        assert abs(math.hypot(*q)-1.)<1.e-12
        return add(m['offset'],rot(q,point))
    def pivot(key,p):
        expected=move(key,p)
        if pivots:
            # Manifest pivots are stored as float32. Measure export error
            # separately from double-precision scene closure.
            near(pivots[key],p,key+' export',.5e-6)
            near(move(key,pivots[key]),expected,key+' transformed export',.5e-6)
        return expected
    x,y0,z,heading=ALIGNMENT.at(y['distance'])
    deck=(x,y0,z-BASE+y['jack'])
    near(pivot('MOUNT',(0,0,0)),deck,'deck')
    near(pivot('T0',(0,2.56,.67)),add(deck,turn(heading,(0,2.56,.67))),'T0')
    for side,sign in (('L',1),('R',-1)):
        for j,w in enumerate(DOORS,1):
            key=f'HSD{j}{side}'
            near(move(key,(0,0,0)),turn(ALIGNMENT.hall,(0,sign*.5*w*y['gate'],0)),key)
    u,v,h,angle=ALIGNMENT.at(y['distance']-y['retreat'])
    base=u,v,h
    near(pivot('CARRIER',(0,0,BASE)),base,'transporter')
    for i,t in enumerate(y['trucks']):
        a,b=7 if i&2 else -7,7 if i&1 else -7
        truck=add(base,turn(angle,t['pivot']))
        near(pivot(f'TRUCK{i}',(a,b,BASE)),truck,'truck centre')
        near(pivot(f'JACK{i}',(a,b,BASE)),
             add(base,turn(angle,(a,b,y['ram']))),'jack centre')
        tilt=math.atan(t['grade'])
        def axle(dx,dy,dz):
            c,r=math.cos(tilt),math.sin(tilt)
            return add(truck,turn(angle+t['swivel'],(dx*c-dz*r,dy,dx*r+dz*c)))
        for j,dx in enumerate(AXLES):
            key=f'AXLE{i}{j}'
            static=(a+dx,b,BASE+.5)
            near(pivot(key,static),axle(dx,0,.5),key)
            # A witness on the tread moves forwards at the crown. A sign
            # error in roll leaves the contact centres unchanged.
            witness=add(static,(0,.375,.5))
            near(move(key,witness),axle(dx+.5*math.sin(t['roll']),.375,
                                        .5+.5*math.cos(t['roll'])),key+' roll')


def views(exe,lenses=False):
    with connection(exe) as send:
        f=Flight(send)
        assert 'yard' not in f.state
        f.command(49,0,3)
        for i in range(1,18):
            assert f.state['yard']['step']==i
            yield 'start-%02d'%i,f.state
            f.command(49,1,3)
            y=f.command(49,2,3)['yard']
            times={8:[100,2200,3200,4000],10:[1020,3180,6170,8080],
                   12:[7,125,950]}.get(i,[y['duration']*.5] if y['duration'] else [])
            if lenses:
                # Follow the last vertical approach, backing through the
                # moving doorway, both bends, the empty return and stow.
                if i<=6 or i==13:
                    times=[y['duration']*k/10 for k in range(1,10)]+[y['duration']-.05]
                elif i==8:
                    times=[100,400,600,720,780,820,850,890,920,980,1100,1250,1350,
                           1450,1560,1720,1900,2100,2400,2800,3200,3600,4100,4500,4754]
                elif i==10:
                    times=[40,240,580,900,1300,1800,2400,3100,3900,4800,5200,5800,
                           6400,7100,7700,8250,8550,8750,8970,9180,9300,9440,9552]
                elif i==12:
                    times=[2,7,15,50,150,300,450,600,750,900,1050,1200,1400,1550,1661]
            start=f.tick
            if i==16:
                first=f.at(start+1)
                assert first['yard']['ventAge']==-1 and first['parts'][3]['propellant']>0
                second=f.at(start+2)
                assert abs(second['yard']['ventAge']-1/HZ)<1.e-9
                assert second['yard']['loss']>0 and second['yard']['flow']>0
            for j,seconds in enumerate(times):
                s=f.at(start+int(HZ*seconds))
                assert s['yard']['step']==i,(i,seconds,s['yard']['step'])
                yield 'move-%02d-%d'%(i,j),s
            f.until(lambda s:s['yard']['step']>i,19000,'phase')
        yield 'ready',f.state
        assert f.state['role']==1 and not f.state['boarded']
        yield 'boarded',f.command(1)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('pilot',type=Path)
    p.add_argument('--assets',type=Path)
    p.add_argument('--output',type=Path)
    p.add_argument('--lenses',action='store_true',help='Sample approaches and swings for sightline checks')
    args=p.parse_args()
    pivots={}
    if args.assets:
        manifest=json.loads((args.assets/'assembly.json').read_text())
        pivots={p['id']:p['pivot_enu'] for p in manifest['parts']}
    frames={}
    for name,s in views(args.pilot,args.lenses):
        audit(s,pivots)
        frames[name]=s
    if args.lenses:
        from yard_hoist import audit as hoist
        from yard_platforms import verify
        verify(frames)
        for s in frames.values():hoist(s)
    if args.output:args.output.write_text(json.dumps(frames)+'\n')
    print(len(frames),'states, 33 pad transforms and 16 axle witnesses each. Checked all 17 approvals.')
