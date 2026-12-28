"""Measure the open duct, table, tower and retracted view from exported GLBs."""
import json
from pathlib import Path
import sys
import numpy as np
from first_mobile import source,AT,G19,GRID,YAW,R,grid
from profile import vertices


def require_extents(points,lo,hi,tolerance=.006):
    assert len(points),'missing part'
    for p,q in ((points.min(axis=0),lo),(points.max(axis=0),hi)):
        assert np.linalg.norm(p-q)<tolerance,(p,q)


def passage(path):
    """Conservative bounds over the complete positive-X enclosure sweep."""
    groups={'FLP.MST':[],'FLP.Fixed':[],'FLP.Mobile':[],'FLP.Rail':[],
            'FLP.Spur':[],'FLP.Trench':[]}
    for name,surface,points in vertices(path,triangles=True):
        if name in groups and not (name=='FLP.Trench' and surface in ('floor','deflector')):
            groups[name].append([grid(pt) for pt in points])
    for key,tri in groups.items():
        q=np.array(tri)
        u,v=np.moveaxis((q[:,:,:2]-AT-(G19+AT)*q[:,:,2:]/R)/GRID['scale'],-1,0)
        q[:,:,0]=np.cos(YAW)*u+np.sin(YAW)*v
        q[:,:,1]=np.cos(YAW)*v-np.sin(YAW)*u
        groups[key]=q
    rig=groups.pop('FLP.MST')
    lo,hi=rig.min(axis=1),rig.max(axis=1)
    for name in ('FLP.Fixed','FLP.Mobile'):
        body=groups[name]
        # Every triangle is bounded in each 10 cm interval it touches.
        # Disjoint boxes prove clearance over translation to and past park.
        # Pad by 2 cm for rounding, open edges and local vertical changes.
        fixed_min=body[:,:,2].min(axis=1)
        fixed_max=body[:,:,2].max(axis=1)
        for h in np.arange(0,52.1,.1):
            contact=body[(fixed_min<=h+.12)&(fixed_max>=h-.02)]
            if not contact.size:
                continue
            x,y=contact[:,:,:2].max(axis=(0,1))+.02
            back=contact[:,:,1].min()-.02
            collision=((lo[:,0]<x)&(lo[:,1]<y)&(hi[:,1]>back)&
                       (lo[:,2]<h+.12)&(hi[:,2]>h-.02))
            assert not collision.any(),(name,h,rig[collision][0])
    # Project from the grate down through the table and pavement. No
    # slab, closed material cap or rail should cover the six jet passages.
    for name,body in groups.items():
        near=body[(body[:,:,0].min(axis=1)<13.4)&(body[:,:,0].max(axis=1)>6.2)&
                  (body[:,:,1].min(axis=1)<3.6)&(body[:,:,1].max(axis=1)>-3.6)]
        if not len(near):
            continue
        alpha=np.arange(7)*np.pi/3.
        radius=np.array([2.61]*6+[0.])
        x=9.8+np.cos(alpha)*radius
        y=np.sin(alpha)*radius
        for beta in np.arange(12)*np.pi/6.:
            a=x+np.cos(beta)*.41
            b=y+np.sin(beta)*.41
            u,v=near[:,:,0,None],near[:,:,1,None]
            s=(np.roll(u,-1,axis=1)-u)*(b-v)-(np.roll(v,-1,axis=1)-v)*(a-u)
            bad=np.all(s>1.e-6,axis=1)|np.all(s< -1.e-6,axis=1)
            assert not bad.any(),(name,near[np.nonzero(bad)[0][0]])
    print('Clear swept frame in 10 cm bands. 84 vertical table rays clear to the deflector.')


