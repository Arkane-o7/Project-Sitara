"""Sweep the three actual GLB work leaves against the exported stack.

At each angle, project each triangle to a rectangle. Its distance to a
cylinder axis is a lower bound for all points on that face. Expand the
cylinder to contain every vertex in the swept band and subtract a bound
for the continuous rotation between samples. Units are metres.
"""
from collections import defaultdict
from math import cos, sin, pi
from pathlib import Path
import json
import sys

import numpy as np
from profile import vertices
from yard_scene import ALIGNMENT, BASE


def radii(path):
    limits = {'HS.1': (-3.92, 0.), 'HS.2': (3.92, 0.), 'LC': (0., 0.)}
    for key, _, tri in vertices(path, True):
        if key not in limits:
            continue
        # HS is seated. Include every face crossing the entire possible
        # band, even when one of its vertices is outside it. LC is moving.
        if key!='LC' and (max(p[2] for p in tri)<16.7 or min(p[2] for p in tri)>24.):
            continue
        u,r=limits[key]
        limits[key]=(u,max(r,max(((x-u)**2+y*y)**.5 for x,y,_ in tri)))
    assert all(1.6<r<2.5 for _,r in limits.values()),limits
    print(path.name,'enclosing radii', {key:round(r,4) for key,(_,r) in limits.items()})
    return limits


def sweep(folder, tier):
    limits=radii(folder/('vehicle'+tier+'.glb'))
    path=folder/('pad'+tier+'.glb')
    pose=json.loads((folder/'assembly.json').read_bytes())
    pivots={p['id']:p['pivot_enu'] for p in pose['parts'] if p['id'].startswith('AP2.')}
    assert set(pivots)=={'AP2.A','AP2.B','AP2.E'}
    x0,y0,z0,az=ALIGNMENT.at(0.)
    z0-=BASE
    c,s=cos(az),sin(az)
    axes=np.array([[c,-s,0.],[s,c,0.],[0.,0.,1.]])
    origin=np.array([x0,y0,z0])
    leaves=defaultdict(list)
    for key,_,tri in vertices(path,True):
        if key in pivots:leaves[key].append(tri)
    assert leaves.keys()==pivots.keys()
    for key,faces in sorted(leaves.items()):
        u,v,h=(pivots[key]-origin)@axes
        x,y,z=np.moveaxis((np.array(faces)-pivots[key])@axes,2,0)
        fold=key=='AP2.E'
        radius=(np.hypot(y,z) if fold else np.hypot(x,y)).max()
        # In either direction, no point can rotate more than half a step
        # away from its nearest sample. Include 0.3 mm for export rounding.
        allowance=2*radius*sin(pi/7200)+.0003
        least={name:(100.,0) for name in limits}
        for step in range(901):
            a=step*pi/1800
            c,s=cos(a),sin(a)
            if fold:
                X,Y,Z=u+x,v+c*y+s*z,h-s*y+c*z
            else:
                sign=1 if u>0 else -1
                X,Y,Z=u+c*x+sign*s*y,v-sign*s*x+c*y,h+z
            assert Z.min()>16.7+allowance and Z.max()<24.-allowance
            # Entire faces are on one side of the centre plane.
            assert Y.max()<0. if fold else Y.min()>0.
            lateral=np.abs(Y).min(1)
            lo,hi=X.min(1),X.max(1)
            for name,(centre,r) in limits.items():
                axial=np.maximum(0.,np.maximum(lo-centre,centre-hi))
                gap=np.hypot(axial,lateral).min()-r-allowance
                if gap<least[name][0]:least[name]=(float(gap),step/10)
        print(path.name,key,len(faces),'facets, 901 angles, continuous lower bounds in m and angle in degrees',
              {k:(round(gap,4),angle) for k,(gap,angle) in least.items()})
        assert all(gap>.01 for gap,_ in least.values()),(path,key,least)


if __name__=='__main__':
    for tier in ('','-low'):
        sweep(Path(sys.argv[1]),tier)
