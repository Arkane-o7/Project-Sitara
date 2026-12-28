"""FLP service enclosure in its authored frame, measured from GLB vertices."""
from pathlib import Path
from collections import defaultdict
import sys
import json
import numpy as np

from first_mesh import G19,GRID,R,grid
from profile import vertices

AT=np.array([3.18660035,19.94424880])
YAW=np.deg2rad(130.)
W=12.65
G=3.35
FLOOR=18.65
PITCH=6.45


def source(path):
    p=defaultdict(list)
    for part,layer,point in vertices(path):
        if part in ('FLP.MST','FLP.Spur','FLP.Fixed','FLP.Mobile','FLP.Trench'):
            p[part,layer].append(grid(point))
    assert ('FLP.MST','shutter') in p,'Missing mobile service tower'
    for key,pts in p.items():
        q=np.array(pts)
        x,y=((q[:,:2]-AT-(G19+AT)*q[:,2:]/R)/GRID['scale']).T
        q[:,0]=np.cos(YAW)*x+np.sin(YAW)*y
        q[:,1]=np.cos(YAW)*y-np.sin(YAW)*x
        p[key]=q
    return p


def image(name,points,records):
    view=records[name]
    vectors=np.einsum('ij,kj->ik',points-view['eye'],view['axes'])
    assert np.min(vectors[:,2])>0
    shape=np.array((558,837) if name=='M1' else (688,1032))
    return shape*.5+shape[1]/1080*view['focal']*vectors[:,:2]/vectors[:,2:]


def check(path,records):
    model=source(path)
    def pick(name,expected,epsilon=.003):
        pts=model['FLP.MST',name]
        d=np.linalg.norm(pts-expected,axis=1)
        assert d.min()<epsilon,(name,expected,d.min())
        return pts[d.argmin()]
    roof=model['FLP.MST','roof']
    height=max(v[:,2].max() for (name,_),v in model.items() if name=='FLP.MST')
    assert abs(height-76.25)<.025,height
    assert abs(roof[:,2].max()-76.25)<.01
    leaves=model['FLP.MST','shutter']
    assert abs(np.ptp(leaves[:,1])-25.3)<.005
    assert abs(np.min(abs(leaves[:,1]))-3.35)<.005
    # Six levels in the photo. Check all four jambs at each seam.
    targets=np.array([pick('shutter',(0.,side,FLOOR+i*PITCH))
                      for side in (W,-W,G,-G) for i in range(7)])
    # F11/14. Only the outer top/bottom corners and ridge were used
    # to orient the camera. Withhold the seams and inner edges.
    expected=np.array([(203,688),(205,611),(206,536),(208,463),(210,393),
                       (501,688),(500,611),(499,536),(496,463),(493,394),
                       (312,766),(312,536),(313,394),(313,325),
                       (393,766),(392,536),(390,394),(388,325)])
    held=image('M14',targets,records)[[1,2,3,4,5,8,9,10,11,12,14,17,19,20,21,24,26,27]]
    d=np.linalg.norm(held-expected,axis=1)
    print(path.name,'held F11/14 median and peak px',np.round([np.median(d),d.max()],2))
    assert np.median(d)<=8.5 and d.max()<=17.,d
    gear=model['FLP.MST','wheel']
    rail=model['FLP.Spur','head']
    assert abs(rail[:,2].max()-.16)<.002
    locations=[]
    for sign in (-1,1):
        wheels=gear[gear[:,1]*sign>0]
        xs=np.unique(wheels[:,0].round(3))
        cuts=np.flatnonzero(np.diff(xs)>.30)
        members=np.split(xs,cuts+1)
        assert len(members)==16,len(members)
        for group in members:
            block=wheels[(wheels[:,0]>group.min()-.002)&(wheels[:,0]<group.max()+.002)]
            u,v,bottom=block.min(axis=0)
            x,y,top=block.max(axis=0)
            centre=.5*(v+y)
            assert abs(centre-sign*9.55)<.003 and abs(top-bottom-.96)<.003
            bed=rail[abs(rail[:,1]-centre)<.14]
            assert bed.size and u>bed[:,0].min() and x<bed[:,0].max()
            assert abs(centre-.5*(bed[:,1].min()+bed[:,1].max()))<.002
            assert abs(bottom-bed[:,2].max())<.002
            locations.append((.5*(u+x),centre,bottom))
    print('Checked',len(locations),'wheels, 19.1 m nominal track, roof',round(height,3))
    return model


if __name__=='__main__':
    poses=json.loads(Path(sys.argv[2]).read_text())
    for suffix in ('','-low'):
        check(Path(sys.argv[1])/('pad'+suffix+'.glb'),poses)
