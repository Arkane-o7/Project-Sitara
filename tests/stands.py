"""Audit stand coverage, landmarks, registration and level changes independently.

Run after tools/stands.py --compare. NumPy is needed only for this offline review.
"""
from pathlib import Path
import struct
import sys
import zlib
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/'research/local/forest'
SITE=ROOT/'research/local/site'


def raster(date,band):
    tiles=[]
    for block in (78,89):
        if band=='TCI':
            data=zlib.decompress((SITE/f'{date}-{block}.raw').read_bytes())
            raw=np.frombuffer(data,'u1').reshape(1024,1024,3)[:,:,0]
        else:
            data=zlib.decompress((CACHE/f'{date}-{band}.{block}.raw').read_bytes())
            size=512 if band=='SCL' else 1024
            raw=np.frombuffer(data,'u1' if size==512 else '<u2').reshape(size,size)
        tiles.append(raw.cumsum(axis=1,dtype=raw.dtype))
    return np.vstack(tiles).astype(float)


def observe(date):
    r,n,s,t=[raster(date,b) for b in ('B04','B08','SCL','TCI')]
    mask=(t>10)&(t<247)
    # A second BOA subtraction would shift the non-saturated red channel by ~102 levels.
    err=np.median(np.abs((r[mask]*255/2500)-t[mask]))
    assert err<2,(date,err)
    ndvi=(n-r)/np.maximum(1,n+r)
    assert s[562,325]==5 and s[573,329]!=4
    print(date,'red median error %.3f levels, inland pixel %.3f, class %d'%
          (err,ndvi[1125,651],s[562,325]))
    return ndvi,s


def check_bases(folder,low,x,y,z,north):
    data=(folder/('shar-low.bin' if low else 'shar.bin')).read_bytes()
    tag,v,nx,ny=struct.unpack_from('<4sIII',data)
    assert tag==b'SDEM' and v==1
    mesh=np.frombuffer(data,'<f4',offset=16).reshape(ny,nx,5).astype('d')
    # Locate actual triangles in ENU, independently of the UV interpolation.
    i=mesh[:,0,4].searchsorted((11458.45618-north)/20480)-1
    assert i.min()>=0 and i.max()<ny-1
    gap=[]
    for row in np.unique(i):
        subset=i==row
        points=np.array([x[subset],y[subset],z[subset]]).T
        strip=mesh[row:row+2,:,:3]
        faces=np.vstack((np.stack((strip[0,:-1],strip[1,:-1],strip[0,1:]),axis=1),
                         np.stack((strip[0,1:],strip[1,:-1],strip[1,1:]),axis=1)))
        a,b,c=faces.transpose(1,0,2)
        def edge(p,q):
            return (q[:,0]-p[:,0])*(points[:,1,None]-p[:,1])-(q[:,1]-p[:,1])*(points[:,0,None]-p[:,0])
        inside=(edge(a,b)>=-.01)&(edge(b,c)>=-.01)&(edge(c,a)>=-.01)
        assert inside.any(axis=1).all(),row
        k=inside.argmax(axis=1)
        normals=np.cross(b[k]-a[k],c[k]-a[k])
        gap.extend(((points-a[k])*normals).sum(axis=1)/normals[:,2])
    error=np.max(np.abs(np.array(gap)+.16))
    assert error<.012,error
    print('Root against SDEM face, maximum embed error %.3f mm'%(error*1000))


def check_atlas(folder):
    from PIL import Image
    with Image.open(folder/'T_Grove.png') as img:
        assert img.size==(1024,512)
        tex=np.asarray(img)
    for shape in range(4):
        a=tex[:,shape*256:(shape+1)*256]
        for tile in (a[:256],a[256:]):
            mask=tile[:,:,0]>86
            assert .17<mask.mean()<.78,(shape,mask.mean())
            assert not mask[:,:3].any() and not mask[:,-3:].any()
            assert np.any(tile[:,:,2]>180)
        assert (a[254,:,0]>86).any()
        assert not (a[256:259,:,0]>86).any()


