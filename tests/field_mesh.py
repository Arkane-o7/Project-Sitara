"""Standable areas in the live pilot against actual triangle soups in both exports."""
import json
from pathlib import Path
from collections import defaultdict
import sys
import numpy as np
from profile import vertices
from first_mobile import YAW,GRID,G19,AT,R,grid
from abort import probes


def plant(path,detail,objects):
    groups=defaultdict(list)
    for asset in ('pad','vehicle'):
        for name,layer,tri in vertices(path/(asset+detail+'.glb'),triangles=True):
            groups[name,layer].append(tri)
    points={}
    for (name,layer),triangles in groups.items():
        q=np.asarray(triangles)
        first=name.startswith('FLP.')
        if first:
            if name=='FLP.MST':
                mast=objects[name]
                q=q+np.subtract(mast['sockets']['Park'],mast['pivot_enu'])
            if np.linalg.norm(q[0,0,:2]-objects['FLP.Trench']['pivot_enu'][:2])>150 and name!='FLP.Rail':
                extent=np.max(np.linalg.norm(q[:,:,0:2]-q[0,0,:2],axis=2))
                if np.linalg.norm(q[0,0,:2]-objects['FLP.Trench']['pivot_enu'][:2])>extent+55:
                    continue
            shape=q.shape
            q=np.asarray([grid(p) for p in q.reshape(-1,3)]).reshape(shape)
            xy=(q[:,:,:2]-AT-(G19+AT)*q[:,:,2:]/R)/GRID['scale']
            u,v=xy[:,:,0],xy[:,:,1]
            q[:,:,0]=np.cos(YAW)*u+np.sin(YAW)*v
            q[:,:,1]=np.cos(YAW)*v-np.sin(YAW)*u
        points[first,name,layer]=q
    return points


def inside(pts,triangle):
    a,b,c=triangle[:,:2]
    u,v=b-a,c-a
    det=u[0]*v[1]-u[1]*v[0]
    if abs(det)<1e-12:return np.zeros(len(pts),bool)
    x,y=(pts-a).T
    i=(x*v[1]-y*v[0])/det
    j=(u[0]*y-u[1]*x)/det
    return (i>=-1e-7)&(j>=-1e-7)&(i+j<=1.0000001)


def envelope(points,snapshot):
    first=snapshot['at']>3
    conflicts=[]
    samples=gap=0
    surfaces={(True,'FLP.Spur','apron'),(False,'SERVICE','apron'),(False,'MOUNT','platform')}
    floors=[]
    boxes=[]
    for k,q in points.items():
        if k[0]!=first:continue
        lo,hi=q.min(axis=1),q.max(axis=1)
        if k in surfaces:
            floors.extend(q[(lo[:,2]>-.025)&(hi[:,2]<.035)])
        keep=(hi[:,2]>.06)&(lo[:,2]<1.91)
        if keep.any():boxes.append((k,lo[keep],hi[keep]))
    for x,y,X,Y in snapshot['areas']:
        # Expand every navigable centre by a 32 cm body half-width.
        # The broad phase is conservative. Reject overlapping triangle
        # boxes even when the triangle itself might clear.
        for k,lo,hi in boxes:
            touch=(hi[:,0]>x-.32)&(lo[:,0]<X+.32)&(hi[:,1]>y-.32)&(lo[:,1]<Y+.32)
            if touch.any():
                conflicts.append((k,lo[touch].min(axis=0).round(2).tolist(),hi[touch].max(axis=0).round(2).tolist(),x,y))
        xx,yy=np.meshgrid(np.linspace(x,X,int(np.ceil((X-x)/.1))+1),
                          np.linspace(y,Y,int(np.ceil((Y-y)/.1))+1))
        pts=np.c_[xx.ravel(),yy.ravel()]
        support=np.zeros(len(pts),bool)
        for tri in floors:
            if tri[:,0].max()<x or tri[:,0].min()>X or tri[:,1].max()<y or tri[:,1].min()>Y:continue
            support|=inside(pts,tri)
        # This 164 mm joint separates the fixed approach and the moving
        # vehicle platform. At least one boot can straddle it.
        joint=(not first)&(abs(pts[:,0])<=.65)&(pts[:,1]>=-9.915)&(pts[:,1]<=-9.749)
        missing=pts[~(support|joint)]
        assert not len(missing),(len(missing),missing[:4])
        samples+=len(pts)
        gap+=int((~support&joint).sum())
    print('First' if first else 'Second',samples,'support points,',gap,'at SLP joint,',len(conflicts),'potential body contacts',flush=True)
    assert not conflicts,conflicts[:5]


def marks(points,stops,objects):
    for i,label in enumerate(('spray0','spray1')):
        expected=objects['SERVICE']['sockets'][label]
        assert np.linalg.norm(np.subtract(stops[i]['target'],expected))<.001
    assert np.linalg.norm(np.subtract(stops[2]['target'],objects['HS.2']['pivot_enu']))<.001
    def pts(name,surface):
        return points[True,name,surface].reshape(-1,3)
    post=pts('FLP.Trench','posts')
    low=post[(post[:,0]<7)&(post[:,1]<-12)&(post[:,1]>-16)&(post[:,2]<1.09)]
    assert np.linalg.norm((low.max(0)+low.min(0))*.5-stops[3]['target'])<.02
    lip=pts('FLP.Trench','concrete')
    close=lip[np.abs(lip[:,1]+26.76)<.005]
    assert abs(close[:,0].mean()-9.8)<.01 and abs(close[:,2].max())<.025
    rail=pts('FLP.Spur','head')
    target=stops[5]['target']
    top=rail[(rail[:,1]<0)&(rail[:,2]>.15)]
    assert top[:,0].min()<target[0]<top[:,0].max()
    assert abs((top[:,1].min()+top[:,1].max())*.5-target[1])<.002
    assert abs(top[:,2].max()-target[2])<.002


if __name__=='__main__':
    root=Path(sys.argv[1])
    data=json.loads((root/'assembly.json').read_bytes())
    objects={part['id']:part for part in data['parts']}
    views=[p['state']['field'] for p in probes(Path(sys.argv[2]),[('cmd 0 1 1 5 50 1',0),('cmd 0 2 3 5 50 4',0)])]
    for detail in ('-low',''):
        print(detail or 'high',flush=True)
        mesh=plant(root,detail,objects)
        for field in views:envelope(mesh,field)
        marks(mesh,views[0]['stops'],objects)
        print('Six target positions match exported parts')
