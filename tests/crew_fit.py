"""Sweep both exported suit tiers through a live three-seat extraction.

Run with the native pilot. Read the rendered poses in the cabin frame.
The test never inserts a pose into the mission or advances a person by
anything except the normal operator commands.
"""
from pathlib import Path
import sys
import json
import numpy as np
from scipy.spatial.transform import Rotation
from profile import read
import recovery_scene as run

root=Path(__file__).resolve().parents[1]
pilot=Path(sys.argv[1]) if len(sys.argv)>1 else root/'build/native/pilot'
out=Path(sys.argv[2]) if len(sys.argv)>2 else root/'build/assets'
rig={i:[f'REC.{part}{i}' for part in ('Suit','ThighL','ThighR','BootL','BootR','KneeL','KneeR','Head','ForeL','ForeR','UpperL','UpperR')] for i in (1,2,3)}
parts={part for seat in rig.values() for part in seat}
# The GLB reader includes the root translation. Live actor transforms
# replace that translation with an ECI joint centre on both clients.
pivots={part["id"]:np.asarray(part["pivot_enu"]) for part in json.loads(
    (out/"recovery.json").read_text())["parts"]}
assets=[]
for level in ('','-low'):
    glb=read(out/('recovery'+level+'.glb'))
    missing=parts-{p for p,_ in glb}
    assert not missing,missing
    assets.append({p:np.unique([v for (part,_),vs in glb.items() if part==p for v in vs],axis=0)-pivots[p]
                   for p in parts})


def rotate(q):
    return Rotation.from_quat(q[1:]+q[:1])


def station(rows,state,poses,n):
    back=rotate(state['q']).inv()
    for part in rig[n]:
        a=poses[part]
        centre=back.apply(np.array(a['r'])-state['r'])+state['com']
        yield part,(back*rotate(a['q'])).apply(rows[part])+centre


def sweep():
    run.TICKS=[run.OPEN,run.READY,run.READY+20,*range(run.FIRST_EXIT,run.FIRST_EXIT+3*run.STEP+1)]
    min_gap=np.full((2,3),np.inf)
    where={}
    touches=[]
    right=Rotation.from_rotvec([-.775,0.,0.])
    counts=np.zeros((2,3),dtype=int)
    for s in run.daytime(pilot):
        t=int(s['tick'])
        e=s['recovery']['egress']
        v=s['recovery']['view']
        poses={p['id']:p for p in v['poses']}
        assert 'REC.Landing' in poses and parts<=poses.keys()
        if t>=run.READY:assert v['shot']['subject']=='egress'
        for i,who in enumerate(e['crew'],1):
            # Even the last occupied couch has an actual person. On
            # receipt the root stays at that seat's assigned dock.
            hip=poses[rig[i][0]]
            q=rotate(s['q']).inv()
            seat=q.apply(np.array(hip['r'])-s['r'])+s['com']
            delta=seat-np.array(who['position'])
            assert np.linalg.norm(delta)<.326,(t,delta)
            if who['aboard'] is not None:
                assert np.linalg.norm(delta)<.00001
            if who['released'] is None or who['aboard'] is not None: continue
            for k,rows in enumerate(assets):
                for part,points in station(rows,s,poses,i):
                    x,y,z=points.T
                    # Solve in the rack frame, including the protruding
                    # switches and the thick back of the fascia.
                    if y.min()<.356 and z.max()>38.27:
                        boxes=right.apply(points-[0.,.072,38.536])
                        dx=np.abs(np.abs(boxes[:,0])-.68)
                        box=(np.minimum(dx,np.abs(boxes[:,0]))<.322)&(np.abs(boxes[:,1])<.229)&(boxes[:,2]>-.044)&(boxes[:,2]<.084)
                        if np.any(box): touches.append((t,part,points[box][0].round(4)))
                    # Entire bore, including both curved skin surfaces.
                    r2=x*x+y*y
                    radius=1.742-.278*(z-37.075)
                    cross=(y>0.)&(r2>(radius-.114)**2)&(r2<(radius+.021)**2)
                    if not cross.any():continue
                    counts[k,i-1]+=1
                    dz=z[cross]-38.095
                    w=.391-dz*.038/.604
                    # Rounded corners in the provisional G29 opening.
                    dx=np.abs(x[cross])-w+.113
                    dy=np.abs(dz)-.302+.113
                    gap=.113-(np.hypot(np.maximum(0,dx),np.maximum(0,dy))+
                              np.minimum(np.maximum(dx,dy),0))
                    if gap.min()<min_gap[k,i-1]:
                        min_gap[k,i-1]=gap.min()
                        where[k,i-1]=(t,part,np.round(points[cross][gap.argmin()],4))
    print('Hatch samples',counts.tolist())
    print('Minimum edge margins, mm',np.round(min_gap*1000,2).tolist())
    assert counts.min()>50
    for key,case in where.items():
        if min_gap[key]<.004:print(key,case)
    print('Rack penetrations',len(touches),touches[:2])
    assert min_gap.min()>=.004 and not touches
    assert s['phase']=='recovered'


if __name__=='__main__':
    from itertools import permutations
    for order in permutations((1,2,3)):
        print("Transfer order",order)
        run.transfer_order(order)
        sweep()
