"""Cut the First Pad trench without changing the surveyed SDEM height grid.

SCUT v1 is a small substitution list in the original NE–SW triangle order,
followed by triangle soup in the same five floats as the SDEM. Clip only once,
at authoring time. Web and Mac consume exactly the same edges, heights and UVs.
"""
import json
import math
from pathlib import Path
import struct
import sys
import first_path as site


def split(poly,axis,sign,limit):
    """Separate remaining candidates from finished land in one half-plane."""
    inside=[]
    outside=[]
    a=poly[-1]
    d=sign*a[axis]-limit
    for b in poly:
        f=sign*b[axis]-limit
        if (d<0<f) or (f<0<d):
            edge=tuple(u+(v-u)*(d/(d-f)) for u,v in zip(a,b))
            inside.append(edge)
            outside.append(edge)
        if f<=0:
            inside.append(b)
        if f>=0:
            outside.append(b)
        a,d=b,f
    return inside,outside


def clip(points):
    land=[]
    poly=points
    for plane in ((0,1,3.90),(0,-1,3.90),(1,1,27.),(1,-1,27.)):
        poly,rest=split(poly,*plane)
        if len(poly)<3:
            return None
        for i in range(1,len(rest)-1):
            land.extend([rest[0],rest[i],rest[i+1]])
    return land


def encode(data,meta):
    magic,v,w,h=struct.unpack_from('<4sIII',data)
    if magic!=b'SDEM' or v!=1 or len(data)!=16+20*w*h:
        raise ValueError('Missing terrain below the First Pad')
    e,n,angle=site.at(site.PAD)
    t=-math.radians(meta['gridNorthDeg'])
    grid=complex(math.cos(t),math.sin(t))/meta['scale']
    origin=grid*complex(site.FLP_E+e,site.FLP_N+n)
    along=complex(math.cos(angle+t),math.sin(angle+t))
    def point(i):
        row=struct.unpack_from('<5f',data,16+20*i)
        p=(complex(*row[:2])-origin)/along
        return (p.real,p.imag,*row)

    dropped=[]
    replacement=[]
    for i in range(h-1):
        # Cull distant cells by their northwest corner. The base grid varies
        # with both coastline and quality. Never rely on fixed node indices.
        for j in range(w-1):
            k=i*w+j
            x,y=struct.unpack_from('<2f',data,16+20*k)
            if abs(x-origin.real)>160. or abs(y-origin.imag)>160.:
                continue
            a,b,c,d=[point(q) for q in (k,k+w,k+1,k+w+1)]
            for m,tri in enumerate(((a,b,c),(c,b,d))):
                patch=clip(tri)
                if patch is not None:
                    dropped.append((i*(w-1)+j)*2+m)
                    replacement.extend(patch)
    count,total=len(dropped),len(replacement)
    if not (0<count<=128 and 0<total<=3072 and total%3==0):
        raise ValueError('Unexpected First Pad terrain patch')
    result=bytearray(struct.pack('<4s5I',b'SCUT',1,w,h,count,total))
    result.extend(struct.pack(f'<{count}I',*dropped))
    for p in replacement:
        result.extend(struct.pack('<5f',*p[2:]))
    return result


def build(folder):
    meta=json.loads((folder/'site.json').read_bytes())
    for tier in ('','-low'):
        grid=(folder/f'shar{tier}.bin').read_bytes()
        (folder/f'cut{tier}.bin').write_bytes(encode(grid,meta))


if __name__=='__main__':
    build(Path(sys.argv[1]))
