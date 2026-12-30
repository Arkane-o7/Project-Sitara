"""Check real player views against the cabin and seated crew in both GLB tiers.

After web/test/boarding-path.mjs run
python3 tests/boarding_path.py build/native/pilot build/assets PATH_TO_FRAMES
"""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation
from cabin_actors import read_rig
from crew_fit import assets, pilot, out, rotate
from profile import vertices


def scene(low):
    # Compare each real panel, seat, tube and lining. Include the two
    # covers at their full-open offsets. Discard distant triangles only.
    path=out/('vehicle-low.glb' if low else 'vehicle.glb')
    tris=[]
    for part,layer,tri in vertices(path,True):
        if part not in ('CM','ES'):
            continue
        if layer=='hatch':
            dx,dy=(.86,.186) if part=='CM' else (1.12,.115)
            tri=[(x+dx,y+dy,z) for x,y,z in tri]
        tris.append(tri)
    tris=np.array(tris)
    return tris[(tris[:,:,1].max(axis=1)>.25)&(tris[:,:,2].min(axis=1)<38.55)&
                (tris[:,:,2].max(axis=1)>37.75)]


def dot(a,b):
    return np.einsum('ij,ij->i',a,b)


def nearest(tris,eye):
    # Each triangle contributes an orthogonal projection if it lies
    # inside, otherwise its closest point is on one of the edges.
    a,b,c=(tris-eye).transpose((1,0,2))
    n=np.cross(b-a,c-a)
    den=dot(n,n)
    inside=den>1.e-24
    best=np.inf
    for u,v in [(a,b),(b,c),(c,a)]:
        d=v-u
        inside&=dot(np.cross(u,v),n)>=0
        s=np.clip(-dot(u,d)/np.maximum(dot(d,d),1.e-24),0,1)
        p=u+d*s[:,None]
        best=min(best,dot(p,p).min())
    if inside.any():
        best=min(best,(dot(n,a)[inside]**2/den[inside]).min())
    return np.sqrt(best)


def visible(tris,eye,point):
    # Segment/triangle intersections, including the headrest between the
    # seated eye and the opening. Coordinates are in the capsule datum.
    a,b,c=tris.transpose(1,0,2)
    ab,ac=b-a,c-a
    ray=point-eye
    p=np.cross(ray,ac)
    d=dot(ab,p)
    inv=np.divide(1,d,out=np.zeros_like(d),where=np.abs(d)>1.e-12)
    h=eye-a
    u=dot(p,h)*inv
    q=np.cross(h,ab)
    v=np.einsum('ij,j->i',q,ray)*inv
    t=dot(ac,q)*inv
    return not np.any((t>0)&(t<1)&(u>=0)&(v>=0)&(u+v<=1))


def check(folder):
    rig=read_rig(pilot)
    basis=Rotation.from_euler('x',np.pi/2)
    failures=[]
    for tag,mesh in zip(('gpu','gl'),assets):
        tris=scene(tag=='gl')
        hulls={k:ConvexHull(points).equations for k,points in mesh.items()}
        for motion in ('','-reduced'):
            path=folder/(tag+motion+'.json')
            rows=json.loads(path.read_text())
            assert len(rows)==43
            cabins=[]
            people=[]
            rear=[]
            for row in rows:
                eye=np.array(row['eye'])
                name=row['label']
                optics=row['optics']
                assert optics['shift']==[0,0]
                width,height=row['resolution']
                tangent=np.tan(np.deg2rad(optics['vertical'])/2)
                # Sphere enclosing the 18 mm near plane and all four corners.
                sphere=optics['near']*np.sqrt(1+tangent**2*(1+(width/height)**2))
                assert sphere<.04
                actors={a['id']:a for a in row['rescue'] if a['id'] in rig}
                assert len(actors)==30
                for key,actor in actors.items():
                    local=basis.apply(Rotation.from_quat(actor['rotation']).inv().apply(eye-actor['position']))
                    # A separating supporting plane gives a conservative
                    # lower bound for the clearance from each posed part.
                    h=hulls[key]
                    gap=(np.einsum('ij,j->i',h[:,:3],local)+h[:,3]).max()
                    assert np.isfinite(gap)
                    people.append((float(gap),name,key))
                    if key=='REC.ThighL2':
                        point=rotate(rig[key]['q']).apply(local)+rig[key]['r']
                        cabins.append((float(nearest(tris,point)),name))
                        if name.startswith('hatch'):
                            rear.append(point[0])
                            transform=rotate(rig[key]['q'])*basis*Rotation.from_quat(actor['rotation']).inv()
                            forward=transform.apply(optics['forward'])
                            up=transform.apply(optics['upward'])
                            right=np.cross(forward,up)
                            # Sight the central area of the inner opening
                            # from each eye. Keep its upper and lower edges
                            # visible when the player looks behind with T.
                            for x in (-.18,0,.18):
                                for dz in (-.16,0,.16):
                                    target=np.array([x,1.49,38.095+dz])
                                    ray=target-point
                                    half_height=tangent*np.dot(forward,ray)
                                    assert abs(np.dot(up,ray))<half_height
                                    assert abs(np.dot(right,ray))<half_height*width/height
                                    if not visible(tris,point,target):
                                        failures.append((path.stem,name,'blocked',x,dz))
            approach=min(item for item in people if item[1].startswith('enter'))
            print(path.stem,'crew',min(people),'approach',approach,'cabin',min(cabins),
                  'rear x (m)',np.round(rear,3),flush=True)
            # A 60 mm margin leaves room around the entire near plane.
            if min(people)[0]<.060 or min(cabins)[0]<.060:
                failures.append((path.stem,min(people),min(cabins)))
            if len(rear)!=3 or min(np.diff(rear))<.4:
                failures.append((path.stem,'shared rear eye',rear))
    assert not failures,failures


if __name__=='__main__':
    check(Path(sys.argv[3]))
