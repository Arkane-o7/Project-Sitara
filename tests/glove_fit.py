"""Measure the resting gloves against the actual triangulated lap of each suit.

Use the live director's final pose. Heights are in the local thigh normal
direction, sampled at every glove vertex. This is a clothing fit test.
"""
from pathlib import Path
import sys
import numpy as np
from scipy.spatial.transform import Rotation
from profile import vertices
import recovery_scene as run


def rotation(q):
    return Rotation.from_quat(q[1:]+q[:1])


def read_suits(asset):
    laps={}
    hands={}
    for name,layer,face in vertices(asset,triangles=True):
        if name.startswith('REC.Thigh') and layer=='lap':
            laps.setdefault(name,[]).append(face)
        if name.startswith('REC.Fore') and layer=='glove':
            hands.setdefault(name,set()).update(face)
    return {k:np.asarray(v) for k,v in laps.items()},{k:np.asarray(list(v)) for k,v in hands.items()}


def gap(points,lap):
    # Cast along -Z in the thigh frame. Check the topmost face when
    # gathers or straps project to the same location.
    bounds=(lap[:,:,:2].min(axis=1)<=points[:,:2].max(axis=0)) & (
        lap[:,:,:2].max(axis=1)>=points[:,:2].min(axis=0))
    overlap=bounds.all(axis=1)
    if not overlap.any():return np.inf
    a,b,c=lap[overlap].transpose(1,0,2)
    b,c=b-a,c-a
    denom=b[:,0]*c[:,1]-c[:,0]*b[:,1]
    good=abs(denom)>1.e-12
    dx=points[:,0,None]-a[:,0]
    dy=points[:,1,None]-a[:,1]
    u=(dx*c[:,1]-dy*c[:,0])/np.where(good,denom,1.)
    v=(dy*b[:,0]-dx*b[:,1])/np.where(good,denom,1.)
    inside=good & (u>=0) & (v>=0) & (u+v<=1)
    top=np.where(inside,a[:,2]+b[:,2]*u+c[:,2]*v,-np.inf).max(axis=1)
    return (points[:,2]-top).min()*1000


def verify(pilot,folder):
    state=list(run.daytime(pilot))[-1]
    assert state['phase']=='recovered'
    parts={p['id']:p for p in state['recovery']['view']['poses']}
    worst=0.
    for suffix in ('','-low'):
        laps,hands=read_suits(folder/('recovery'+suffix+'.glb'))
        assert len(hands)==6 and len(laps)==6
        for name,hand in sorted(hands.items()):
            i=int(name[-1])
            elbow=parts[name]
            pivot=run.relative(elbow['r'],parts['REC.Suit'+str(i)])
            clearance=np.inf
            for side in 'LR':
                key='REC.Thigh'+side+str(i)
                thigh=parts[key]
                rot=rotation(thigh['q']).inv()*rotation(elbow['q'])
                positions=rot.apply(hand-pivot)+run.relative(elbow['r'],thigh)
                clearance=min(clearance,gap(positions,laps[key]))
            print(suffix or 'high',name,round(clearance,2),'mm')
            worst=max(worst,abs(clearance))
    assert worst<5.,worst


if __name__=='__main__':
    verify(Path(sys.argv[1]),Path(sys.argv[2]))
