"""Compare exported First Pad surfaces, tree envelopes and physical grade.

Independent sampling in the Sentinel grid. This does not certify a real
pedestal elevation or determine the width of the actual track.
"""
from collections import defaultdict
import json
import math
from pathlib import Path
import struct
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from stands import surface

# Read the grid-local G19 proxy from the separate pyproj survey.
FLP=(501.983802216,1447.29808457)
MASTS=[(-103.,31.),(43.,-70.),(55.,107.)]
LIGHTS=[(-92.798,-11.904),(15.567,107.09),(73.321,-27.857)]
R=6378136.6


def sections():
    # Includes the full curve, both tangents and a provisional parking spur.
    a,b=map(math.radians,(-7.5,130.))
    radius=264.
    length=(b-a)*radius
    for s in range(-675,1001):
        heading=max(a,min(b,a+s/radius))
        extra=s-min(length,max(0,s))
        c,t=math.cos(heading),math.sin(heading)
        e=-125+radius*t+c*extra
        n=-238-radius*c+t*extra
        yield s,e,n,heading


def positions():
    for station,e,n,h in sections():
        for d in (-10,-6,-3,0,3,6,10):
            yield f'station {station}',e-d*math.sin(h),n+d*math.cos(h)
    for name,e,n,w in [('MST',-3.,27.,50),('PIF',-794.,-416.,44),
                       ('parking',-132.,181.,26),
                       *((f'Mast {i}',*point,14) for i,point in enumerate(MASTS,1)),
                       *((f'Light {i}',*point,8) for i,point in enumerate(LIGHTS,1))]:
        for u in range(-w,w+1,2):
            for v in range(-w,w+1,2):
                yield name,e+u,n+v


def trees(folder,tier,c,t):
    # Build independent sample centres along each straight and the arc.
    # No tree crown should cover rails at either spacing.
    cells=defaultdict(list)
    for _,e,n,_ in sections():
        cells[math.floor(e/32),math.floor(n/32)].append((e,n))
    values=folder/f'stands{tier}.bin'
    grid=values.read_bytes()
    near=0
    errors=[]
    pads=[(-3.,27.,50.),(-794.,-416.,44.),(-132.,181.,26.),
          *((x,y,14.) for x,y in MASTS),*((x,y,8.) for x,y in LIGHTS)]
    for x,y,_,w,*rest in struct.iter_unpack('<6f4B',grid[16:]):
        e=(c*x+t*y)/(c*c+t*t)-FLP[0]
        n=(c*y-t*x)/(c*c+t*t)-FLP[1]
        if not -980<e<270 or not -700<n<390:
            continue
        near+=1
        i,j=math.floor(e/32),math.floor(n/32)
        allowed=10.+w*.5
        assert allowed<32
        conflict=any(math.hypot(e-u,n-v)<allowed for a in range(i-1,i+2)
                     for b in range(j-1,j+2) for u,v in cells.get((a,b),()))
        hit=any(max(abs(e-u),abs(n-v))<r+w*.5 for u,v,r in pads)
        if conflict or hit:
            errors.append((e,n,w))
    print(tier or 'High',near,'local stands, conflicts',len(errors),errors[:1])
    assert near>=60 and not errors


def rail_samples(path,height,u0,v0):
    """Check the authored pavement vertices too, including the long apron."""
    from first_mesh import grid,vertices
    clearance=defaultdict(list)
    for part,layer,point in vertices(path):
        base=part.startswith('FLP.Mast') and layer=='pad'
        if part!='FLP.Rail' and not base:
            continue
        e,n,_=grid(point)
        ground=height(((u0+1024)+(e+FLP[0])*.1)/2048,(v0-(n+FLP[1])*.1)/2048)
        if base:
            assert -.155<point[2]-ground<.024,(part,point[2]-ground)
            if point[2]-ground>.01:
                clearance['mast top'].append(point[2]-ground)
        else:
            clearance[layer].append(point[2]-ground)
    for layer,lo,hi in (('paving',.018,.105),('head',.095,.147),('apron',.026,.05),('mast top',.018,.018)):
        values=clearance[layer]
        assert values,layer
        print(path.name,layer,len(values),'above grade',round(min(values),5),round(max(values),5))
        assert min(values)>lo-.002 and max(values)<hi+.002,(layer,min(values),max(values))


def test(folder):
    data=json.loads((folder/'site.json').read_text())
    assert data['crs']==32644
    a=math.radians(-data['gridNorthDeg'])
    c,t=math.cos(a)/data['scale'],math.sin(a)/data['scale']
    u0,v0=data['pixel']
    points=list(positions())
    layers=[]
    for tier in ('','-low'):
        detail=tier or 'High'
        path=folder/f'shar{tier}.bin'
        count=struct.unpack_from('<4sIII',path.read_bytes())[2:]
        assert count[0]*count[1]<=(220*191 if tier else 353*336)
        height=surface(path)
        errors=[]
        for key,e,n in points:
            u,v=e+FLP[0],n+FLP[1]
            val=height(((u0+1024)+u*.1)/2048,(v0-v*.1)/2048)
            x,y=c*u-t*v,t*u+c*v
            grade=7.-14.-(x*x+y*y)/(2*R)
            errors.append(val-grade)
        layers.append(errors)
        if '--mesh' in sys.argv:
            rail_samples(folder/f'pad{tier}.glb',height,u0,v0)
        if '--trees' in sys.argv:
            trees(folder,tier,c,t)
        worst=max(range(len(points)),key=lambda i:abs(errors[i]))
        print(detail,len(points),'surface checks, error range m',
              round(min(errors),6),round(max(errors),6),'worst',points[worst])

    gap=max(abs(a-b) for a,b in zip(*layers))
    print('Maximum tier gap',round(gap,6),'m')
    assert all(abs(v)<.002 for layer in layers for v in layer) and gap<.002


if __name__=='__main__':
    args=[x for x in sys.argv[1:] if x not in ('--trees','--mesh')]
    test(Path(args[0] if args else 'build/web-data'))
