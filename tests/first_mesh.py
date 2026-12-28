"""Measure the registered First Pad GLBs in their installed world frame."""
from collections import defaultdict
from math import cos, sin, radians, dist
from pathlib import Path
import json
import sys
from profile import vertices

ROOT=Path(__file__).resolve().parents[1]
GRID=json.loads((ROOT/'assets/earth/shar.json').read_bytes())
YAW=radians(json.loads((ROOT/'missions/gaganyaan/environment.json').read_bytes())['fields']['rail_yaw']['value'])
G19=(501.983802216,1447.29808457)
THETA=YAW+radians(GRID['gridNorthDeg'])
R=6378136.6


def grid(point):
    x,y,z=point
    c,s=cos(THETA)*GRID['scale'],sin(THETA)*GRID['scale']
    return x*c-y*s-G19[0],x*s+y*c-G19[1],z+7+(x*x+y*y)/(2*R)


def check(path):
    model=defaultdict(list)
    for part,layer,p in vertices(path):
        if part.startswith('FLP.'):
            model[part,layer].append(grid(p))
    assert ('FLP.PIF','wall') in model,'missing First Pad integration hall'
    hall=(-793.983626,-416.204680)
    angle=radians(-7.5)
    c,s=cos(angle)/GRID['scale'],sin(angle)/GRID['scale']
    def extent(key):
        assert key in model,key
        points=[]
        # Resolve horizontal dimensions in the building tangent frame.
        # Keep height relative to the curved grade beneath each point.
        for x,y,z in model[key]:
            u=x-hall[0]-z*(G19[0]+hall[0])/R
            v=y-hall[1]-z*(G19[1]+hall[1])/R
            points.append((c*u+s*v,c*v-s*u,z))
        return [(min(v),max(v)) for v in zip(*points)]
    def near(pair,expected):
        assert max(abs(a-b) for a,b in zip(pair,expected))<.003,(pair,expected)
    dims=extent(('FLP.PIF','wall'))
    print(path.name,'main PIF body',[[round(a,3),round(b,3)] for a,b in dims])
    for span,answer in zip(dims,[(-17.5,17.5),(-12.,18.),(0.,66.5)]):
        near(span,answer)
    levels=[0.,8.,15.5,25.1,33.,41.2,49.,55.6]
    for index in range(8):
        centre=6. if index==7 else 7.5 if not index else 3.5
        width=10. if index==7 else 2*centre
        edges=(0.,10.) if index==7 else levels[index:index+2]
        for side,sign in (('L',-1),('R',1)):
            x,y,z=extent((f'FLP.D{index+1}{side}','leaf'))
            assert (x[1]<-17.5 if index==7 else x[0]>17.5),x
            if index==7:centre=0. # Rear pair parked closed.
            near(y,sorted((sign*centre,sign*(centre+width))))
            near(z,edges)
    print('PIF 16 leaves, all centre clearances and heights')
    track=model['FLP.Rail','paving']
    assert track
    for position in ((-776.6,-418.5),(-159.46,-499.74),(139.,-238.),
                     (77.24,-68.3),(-3.1,27.45)):
        error=min(dist(position,(e,n)) for e,n,_ in track)
        assert error<14.,(position,error)
    assert min(p[2] for p in track)>.005
    print('Transfer pavement',len(track),'vertices')
    return model


if __name__=='__main__':
    base=Path(sys.argv[1])
    a,b=[check(base/('pad'+suffix+'.glb')) for suffix in ('','-low')]
    assert {n for n,_ in a}=={n for n,_ in b}
