"""Measure the moving crew's gloves against all three physical grips.

python3 tests/rail_grip.py build/native/pilot build/assets
Run the full Blender intersection sweep separately.
"""
import numpy as np
from crew_fit import pilot, out, pivots, rotate
from mission import connection
from mobility import ORBIT, move, tick
from profile import read


def samples():
    for n in range(1,4):
        with connection(pilot) as send:
            for line in ORBIT+[move(0,5,n,13),move(0,6,0),move(0,7,1)]:
                send(line)
            def read_at(t):
                m=send(tick(t))['state']['mobility']
                assert m['activity']=='grip' and m['overhead']
                return m
            yield read_at(120)
            to=4 if n<3 else 3
            send(move(120,8,to))
            send(tick(166))
            send(move(166,9,5))
            yield read_at(180)
            send(move(180,10,to))
            yield read_at(455)


def glove_set(suffix):
    parts=read(out/f'recovery{suffix}.glb')
    return {key:np.unique(v,axis=0) for (key,layer),v in parts.items()
            if key.startswith('REC.Fore') and layer=='glove'}


def distances(m,gloves):
    for p in m['poses']:
        if p['id'] not in gloves: continue
        local=gloves[p['id']]
        # Include the actual fingers and palm, exclude the sleeve and ring.
        vertices=local[np.abs(local[:,0])<.112]
        elbow=pivots[p['id']]
        points=rotate(p['q']).apply(vertices-elbow)+p['r']
        x,y,z=points.T
        r=np.hypot(y-.301,z-38.687)
        dx=np.maximum(0,np.min(abs(x[:,None]-[-.68,0.,.68]),axis=1)-.264)
        yield np.min(np.hypot(dx,np.maximum(0.,r-.016)))


def check():
    poses=list(samples())
    for suffix in ('','-low'):
        gloves=glove_set(suffix)
        assert len(gloves)==6
        gaps=[]
        for m in poses:
            values=list(distances(m,gloves))
            assert len(values)==2
            gaps.append(min(values))
            print(suffix or 'high',m['seat'],round(m['hip'][0],4),
                  'glove gaps mm',*[round(v*1000,2) for v in values])
        assert max(gaps)<.006,('No hand at rail',suffix,max(gaps))


if __name__=='__main__':
    check()
