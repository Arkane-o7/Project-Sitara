"""Check the actual triangulated terrain and stand files under the complete route."""
from pathlib import Path
import json
import math
import struct
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import yard_path as yard
from stands import surface


def clipped_vertex(poly,axis,sign,limit):
    out=[]
    for a,b in zip(poly,poly[1:]+poly[:1]):
        u=limit-sign*a[axis]
        v=limit-sign*b[axis]
        if u>=0:out.append(a)
        if (u>=0)!=(v>=0):
            out.append(tuple(x+(y-x)*u/(u-v) for x,y in zip(a,b)))
    return out


def cutaway(file):
    # Both game clients seat a detailed fixed pit into the uncut regional
    # grid. Test every corner of each clipped triangle, including the long
    # diagonal of Low's central square. Entire liner lower face is at -13.89.
    data=file.read_bytes()
    _,_,w,h=struct.unpack_from('<4sIII',data)
    nodes=list(struct.iter_unpack('<5f',data[16:]))
    q=[(*yard.local(e,n),-28. if max(abs(e),abs(n))<12.5 else z)
       for e,n,z,_,_ in nodes]
    cells=set()
    for i,point in enumerate(q):
        if point[2]==-28. and max(map(abs,point[:2]))<20:
            cells.update((i,i-1,i-w,i-w-1))
    top=-100
    area=0
    for i in cells:
        for indices in ((i,i+w,i+1),(i+1,i+w,i+w+1)):
            poly=[q[k] for k in indices]
            assert all(abs(x)<46.9 and abs(y)<37.99 for x,y,z in poly)
            for axis,edge in enumerate((10.14,3.14)):
                for sign in (-1,1):
                    poly=clipped_vertex(poly,axis,sign,edge)
            if poly:
                top=max(top,max(p[2] for p in poly))
                area+=.5*abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(poly,poly[1:]+poly[:1])))
    print(file.name,'under liner',len(cells),'cells',round(area,3),'square m, top',round(top,3),'m')
    assert abs(area-4*10.14*3.14)<.0001
    assert top< -13.89


def check(folder, low, metadata=None):
    cutaway(folder/f'shar{low}.bin')
    meta=json.loads((metadata or folder/'site.json').read_bytes())
    a=math.radians(meta['gridNorthDeg'])
    c,s=math.cos(a)*meta['scale'],math.sin(a)*meta['scale']
    u0,v0=meta['pixel']
    z=surface(folder/f'shar{low}.bin')
    def sample(x,y):
        east,north=yard.absolute(x,y)
        return z(((east*c-north*s)*.1+u0+1024)/2048.,
                 (v0-(east*s+north*c)*.1)/2048.)
    rail=[]
    locations=[]
    tracks=yard.ALIGNMENT.lines(.8)
    for path in tracks:
        for x,y,h,angle in path:
            for offset in [-11,-7.375,-6.625,0,6.625,7.375,11]:
                u,v=x-math.sin(angle)*offset,y+math.cos(angle)*offset
                locations.append((u,v,*yard.absolute(u,v)))
                rail.append(h-sample(u,v))
    print(low or 'High',len(rail),'track / terrain checks, rail-top clearance extrema',
          round(min(rail),4),round(max(rail),4),'m')
    print('Worst gap at X,Y,E,N',tuple(round(a,2) for a in locations[rail.index(max(rail))]))
    assert min(rail)>.075 and max(rail)<.26
    x,y,h,a=yard.ALIGNMENT.origin()
    for u in range(-35,36,2):
        for v in range(-26,27,2):
            side=v+yard.OFFSET
            ground=sample(x+u*math.cos(a)-side*math.sin(a),y+u*math.sin(a)+side*math.cos(a))
            assert .1<h-ground<.25
    plants=(folder/f'stands{low}.bin').read_bytes()
    centre=yard.Reservation()
    for px,py,_,w,*_ in struct.iter_unpack('<6f4B',plants[16:]):
        assert centre.nearest(*yard.local(px,py))[0]>11.+.5*w,(px,py,w)


if __name__=='__main__':
    for suffix in ('','-low'):
        check(Path(sys.argv[1] if len(sys.argv)>1 else 'build/web-data'),suffix,
              Path(sys.argv[2]) if len(sys.argv)>2 else None)
