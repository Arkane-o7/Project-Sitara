"""Mechanical checks on the exact approach mesh in authoring coordinates.

Run in one worker. The raw-export and in-player checks are separate.
"""
import argparse
import json
from math import pi
from pathlib import Path
import sys
import numpy as np
from yard_scene import ALIGNMENT, BASE, add, turn, rot
from yard_platforms import verify
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'blender'))
from approach import structure, PINS, LEVELS, WEST_LEVELS, WEST_TRACK
from stack_frame import nearest
from mission import connection, Flight, HZ

REFERENCE=[(-3.27,0,25.75),(3.27,0,25.75),(0,0,25.),(-3.92,0,6.),(3.92,0,6.),(0,0,7.)]


def array(forms):
    layers,triangles=zip(*forms.triangles())
    t=np.array(triangles)
    normals=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
    assert np.min(np.sqrt((normals**2).sum(1)))>1.e-7
    return np.array(layers),t


def sweep(moving):
    # Conservative bounds of the entire leaves in the transverse plane.
    # At 20.4 m radius the nearest half-step on this 0.10 degree grid
    # is within 18 mm. Include every vertex of every triangle.
    for z,(lo,hi) in zip(WEST_LEVELS,((11.5,23),(19,31),(27,38),(35,47),(47,59),(59,70))):
        assert lo<=z<=hi
    nearest_seam=8.
    for key,forms in moving.items():
        sections=list(forms.triangles())
        p=np.array(list(set(point for layer,tri in sections if layer!='cleat' for point in tri)))
        cleat=np.array(list(set(point for layer,tri in sections if layer=='cleat' for point in tri)))
        x,y,z=p.T
        u,v,w=PINS[key]
        assert 23.<w<27.
        assert np.hypot(x,y).max()<20.4
        for a in np.linspace(0.,pi*.5,901):
            c,s=np.cos(a),np.sin(a)
            if key=='AP2.E':
                e=v+c*y+s*z
                h=w-s*y+c*z
                # Separate from the next deck, fixed headstock and shells.
                assert min(h)>24.7 and max(h)<LEVELS[2]-1.35
                assert max(e)<-1.78 and min(e)>-7.06
                assert max(e[abs(x)<2.42])<-2.24
            else:
                sign=1. if u>0. else -1.
                e=v-s*sign*x+c*y
                d=sign*(u+c*x+sign*s*y)
                # The spindle sleeve stays under the bearing. The carriage
                # sits behind the deployed section with its front chord
                # at v+0.46 m.
                trunnion=sign*(u+c*cleat[:,0]+sign*s*cleat[:,1])
                back=v-s*sign*cleat[:,0]+c*cleat[:,1]
                assert trunnion.max()<8.05 and trunnion.min()>6.93
                assert back.max()<v+.46-.116-.08 and back.min()>v-.6
                assert cleat[:,2].min()>-1.1385 and cleat[:,2].max()<2.2085
                nearest_seam=min(nearest_seam,d.min())
                # Keep the installed width and check both the parking
                # volume and the entire arc against the gate and guides.
                assert d.min()>.05 and d.max()<27.55 and e.max()<v-.06
                if a==0:assert d.max()>27. and e.min()>12.
                if a==pi*.5:assert d.max()<7.69
                # The side girder now reaches the near shoulder. Keep
                # the central strip clear, and explicitly check radial
                # distance to the booster as the outboard end turns.
                assert e.min()>.35 and np.all(e[d<6.1]>1.86)
                assert np.hypot(d-3.92,e).min()>2.0
                # Keep a separate bound for each facet of the oblique
                # leading edge when near the liquid core.
                if e.min()<2.24:
                    assert d[e<2.24].min()>4.62
    return nearest_seam


def locate(t,shift):
    return np.array(t)+np.array(shift)


def transformed(parts,state):
    q={p['id']:p['rotation'] for p in state['yard'].get('platforms',[])}
    angles=ALIGNMENT.hall
    for key,(layers,t) in parts.items():
        if key in q:
            axes=np.array([turn(-angles,rot(q[key],turn(angles,p))) for p in np.eye(3)])
            t=np.einsum('ijk,kl->ijl',t,axes)
        yield layers,locate(t,PINS[key])