def check(path,records):
    manifest=json.loads((path.parent/'assembly.json').read_text())
    tower=next(p for p in manifest['parts'] if p['id']=='FLP.MST')
    x,y,z=grid(tower['sockets']['Park'])
    location=AT+166.3*GRID['scale']*np.array([np.cos(YAW),np.sin(YAW)])
    assert np.linalg.norm(location-[x,y])<.002 and abs(z)<.001
    geometry=source(path)
    park=geometry['FLP.MST','wheel'][:,0]+166.3
    track=geometry['FLP.Spur','head'][:,0]
    assert park.min()>track.min() and park.max()<track.max()
    passage(path)
    for name in ('Mobile','Fixed','Trench'):
        assert any(k[0]=='FLP.'+name for k in geometry),name
    table=geometry['FLP.Mobile','table']
    require_extents(table,[4.65,-5.025,2.35],[14.95,5.025,5.90])
    collar=geometry['FLP.Mobile','collar']
    r=np.hypot(collar[:,0]-9.8,collar[:,1])
    assert 1.16<r.min()<1.35 and 1.43<r.max()<1.73
    assert .4<np.ptp(collar[:,2])<1.5
    for s in (-1,1):
        feet=geometry['FLP.Mobile','foot']
        end=feet[feet[:,1]*s>0]
        assert abs(end[:,2].min()-.016)<.002
        assert abs(np.ptp(end[:,0])-10.40)<.03
        assert np.min(abs(end[:,0]-9.8))>3.91
    tower=geometry['FLP.Fixed','legs']
    require_extents(tower,[15.05,-1.725,.015],[17.95,1.725,51.0])
    handrail=geometry['FLP.Fixed','crown']
    assert abs(handrail[:,2].max()-52.)<.007
    rock=geometry['FLP.Trench','floor']
    assert rock[:,2].max() < -4
    assert np.ptp(rock[:,1])>=53.99
    walls=geometry['FLP.Trench','concrete']
    assert abs(walls[:,2].max()-.02)<.004
    for part in ('FLP.Fixed','FLP.Mobile'):
        group=np.vstack([v for k,v in geometry.items() if k[0]==part])
        upper=group[group[:,2]>=18.5]
        if len(upper):
            assert abs(upper[:,1]).max()<3.17,'moving enclosure clearance'
        assert group[:,0].max()<19.45 and abs(group[:,1]).max()<6.15
    apron=geometry['FLP.Spur','apron']
    assert not np.any((abs(apron[:,0]-9.8)<3.89)&(abs(apron[:,1])<26.99))
    # Orient U24 with six picks and rail lines in tools/first_support.py.
    # Hold the visible side corners, sill, feet and UT legs for this test.
    corners=[
        (table,[4.65,5.025,2.35],[293.5,664]),
        (table,[4.65,-5.025,2.35],[419,659]),
        (table,[14.95,5.025,5.90],[266.5,599]),
        (feet,[5.13,4.755,.016],[296,693]),
        (feet,[5.13,-4.755,.016],[414,687]),
        (feet,[14.47,4.755,.016],[271,669]),
        (tower,[15.05,1.725,51.],[301,65.5]),
        (tower,[17.95,1.725,51.],[294.5,77])]
    frame=records['U24']
    errors=[]
    for vertices,expected,observation in corners:
        if vertices is feet:
            loc=vertices[np.all(abs(vertices-expected)<[.63,.61,.01],axis=1)].mean(axis=0)
        else:
            loc=vertices[np.linalg.norm(vertices-expected,axis=1).argmin()]
        assert np.linalg.norm(loc-expected)<.004,(loc,expected)
        a,b,c=np.array(frame['axes'])@(loc-frame['eye'])
        projected=[244.5,367.]+frame['focal']*734/1080*np.array([a,b])/c
        errors.append(np.linalg.norm(projected-observation))
    print(path.name,'independent U24 projections, median/peak px',np.round([np.median(errors),max(errors)],2))
    assert np.median(errors)<6.38 and max(errors)<12.76,errors
    print('Table on four feet, 52 m crown, retraction envelope, duct and collar measured')


if __name__=='__main__':
    records=json.loads(Path(sys.argv[2]).read_text())
    for tier in ('','-low'):
        check(Path(sys.argv[1])/('pad'+tier+'.glb'),records)
