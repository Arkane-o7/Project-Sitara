"""Check survey camera transfer through both real GLBs, independent of Blender.

The four points are eye, view axis, vertical witness and sensor right edge.
Convert to the Site frame and check actual pixel rays against a fresh fit.
"""
import json
from pathlib import Path
import struct
import sys

import numpy as np
from first_mesh import G19,GRID,THETA,R

HALL=np.array([-793.983626,-416.204680])
SHOTS={'P9':'C56-P9','P10':'C56-P10','C60':'C60-6','M2':'M2','M1':'M1','M14':'M14',
       'U38':'U38','U23':'U23','U24':'U24','N25':'N25','N19':'N19'}


def anchors(path):
    raw=path.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    gltf=json.loads(raw[20:20+size])
    objects=gltf['nodes']
    def position(obj):
        assert not any(k in obj for k in ('matrix','rotation','scale'))
        x,y,z=obj.get('translation',(0,0,0))
        return np.array([x,-z,y])
    owner=next(n for n in objects if n['name']=='FLP.Rail')
    return {objects[i]['name'].split('.')[-1]:position(owner)+position(objects[i])
            for i in owner['children'] if 'mesh' not in objects[i]}


def spin(a):
    c,s=np.cos(a),np.sin(a)
    return np.array([[c,-s,0.],[s,c,0.],[0.,0.,1.]])


def origin(centre):
    p=spin(-THETA)@np.array([*(G19+centre),0.])/GRID['scale']
    p[2]=-7-np.dot(p,p)/(2*R)
    return p


def expected(view,station):
    eye=np.array(view['eye'])
    axes=np.array(view['axes'])
    if station in ('P10','C60'):
        loc=origin(eye[:2])+np.array([0.,0.,eye[2]])
        return loc,axes@spin(THETA)
    hall=station=='P9'
    base=origin(HALL if hall else np.array([3.18660035,19.94424880]))
    # Analytic Rodrigues rotation taking the SLP vertical to local vertical.
    n=np.array([*base[:2],R])
    n/=np.linalg.norm(n)
    x,y,z=np.cross([0.,0.,1.],n)
    K=np.array([[0.,-z,y],[z,0.,-x],[-y,x,0.]])
    transform=(np.eye(3)+K+K@K/(1+n[2]))@spin(np.radians(-7.5 if hall else 130.)-THETA)
    return base+transform@eye,axes@transform.T


def check(path,records):
    pts=anchors(path)
    for prefix,key in SHOTS.items():
        view=records[key]
        eye,axes=expected(view,prefix)
        W,H=view['size']
        f=view['focal']
        keys=[prefix+name for name in ('Eye','Look','Up','Edge')]
        assert all(k in pts for k in keys),('missing first pad camera',prefix)
        at,look,upper,right=(pts[k] for k in keys)
        assert np.linalg.norm(eye-at)<.001,(prefix,at-eye)
        look-=at
        look/=np.linalg.norm(look)
        side=np.cross(look,upper-at)
        side/=np.linalg.norm(side)
        frame=np.stack([side,np.cross(look,side),look])
        ray=frame@(right-at)
        assert ray[0]>0 and ray[2]>0 and abs(ray[1])<.001
        focal=.5*W*ray[2]/ray[0]
        errors=[]
        for u in (-.5*W,0.,.5*W):
            for v in (-.5*H,0.,.5*H):
                target=eye+(np.array([u/f,v/f,1.])@axes)*100.
                p=frame@(target-at)
                errors.append(np.linalg.norm(focal*p[:2]/p[2]-[u,v]))
        print(path.name,key,'eye discrepancy mm',round(1000*np.linalg.norm(eye-at),4),
              'max pixel error',round(max(errors),5))
        assert max(errors)<.02


if __name__=='__main__':
    records=json.loads(Path(sys.argv[2]).read_text())
    for tier in ('','-low'):
        check(Path(sys.argv[1])/('pad'+tier+'.glb'),records)