def envelope(fixed,mobile):
    for name,(layer,t) in [('station',fixed),*mobile.items()]:
        if name!='station':t=locate(t,PINS[name])
        lo,hi=t.min(1),t.max(1)
        for floor,roof,radius in ((.03,11.,10.),(11.,23.,6.),(23.,62.5,4.)):
            active=(lo[:,0]<radius)&(hi[:,2]>floor+.0005)&(lo[:,2]<roof-.0005)
            conflict=active&(lo[:,1]<radius)&(hi[:,1]>-radius)
            assert not conflict.any(),(name,'exit path',floor,set(layer[conflict]))
        if name=='station':
            col=t[layer=='column'].reshape(-1,3)
            assert col[:,2].min()==9. and col[:,2].max()==74.
            anchors={round(k,2) for k in np.abs(col[:,0]) if abs(k)>5.}
            assert len(anchors)>=12
            for a in (-11.81,-8.83,-7.66,7.66,8.83,11.81):
                # Use the top cross-section, away from the support plates
                # every two metres. Their triangles bias a full-height mean.
                cap=col[(np.abs(col[:,0]-a)<.36)&(col[:,2]==74.),1]
                mid=(cap.min()+cap.max())*.5
                target=-10.98 if abs(a)==7.66 else WEST_TRACK
                assert abs(mid-target)<.023,(a,mid,target)


def obstacle(layers,t,a,b):
    # Segment vs triangle, double-sided. Mask coplanar and parallel faces.
    d=b-a
    edge=t[:,1]-t[:,0]
    base=t[:,2]-t[:,0]
    h=np.cross(d,base)
    det=np.einsum('ij,ij->i',edge,h)
    inv=np.divide(1.,det,out=np.zeros_like(det),where=np.abs(det)>1.e-10)
    first=a-t[:,0]
    u=np.einsum('ij,ij->i',first,h)*inv
    j=np.cross(first,edge)
    v=np.einsum('j,ij->i',d,j)*inv
    w=np.einsum('ij,ij->i',base,j)*inv
    hit=(u>=0.)&(v>=0.)&(u+v<=1.)&(w>0.)&(w<1.)
    if not hit.any():return
    i=np.flatnonzero(hit)[w[hit].argmin()]
    return round(float(w[i]*np.linalg.norm(d)),3),str(layers[i]),(a+w[i]*d).round(2).tolist()


def in_between(pilot):
    with connection(pilot) as send:
        f=Flight(send)
        f.command(49,0,3)
        for i in range(1,6):
            f.command(49,1,3)
            y=f.command(49,2,3)['yard']
            start=f.tick
            for n in range(1,100):
                if n%10==0:continue
                state=f.at(start+round(y['duration']*HZ*n/100))
                assert state['yard']['step']==i
                yield f'job-{i}-{n}%',state
            f.until(lambda s:s['yard']['step']>i,10,'lift')


def check(detail,frames,g05,cam,pilot):
    fixed,plates=structure(detail)
    assert len(plates)==3
    seam=sweep(plates)
    base=array(fixed)
    mobile={k:array(v) for k,v in plates.items()}
    envelope(base,mobile)
    # Three lenses in each of the five handling phases, and the matched
    # reference angle looking between the west halves of the work levels.
    failures=[]
    cases=0
    floor=np.array((0.,0.,-BASE))
    def index(shapes):
        return [(labels,t,t.min(1).T,t.max(1).T) for labels,t in shapes]
    station=index([base])
    def test(label,shapes,eye,goal):
        nonlocal cases
        cases+=1
        a,b=floor+eye,floor+goal
        lo,hi=np.minimum(a,b),np.maximum(a,b)
        for layers,t,left,right in station+shapes:
            possible=(left[2]<=hi[2])&(right[2]>=lo[2])
            for k in (0,1):
                possible&=(left[k]<=hi[k])&(right[k]>=lo[k])
            if not possible.any():continue
            hit=obstacle(layers[possible],t[possible],a,b)
            if hit:failures.append((label,hit))
    scene=[base,*transformed(mobile,g05)]
    for pt in REFERENCE:
        test('reference '+str(pt),index(scene[1:]),(-cam[0],-cam[1],cam[2]),pt)
    by_angle={}
    import itertools
    for name,s in itertools.chain(frames.items(),in_between(pilot)):
        y=s['yard']
        if y['segment']!=1:continue
        key=json.dumps(y.get('platforms'))
        if key not in by_angle:by_angle[key]=index(transformed(mobile,s))
        for shot in y['views']:
            test(name+' '+shot['label'],by_angle[key],shot['eye'],shot['aim'])
    print('High' if detail else 'Low',sum(len(t) for l,t in scene),'triangles,',cases,
          'rays, minimum half-gap',round(float(seam),4),'m')
    for item in failures:print(item)
    assert not failures,len(failures)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('pilot',type=Path)
    ap.add_argument('frames',type=Path)
    ap.add_argument('fit',type=Path)
    ap.add_argument('--high',action='store_true')
    args=ap.parse_args()
    frames=json.loads(args.frames.read_text())
    verify(frames)
    cam=json.loads(args.fit.read_text())['high' if args.high else '-low']['camera']
    g05=nearest(args.pilot,cam[7])
    check(args.high,frames,g05,cam,args.pilot)
