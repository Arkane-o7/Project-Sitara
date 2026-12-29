"""Read the physical approach from the live pilot and both exported pads.

Find vertical support in actual triangles. Obstructions use conservative
triangle bounds in vehicle space over the body and mirror envelope.
"""
import sys
from pathlib import Path
from math import sin,cos
import numpy as np
from profile import vertices
from portable import run


def triangles(path):
    faces=[]
    ids=[]
    for part,layer,face in vertices(path,True):
        if max(p[2] for p in face)<-7.3 or min(p[2] for p in face)>2.6:continue
        if min(p[0] for p in face)>2 or max(p[0] for p in face)<-32:continue
        if min(p[1] for p in face)>9 or max(p[1] for p in face)<-112:continue
        faces.append(face)
        ids.append(part+'.'+layer)
    return np.array(faces),np.array(ids)


def tops(a,x,y):
    p,b,c=a.transpose(1,0,2)
    u,v=b-p,c-p
    det=u[:,0]*v[:,1]-u[:,1]*v[:,0]
    good=abs(det)>1.e-12
    dx,dy=x-p[:,0],y-p[:,1]
    r=(dx*v[:,1]-dy*v[:,0])/np.where(good,det,1)
    t=(u[:,0]*dy-u[:,1]*dx)/np.where(good,det,1)
    inside=good & (r>=-1e-7) & (t>=-1e-7) & (r+t<=1+1e-7)
    return np.where(inside,p[:,2]+r*u[:,2]+t*v[:,2],-np.inf)


def check(pilot,folder):
    cmds=['cmd 0 1 1 5 57 0','cmd 0 2 1 5 57 6','advance 2500 0','cmd 2500 3 1 5 57 5']
    states=[x['state']['prep'] for x in run(pilot,cmds+[f'advance {n} 0' for n in range(2501,2980,2)])[3:]]
    assert states[-1]['trip']['stage']=='parked'
    for tier in ('','-low'):
        faces,ids=triangles(folder/('pad'+tier+'.glb'))
        lo,hi=faces.min(axis=1),faces.max(axis=1)
        ground,contacts=[],set()
        for f in states:
            t=f['trip']
            x,y,z=t['rear']
            a=t['heading']
            close=(lo[:,0]<x+5)&(hi[:,0]>x-5)&(lo[:,1]<y+5)&(hi[:,1]>y-5)
            obst=close&(hi[:,2]>z+.10)&(lo[:,2]<z+2.7)
            east=faces[obst,:,0]-x
            north=faces[obst,:,1]-y
            u=cos(a)*east-sin(a)*north
            v=sin(a)*east+cos(a)*north
            hit=(u.min(axis=1)<1.13)&(u.max(axis=1)>-1.13)&(v.min(axis=1)<4.55)&(v.max(axis=1)>-1.18)
            contacts.update(ids[obst][hit])
            for p in f['rig']:
                if p['id'].startswith('REC.Wheel'):
                    e,n,h=p['r']
                    g=close&(hi[:,2]<z+.11)
                    surface=tops(faces[g],e,n).max(initial=-np.inf)
                    ground.append(1000*(h-.345-surface))
        print(tier or 'high',len(ground),'contact heights, gap mm',round(min(ground),2),round(max(ground),2),
              'possible obstructions',sorted(contacts),flush=True)
        assert not contacts and max(np.abs(ground))<3


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
