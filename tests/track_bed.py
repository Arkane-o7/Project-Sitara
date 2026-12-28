"""Check the actual triangulated terrain and stand files under the complete route."""
from pathlib import Path
import json
import math
import struct
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import yard_path as yard
from stands import surface


def check(folder, low, metadata=None):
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
    tracks=yard.ALIGNMENT.lines(.8)
    for path in tracks:
        for x,y,h,angle in path:
            for offset in [-11,-7.375,-6.625,0,6.625,7.375,11]:
                rail.append(h-sample(x-math.sin(angle)*offset,y+math.cos(angle)*offset))
    print(low or 'High',len(rail),'track / terrain checks, rail-top clearance extrema',
          round(min(rail),4),round(max(rail),4),'m')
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
