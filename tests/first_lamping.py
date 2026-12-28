"""Measure the three light towers on the actual Low and High GLBs."""
from pathlib import Path
from collections import defaultdict
import json
import sys
import numpy as np
from first_mobile import AT,G19,GRID,YAW,R,grid
from profile import vertices


def local(points):
    pts=np.array(list(map(grid,points)))
    x,y=((pts[:,:2]-AT-(G19+AT)*pts[:,2:]/R)/GRID['scale']).T
    return np.array([x*np.cos(YAW)+y*np.sin(YAW),y*np.cos(YAW)-x*np.sin(YAW),pts[:,2]]).T


def measure(folder,tier,views):
    source=defaultdict(list)
    for owner,layer,p in vertices(folder/('pad'+tier+'.glb')):
        if owner=='FLP.Light':
            source[layer].append(p)
    assert 'piles' in source and 'arrays' in source,'Missing work-light standards'
    data=json.loads((folder/'assembly.json').read_bytes())
    tower=next(p for p in data['parts'] if p['id']=='FLP.Light')
    lenses=local(source['arrays'])
    bases=local(source['piles'])
    aim=local([tower['sockets']['Aim']])[0]
    assert np.linalg.norm(aim-[9.8,0.,23.])<.002
    for i,(a,b) in enumerate(((27.5,94.),(49.,-65.5),(-91.5,-23.))):
        xy=[9.8+a,b]
        group=lenses[np.linalg.norm(lenses[:,:2]-xy,axis=1)<6.]
        feet=bases[np.linalg.norm(bases[:,:2]-xy,axis=1)<7.]
        assert np.linalg.norm(feet[:,:2].mean(axis=0)-xy)<.002
        assert abs(feet[:,2].max()-.31)<.002
        lamp=local([tower['sockets']['Bank'+str(i+1)]])[0]
        assert 1.5<np.linalg.norm(lamp[:2]-xy)<3.0 and abs(lamp[2]-27.15)<.002
        assert np.dot(lamp[:2]-xy,aim[:2]-xy)>120.
        assert abs(group[:,2].min()-20.38)<.02 and abs(group[:,2].max()-34.12)<.02
        if i<2:
            marks=([41,165],[45,218]) if i==0 else ([677,167],[673,210])
            projected=[]
            for z in (33.68,20.82):
                plane=group[np.abs(group[:,2]-z)<.51]
                p=plane.mean(axis=0)
                q=views['N25']
                u,v,w=np.array(q['axes'])@(p-q['eye'])
                projected.append(np.array([361.5,203.5])+407*q['focal']/1080*np.array([u,v])/w)
            d=np.linalg.norm(np.array(projected)-marks,axis=1)
            print(tier or 'High',i+1,'N25 bank edge error px',d.round(2))
            assert d.max()<8.
        if i==1:
            top=local(source['decks'])
            top=top[(np.linalg.norm(top[:,:2]-xy,axis=1)<5.)&(top[:,2]>35.)]
            q=views['N19']
            u,v,w=np.array(q['axes'])@(top.mean(axis=0)-q['eye'])
            hit=np.array([354.,232.])+464*q['focal']/1080*np.array([u,v])/w
            error=np.linalg.norm(hit-[560.,231.])
            print('C61/19 independent top',hit.round(2),'error px',round(error,2))
            assert error<12.
    print('Three distinct banks, targets, heights and feet checked')


if __name__=='__main__':
    for suffix in ('','-low'):
        measure(Path(sys.argv[1]),suffix,json.loads(Path(sys.argv[2]).read_bytes()))
