"""Validate the display joints against a real transfer in simulation time."""
from pathlib import Path
import sys
import math
import recovery_scene as run


def local(part,parent):
    # q(parent)^-1 * q(part), with stable sign across the quaternion seam.
    w,x,y,z=parent['q']
    a,b,c,d=part['q']
    q=(w*a+x*b+y*c+z*d,w*b-x*a-y*d+z*c,w*c-y*a-z*b+x*d,w*d-z*a-x*c+y*b)
    return tuple(math.copysign(1,q[0])*v for v in q)


def angle(q,r=(1,0,0,0)):
    return math.degrees(2*math.acos(min(1,abs(run.dot(q,r)))))


def exercise(pilot):
    run.TICKS=range(run.FIRST_EXIT,run.FIRST_EXIT+3*run.STEP+1)
    rotation={}
    peak={}
    positions=[]
    for state in run.daytime(pilot):
        view=state['recovery']['view']
        parts={p['id']:p for p in view['poses']}
        assert len(parts)==len(view['poses'])
        for i,crew in enumerate(state['recovery']['egress']['crew'],1):
            def part(key):
                name=f'REC.{key}{i}'
                assert name in parts,('missing joint',name)
                return parts[name]
            torso=part('Suit')
            for key,point in [('Head',(0,.659,.029)),('ForeL',(.221,.15,.051)),('ForeR',(-.221,.15,.051))]:
                node=part(key)
                assert math.dist(run.relative(node['r'],torso),point)<1.e-5
                q=local(node,torso)
                prev=rotation.get((key,i),q)
                assert angle(q,prev)<4.,(state['tick'],key,i,angle(q,prev))
                rotation[key,i]=q
                if key!='Head' and crew['outside'] is None:
                    assert angle(q)<.001
                peak[key,i]=max(peak.get((key,i),0),angle(q))
            for side,a in [('L',1),('R',-1)]:
                upper=part('Upper'+side)
                assert math.dist(run.relative(upper['r'],torso),(a*.201,.409,.034))<1.e-5
                assert angle(local(upper,torso))<.001
                assert math.dist(run.relative(part('Fore'+side)['r'],upper),(a*.020,-.259,.017))<1.e-5
                cap=part('Knee'+side)
                assert cap['r']==part('Boot'+side)['r']
                # The cloth follows the bisector of the shin and thigh.
                upper=local(cap,part('Thigh'+side))
                lower=local(part('Boot'+side),cap)
                assert angle(upper,lower)<.001
            if int(state['tick'])%25==0:
                positions.append([state['tick'],i,torso,part('Head'),part('ForeL'),part('ForeR'),part('KneeL'),part('KneeR')])
    assert state['phase']=='recovered'
    for key,value in peak.items():
        assert 6.<value<45.,(key,value)
    print('Joint excursions in degrees', {str(k):round(v,2) for k,v in peak.items()})
    return positions


if __name__=='__main__':
    native=exercise(Path(sys.argv[1]))
    if len(sys.argv)>2:
        assert native==exercise(Path(sys.argv[2]))
        print('Shared pilot checkpoints agree across native and WASM.')
