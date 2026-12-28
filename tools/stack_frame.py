"""G05 at the nearest obtainable core rise. Test both symmetric corners.

Use the real pilot for timing, suspended hardware and assembly. Reject
candidate camera positions behind the exported high-bay steel or cladding.
"""
import argparse
import json
from math import pi,dist
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from profile import vertices
from mission import connection, Flight, HZ
from yard_scene import ALIGNMENT, BASE, add, rot, turn
from yard_hoist import audit


def nearest(pilot,rise):
    with connection(pilot) as send:
        f=Flight(send)
        f.command(49,0,3)
        for i in (1,2):
            f.command(49,1,3)
            y=f.command(49,2,3)['yard']
            assert y['step']==i
            if i==1:f.until(lambda s:s['yard']['step']==2,250,'booster')
        # Use the approach polynomial to bracket two pilot ticks. No state
        # assignments. The accepted snapshot must straddle the photo rise.
        total=round(y['duration']*HZ)
        def expected(t):
            u=t/total
            return y['delta'][2]*(1.-u**3*(10+u*(-15+6*u)))
        tick=next(t for t in range(total) if expected(t)<=rise)
        a=f.at(f.tick+tick-1)
        b=f.at(f.tick+1)
        assert a['yard']['delta'][2]>=rise>=b['yard']['delta'][2]
        sample=min((a,b),key=lambda s:abs(s['yard']['delta'][2]-rise))
        assert sample['yard']['step']==2 and sample['yard']['running']
        audit(sample)
        return sample


def sub(a,b):
    return tuple(u-v for u,v in zip(a,b))


def dot(a,b):
    return sum(u*v for u,v in zip(a,b))


def cross(a,b):
    x,y,z=a
    u,v,w=b
    return y*w-z*v,z*u-x*w,x*v-y*u


def cast(a,b,tri):
    p,q,r=tri
    edge=sub(q,p)
    base=sub(r,p)
    d=sub(b,a)
    h=cross(d,base)
    det=dot(edge,h)
    if abs(det)<1.e-9:return
    t=sub(a,p)
    u=dot(t,h)/det
    if not 0<=u<=1:return
    j=cross(t,edge)
    v=dot(d,j)/det
    if v<0 or u+v>1:return
    hit=dot(base,j)/det
    if 0.<hit<1.:return hit*dist(a,b)


def trial(path,camera,state):
    poses={p['id']:p['rotation'] for p in state['yard']['platforms']}
    parts=json.loads((path.parent/'assembly.json').read_text())['parts']
    pivots={p['id']:p['pivot_enu'] for p in parts}
    x,y,z,a=ALIGNMENT.at(0)
    def point(p):
        return add((x,y,z-BASE),turn(a,p))
    targets=[point((u,0,h)) for u,h in [
        (-3.27,25.75),(3.27,25.75),(0,25.),(-3.92,6.),(3.92,6.),(0,7.)]]
    choices=[]
    for sign in (1,-1):
        candidate=camera.copy()
        if sign<0:
            candidate[0],candidate[1]=-camera[0],-camera[1]
            candidate[3]-=pi
        choices.append((candidate,point(candidate[:3]),{}))
    for key,layer,tri in vertices(path,True):
        if key in poses:
            pin=pivots[key]
            tri=[add(pin,rot(poses[key],sub(v,pin))) for v in tri]
        elif key!='SVAB' and not key.startswith('HSD'):continue
        lo=min(v[2] for v in tri)
        hi=max(v[2] for v in tri)
        if lo>camera[2]+z-BASE or hi<6.+z-BASE:continue
        for candidate,eye,hits in choices:
            for i,target in enumerate(targets):
                radius=cast(eye,target,tri)
                if radius and radius<hits.get(i,(1.e4,))[0]:
                    hits[i]=(round(radius,3),key,layer)
    for camera,eye,hits in choices:
        print(path.name,'corner',tuple(round(v,2) for v in camera[:3]),'blocked',len(hits),list(hits.values())[:2])
    best,_,hits=min(choices,key=lambda option:len(option[-1]))
    return None if hits else best


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('pilot',type=Path)
    parser.add_argument('assets',type=Path)
    parser.add_argument('fit',type=Path)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    fits=json.loads(args.fit.read_text())
    s=nearest(args.pilot,fits['high']['camera'][7])
    print('Measured lift at tick',s['tick'],s['yard']['delta'][2],'m')
    result={'state':s,'cameras':{}}
    for tier in ('high','-low'):
        cam=fits[tier]['camera']
        assert abs(cam[7]-s['yard']['delta'][2])<.005
        path=args.assets/('pad'+('' if tier=='high' else tier)+'.glb')
        result['cameras'][tier]=trial(path,cam,s)
    if not all(result['cameras'].values()):
        raise ValueError('Revisit the G05 pose against the actual bay')
    args.output.write_text(json.dumps(result)+'\n')
