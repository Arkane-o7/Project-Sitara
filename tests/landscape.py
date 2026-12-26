"""Check both terrain meshes and land/sea alignment, independently of the game."""
from pathlib import Path
import math
import struct
import sys
import json


def check(folder,level):
    raw=(folder/f"shar{level}.bin").read_bytes()
    tag,version,nx,ny=struct.unpack_from('<4sIII',raw,0)
    assert tag==b"SDEM" and version==1 and len(raw)==16+nx*ny*20
    meta=json.loads((folder/'site.json').read_text())
    samples=list(struct.iter_unpack('<5f',raw[16:]))
    rows=[samples[k:k+nx] for k in range(0,len(samples),nx)]
    assert len(rows)==ny
    # Flattening is local to the pedestal, not the island. Height includes
    # spherical drop and is relative to the deck, not relative to the ground.
    assert all(-.0001<=u<=1.0001 and -.0001<=v<=1.0001 for _,_,_,u,v in samples)
    assert all(r[i][3]<r[i+1][3] for r in rows for i in range(nx-1))
    assert all(a[0][4]<b[0][4] for a,b in zip(rows,rows[1:]))
    assert all(abs(z+8.76)<.01 for x,y,z,_,_ in samples if abs(x)<48 and abs(y)<48)
    def nearest(e,n):
        return min(samples,key=lambda p:math.hypot(p[0]-e,p[1]-n))
    x,y,z,u,v=nearest(0,0)
    assert math.hypot(x,y)<.01 and abs(u*2048-1682.83875)<.001 and abs(v*2048-1145.84562)<.001
    # FLP pixel from independent PROJ check of G19.
    flp=nearest(497.5,1449.4)
    assert abs(flp[3]*2048-1733.037)<.001 and abs(flp[4]*2048-1001.116)<.001,flp
    assert math.hypot(flp[0]-497.5,flp[1]-1449.4)<.2
    highs=[]
    for x,y,z,u,v in samples:
        h=z+14+(x*x+y*y)/(2*6378136.6)
        if x<-200:highs.append(h)
        assert -1<=h<30
    assert min(highs)<=.15 and max(highs)>=9
    for j,beach in enumerate(meta['edge']):
        n=meta['firstNorth']+j*meta['spacing']
        r=min(rows,key=lambda r:abs((1145.845618-2048*r[0][4])*10-n))
        assert abs((1145.845618-2048*r[0][4])*10-n)<.01
        east=(r[-1][3]*2048-1682.83875)*10
        assert abs(east-beach)<.01 and r[-1][2]<-14
    print(level,nx,ny,2*(nx-1)*(ny-1),'triangles · west relief',round(min(highs),2),round(max(highs),2),
          'm · FLP nearest',tuple(round(x,2) for x in flp[:3]),'· 81 shore samples')

if __name__=='__main__':
    for level in ('','-low'):
        check(Path(sys.argv[1]),level)
