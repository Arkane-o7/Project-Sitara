"""Blender Python check of both exported arrays against live flight transforms."""
from collections import defaultdict
import json
import math
from pathlib import Path
import sys
import numpy as np
from mathutils import Quaternion
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parent))
from portable import run
from profile import vertices

NAMES=['wing'+side+str(i) for side in 'LR' for i in range(6)]
IDENTITY=[{'rotation':[1,0,0,0],'offset':[0,0,0]}]*12
FIELDS=json.loads((Path(__file__).resolve().parents[1]/'missions/gaganyaan/habitat.json').read_text())['fields']
ROOT,Z,PITCH,STEP,LENGTH,HEIGHT=FIELDS['array_rig']['value']


def motion(pilot):
    commands=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0']
    start=17569
    duration=round(FIELDS['panel_time']['value']*20)
    targets=list(range(start,start+duration+1))+[21000,24000,48000,178000]
    rows=run(pilot,commands+[f'advance {t} 0' for t in targets])[3:]
    for t,row in zip(targets,rows):
        s=row['state']
        h=s['habitat']
        assert int(s['tick'])==t and s['phase'] in ('transfer','orbit')
        assert len(h['wings'])==(0 if t==start else 12)
        assert abs(h['deployed']-min(1,(t-start)/duration))<1.e-10
    assert rows[-1]['state']['phase']=='orbit'
    return [r['state']['habitat'] for r in rows]


def load(path):
    data=defaultdict(list)
    for part,layer,tri in vertices(path,triangles=True):
        if part=='SM':
            data[layer].append(tri)
        elif part=='ES' and min(v[2] for v in tri)<36.8:
            data['shroud'].append(tri)
        elif part=='CM' and min(v[2] for v in tri)<37.2:
            data['shield'].append(tri)
    assert sorted(key for key in data if key.startswith('wing'))==NAMES
    return {key:np.asarray(tris)-[0,0,34] for key,tris in data.items()}


def tree(triangles):
    count=len(triangles)
    return BVHTree.FromPolygons(triangles.reshape(-1,3).tolist(),
        np.arange(3*count).reshape(count,3).tolist(),all_triangles=True)


def transform(placement):
    q=placement['rotation']
    assert abs(math.hypot(*q)-1)<1.e-8
    return np.asarray(Quaternion(q).to_matrix()).T,np.array(placement['offset'])


def at_knuckle(key,triangles):
    # Only ears, their mounting tabs and pins share a bearing. Test in each
    # leaf's original coordinates to keep this exclusion local as it rotates.
    i=int(key[-1])
    x=ROOT+(max(0,i-1)+.5)*STEP
    if not i:x=ROOT
    a=np.abs(triangles)
    return np.all((abs(a[:,:,0]-x)<.066)&(abs(a[:,:,1]-PITCH/2)<.082)&
                  (abs(abs(triangles[:,:,2]-Z)-.51)<.083),axis=1)


def sweep(path,samples):
    data=load(path)
    wings=[data.pop(k) for k in NAMES]
    # The assembly drawing has a common pin and bearing. Limit any contact
    # to their envelope, never ignore an entire neighbouring part.
    joints=[at_knuckle(n,w) for n,w in zip(NAMES,wings)]
    shroud=tree(data.pop('shroud'))
    fixed={k:tree(ts) for k,ts in data.items()}
    for key,body in fixed.items():
        if key!='shield':assert not shroud.overlap(body),('stowed shroud',key)
    stowed=np.concatenate(wings).reshape(-1,3)
    r=max(np.linalg.norm(stowed[:,:2],axis=1))
    assert r<2.16 and r>2.09
    collisions={}
    low,high=1e6,-1e6
    span=0
    for index,h in enumerate(samples):
        live=[]
        for i,(part,pose) in enumerate(zip(wings,h['wings'] or IDENTITY)):
            key=NAMES[i]
            rotation,offset=transform(pose)
            tri=part@rotation+offset
            body=tree(tri)
            center=np.asarray([(1 if i>=6 else -1)*ROOT,0,Z])
            if i%6==0:assert math.dist(center@rotation+offset,center)<2.e-6
            else:
                if h['deployed']==1:
                    normal=np.array([(-1 if i>=6 else 1)*(-1)**(i%6-1),0,0])@rotation
                    assert math.dist(normal,[0,math.cos(h['hinge']),math.sin(h['hinge'])])<1.e-6
            span=max(span,abs(tri[:,:,0]).max()*2)
            low=min(low,tri[:,:,2].min())
            high=max(high,tri[:,:,2].max())
            if not index:assert not shroud.overlap(body),('stowed shroud',key)
            for k,b in fixed.items():
                pairs=body.overlap(b)
                if k=='drive' and i%6==0 and pairs:
                    # Only the short shaft and arm roots meet the actuator.
                    for j,_ in pairs:
                        assert np.linalg.norm(tri[j]-center,axis=1).min()<.081,(key,tri[j])
                elif pairs:collisions.setdefault((key,k),index)
            for j,other in enumerate(live):
                for a,b in body.overlap(other):
                    if i==j+1 and i!=6 and (joints[i][a] or joints[j][b]):continue
                    collisions.setdefault((key,NAMES[j]),index)
                    break
            live.append(body)
        if len(samples)>1 and index%210==0:print(path.name,'sample',index,'collisions',collisions,flush=True)
    print(path.name,len(samples),'poses, stowed r %.6f m, span %.4f m, axial range %.6f..%.6f m above datum'%(r,span,low,high))
    assert not collisions,collisions
    if len(samples)>1:assert 21.8<span<22


if __name__=='__main__':
    folder,pilot=sys.argv[sys.argv.index('--')+1:]
    samples=motion(Path(pilot)) if pilot!='stow' else [dict(wings=[],deployed=0)]
    for name in ('vehicle.glb','vehicle-low.glb'):sweep(Path(folder)/name,samples)
