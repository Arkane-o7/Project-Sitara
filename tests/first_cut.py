"""Independent area, grade and winding check on the delivered SDEM repair."""
from pathlib import Path
import struct
import sys
import numpy as np

# Published G19 proxy, F11 face + 9.8 m. Derive with different operations
# than the cutter, which starts from physical ENU instead of UV coordinates.
ORIGIN=np.array([16828.3875092016+501.983802216-3.112718,
                 11458.4561827222-1447.29808457-27.451484])
c,s=np.cos(np.radians(130)),np.sin(np.radians(130))


def footprint(vertices):
    xy=vertices[:,3:5]*20480-ORIGIN
    return np.einsum('ij,jk->ik',xy,np.array([[c,-s],[-s,-c]]))/.99968564863224


def area(pts):
    a,b=pts[1]-pts[0],pts[2]-pts[0]
    return (a[0]*b[1]-a[1]*b[0])/2


def check(folder,tier):
    data=(folder/f'shar{tier}.bin').read_bytes()
    _,_,w,h=struct.unpack_from('<4sIII',data)
    pts=np.frombuffer(data,dtype='<f4',offset=16).reshape(w*h,5).astype('d')
    clip=(folder/f'cut{tier}.bin').read_bytes()
    sig,version,x,y,count,n=struct.unpack_from('<4s5I',clip)
    assert sig==b'SCUT' and version==1 and (x,y)==(w,h)
    assert 0<count<=128 and n>=3 and n%3==0 and len(clip)==24+4*count+20*n
    removed=np.frombuffer(clip,'<u4',count=count,offset=24)
    assert np.all(removed[1:]>removed[:-1])
    additions=np.frombuffer(clip,'<f4',offset=24+4*count).reshape(n,5).astype('d')
    verts=footprint(pts)
    repair=footprint(additions).reshape(-1,3,2)
    start=np.arange(w*h).reshape(h,w)[:-1,:-1].ravel()
    faces=np.stack([start,start+w,start+1,start+1,start+w,start+w+1],axis=1).reshape(-1,3)
    tri=verts[faces]
    change=sum(map(area,tri[removed]))-sum(map(area,repair))
    assert min(map(area,repair))>.00005,'inverted or collapsed repair'
    assert abs(change-7.8*54.)<.20,change
    # Grade must be spherical, UV registration continuous at the cut.
    e,n,z,u,v=additions.T
    assert np.max(abs(z+7+(e*e+n*n)/(2*6378136.6)))<.002
    assert np.allclose(np.linalg.norm(footprint(additions),axis=1),
                       np.hypot(e-494.3254893,n-1476.7956875),atol=.003)
    # Thousands of actual rays, independent of area/triangle count.
    use=np.all((tri.min(axis=1)<[5.,28.]) & (tri.max(axis=1)>[-5.,-28.]),axis=1)
    use[removed]=False
    triangles=np.concatenate([tri[use],repair])
    x,y=np.meshgrid(np.arange(-4.95,5,.1),np.arange(-27.95,28,.1))
    outside=(abs(x)>3.9)|(abs(y)>27)
    occupied=np.zeros_like(outside)
    for a,b,c0 in triangles:
        def left(p,q):
            return (q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0])>=-1.e-5
        occupied |= left(a,b)&left(b,c0)&left(c0,a)
    assert np.array_equal(occupied,outside),np.count_nonzero(occupied^outside)
    print(tier or 'High',count,'removed,',len(repair),'added,',round(change,3),
          'square metres open,',x.size,'grade rays')


if __name__=='__main__':
    for suffix in ('','-low'):
        check(Path(sys.argv[1]),suffix)
