"""Check actual geometry, the 38-station plan and the held-out G49 landmarks."""
import sys
import json
import math
import hashlib
from pathlib import Path
from statistics import median
from profile import read,bounds,vertices


def project(point):
    # Camera solved from outer projectors, end wall and four central bank tops.
    x,y,z=point
    yaw,pitch,roll=.03389,.29286,.02353
    x,y,z=x+.08982,22.59059+y,8.55705-z
    a,b=x*math.cos(yaw)-y*math.sin(yaw),x*math.sin(yaw)+y*math.cos(yaw)
    b,c=b*math.cos(pitch)+z*math.sin(pitch),-b*math.sin(pitch)+z*math.cos(pitch)
    f=283.01506*(1-.00530*(a*a+c*c)/b**2)/b
    return (315.5+f*(a*math.cos(roll)-c*math.sin(roll)),210+f*(a*math.sin(roll)+c*math.cos(roll)))


def matches(stations,panels,deck):
    # Interior screen seams, side aisles and desk edges omitted from calibration.
    for i,left,right in [(1,(247,169),(286,196)),(2,(288,169),(326,197)),(3,(329,170),(366,198))]:
        x,y,z=panels[i]
        yield (x-1.524,y,z+1.143),left
        yield (x+1.524,y,z-1.143),right
    for r,l,rhs,front in [(0,(227,243),(386,245),(307,257)),(1,(209,268),(403,270),(307,289)),
                           (2,(183,306),(426,308),(307,332)),(3,(140,370),(470,371),(307,412))]:
        ds=sorted(d for d in stations if abs(d[1]-stations[[0,8,18,28][r]][1])<.01)
        n=(len(ds)-4)//2
        a,y,_=ds[n-1]
        b=ds[-n][0]
        yield (a+.985,y,1.284),l
        yield (b-.985,y,1.284),rhs
        yield (0,y+deck[1][0],deck[2][1]),front


def verify(folder):
    info=json.loads((folder/'hall.json').read_text())
    assert info['schema']==1 and info['unit']=='m'
    defs={p['id']:p for p in info['parts']}
    assert len(defs)==9
    slots=defs['MCC.Hall']['sockets']
    stations=[slots['Station%02d'%i] for i in range(1,39)]
    monitors=[slots['Wall%d'%i] for i in range(5)]
    tiers=sorted(set(p[1] for p in stations),reverse=True)
    assert [sum(p[1]==y for p in stations) for y in tiers]==[8,10,10,10]
    assert len(set(map(tuple,stations)))==38
    spots=defs['MCC.Console']['sockets']
    assert all(k in spots for k in ('Left','Right','TV','ChairL','ChairR'))
    for part in ('MCC.OP0','MCC.OP1','MCC.OP2'):assert 'Neck' in defs[part]['sockets']
    for name in ('hall-low.glb','hall.glb'):
        path=folder/name
        assert hashlib.sha256(path.read_bytes()).hexdigest()==info['files'][name]
        data=read(path)
        def extent(key,layer):return bounds(data['MCC.'+key,layer])
        def near(a,b,epsilon=.0002):assert abs(a-b)<epsilon,(a,b)
        deck=extent('Console','deck')
        near(deck[2][1],.74)
        near(extent('Console','deskTop')[2][1],.74)
        near(deck[0][1]-deck[0][0],1.97)
        seat=extent('Seat','base')
        near(seat[2][0],0)
        for c in ('ChairL','ChairR'):
            x,y,z=spots[c]
            assert abs(x)+max(map(abs,seat[0]))<.985 and y+seat[1][1]<deck[1][0]+.18
            assert all(abs(x+q)<.985 for q in extent('Seat','back')[0])
        for j,q in enumerate(monitors):
            bb=extent('Hall','panel'+str(j))
            near(math.hypot(bb[0][1]-bb[0][0],bb[2][1]-bb[2][0]),3.81)
            near(bb[1][0],q[1],.012)
        for i,(x,y,z) in enumerate(stations):
            # Minimum aisle clearance to the adjacent bank in front.
            if i>=8:assert tiers[tiers.index(y)-1]-y+spots['ChairL'][1]+seat[1][0]>.8
            for q in stations[:i]:
                if y==q[1]:assert abs(q[0]-x)>=1.9699
        errors=[math.dist(project(x),p) for x,p in matches(stations,monitors,deck)]
        print(name,len(errors),'independent G49 points, median and max px',round(median(errors),3),round(max(errors),3))
        assert median(errors)<=.01*535 and max(errors)<=.02*535,errors
        tris=sum(1 for _ in vertices(path,True))
        print('38 workstations, 76 positions, five 150-inch displays,',tris,'source triangles')
        assert tris<(45000 if 'low' in name else 140000),tris


if __name__=='__main__':verify(Path(sys.argv[1]))