def stands(folder,low,obs,held):
    data=(folder/('stands-low.bin' if low else 'stands.bin')).read_bytes()
    tag,v,count,stride=struct.unpack_from('<4sIII',data)
    assert tag==b'SFOR' and v==1 and stride==28 and len(data)==16+count*stride
    assert (1000 if low else 3000)<count<(7200 if low else 24000),count
    records=np.array(list(struct.iter_unpack('<6f4B',data[16:])))
    assert np.isfinite(records).all()
    x,y,z,w,h,yaw,r,g,b,kind=records.T
    assert np.all((w>1)&(w<30)&(h>1)&(h<32)&(z>=-16)&(z<15)&(yaw>=0)&(yaw<6.284))
    assert set(kind)=={0,1,2,3} and np.all(g>r) and np.all(g>b)
    # Independent inverse of the UTM convergence and the G19 position.
    ang=np.deg2rad(.182540878)
    e=.999685649*(x*np.cos(ang)+y*np.sin(ang))
    n=.999685649*(-x*np.sin(ang)+y*np.cos(ang))
    check_bases(folder,low,x,y,z,n)
    j=np.floor(658.838751+e*.1).astype(int)
    i=np.floor(1145.845618-n*.1).astype(int)
    assert len(set(zip(j,i)))==count
    assert np.all(obs[1][i//2,j//2]==4)
    assert np.min(obs[0][i,j])>.48
    cls=held[1][i//2,j//2]
    clear=(cls==4)|(cls==5)|(cls==6)
    ndvi=held[0][i,j]
    assert clear.sum()>.75*count
    agreement=(ndvi[clear]>.50).mean()
    assert agreement>.83,agreement
    # Independent bounds around the SLP reversing stop. The former crop
    # ended at row 1269 and left both tier meshes blank around this rail.
    # A08, A09 have 50 and 48 high-vigour class-4 pixels in 150 m here.
    # Cover the grove without carpeting the sandy majority of this area.
    turn=np.hypot(x+350,y+1410)<150
    total=np.count_nonzero(turn)
    print('Reversing stop, 150 m',total,'stands')
    assert (10 if low else 20)<=total<=80,total
    assert np.count_nonzero(turn&(cls==4))>=.5*total
    # Keep both launch footprints, the principal vehicle corridor and open beach clear.
    along=(x+y)*np.sqrt(.5)
    across=(y-x)*np.sqrt(.5)
    assert np.all((np.abs(along)>82+w*.5)|(np.abs(across)>83+w*.5))
    assert np.all(np.hypot(x-497.53,y-1449.35)>64+w*.5)
    assert np.all((along>0)|(along<-1070)|(np.abs(across)>9+w*.5))
    # The installed educational telescope sits at (-1630, -715, -4)
    # in rail coordinates. Check both tier footprints from exported ENU.
    optical_distance=np.hypot(1630,715)
    down=optical_distance+(1630*along+715*across)/optical_distance
    off=np.abs(715*along-1630*across)/optical_distance
    assert not np.any((down>0)&(down<optical_distance)&(off<w*.55+down*6/optical_distance)&
                      (z+h>-4+4*down/optical_distance)), 'Stand crossing the range telescope axis'
    # The inland landing pixel and the immediate capsule envelope must stay clear by evidence.
    assert not np.any((j==651)&(i==1125))
    gap=np.hypot(x+68.4,y-200.2)-w/2
    assert gap.min()>3, gap.min()
    for a,d in ((0,0),(497.53,1449.35),(-702,-705)):
        assert np.count_nonzero(np.hypot(x-a,y-d)<380)>30
    print('Low' if low else 'High',count,'stands, inland edge %.2f m, held NDVI > 0.50 %.2f%%, SCL 4 %.2f%%, SCL 6 %d, omitted %d'%
          (gap.min(),100*agreement,100*np.mean(cls[clear]==4),sum(cls==6),count-clear.sum()))
    return {(x,y):(z,w,h,k) for x,y,z,w,h,_,_,_,_,k in records}


if __name__=='__main__':
    folder=Path(sys.argv[1] if len(sys.argv)>1 else 'build/web-data')
    check_atlas(folder)
    a,b=observe('20260519'),observe('20251215')
    high,low=[stands(folder,tier,a,b) for tier in (False,True)]
    assert low.keys()<high.keys()
    assert all(high[key][2:]==v[2:] for key,v in low.items())
    print('All Low centres, heights and variants also present in High')
