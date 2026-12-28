"""Running gear, seated anchors and clearance of the withdrawing transporter."""
import json
from math import dist, hypot, cos, sin, pi
from pathlib import Path
import sys
from profile import read, bounds, vertices

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from yard_path import ALIGNMENT, DOOR, DEPTH

BASE=-7.0
BEARING=3.165
PITCH=(-2.875,-.985,.985,2.875)


def close(a,b,why,tol=.0001):
    assert abs(a-b)<tol,(why,a,b)


def measure(path):
    g=read(path)
    parts={p['id']:p for p in json.loads((path.parent/'assembly.json').read_text())['parts']}
    # R04 S2S2 and V3. A withdrawn bogie must fit under the whole MLP.
    # The mechanism spans 14 m between pivots and reaches out below both.
    foot=[pt for (id,_),pts in g.items() if id=='MOUNT' for pt in pts
          if BASE-.001<=pt[2]<BASE+BEARING-.001]
    inner=min(abs(pt[1]) for pt in foot)
    print(path.name,'nearest structure in withdrawal zone at',round(inner,4),'m')
    for layer in ('platform','diverter','duct-wall','frame'):
        edges=[abs(y) for x,y,z in g.get(('MOUNT',layer),[]) if BASE-.001<=z<BASE+BEARING-.001]
        if edges:print(layer,'inner y',round(min(edges),4))
    assert inner>=8.05,('leg or service in withdrawal path',inner)
    for sign in (-1,1):
        for side in (-1,1):
            points=[pt for pt in foot if pt[0]*sign>0 and pt[1]*side>0 and abs(pt[2]-BASE)<.0001]
            assert points
            x,y,z=bounds(points)
            close(sum(x)/2,sign*9,'anchor x')
            close(sum(y)/2,side*9,'anchor y')
    assert 'SERVICE' in parts and 'CARRIER' in parts
    for i in range(4):
        x,y=(7 if i>=2 else -7),(7 if i%2 else -7)
        for prefix in ('TRUCK','JACK'):
            key=prefix+str(i)
            close(dist(parts[key]['pivot_enu'],(x,y,BASE)),0,key)
        close(bounds(g['JACK'+str(i),'bearing'])[2][1],BASE+BEARING,'ram top')
        # R04 D1. In G34 P10 the three pivot plates on each side are
        # near-square. Compare the actual front edges, not their envelopes.
        truck=f'TRUCK{i}'
        for side in (-1,1):
            for along,height,layer in [(-1.93,.97,'rocker'),(1.93,.97,'rocker'),(0.,1.48,'pivot')]:
                pts=[(a-x-along,c-BASE-height) for a,b,c in g[truck,layer]
                     if (b-y)*side>(.32 if along else .47)]
                for sx in (-1,1):
                    for sz in (-1,1):
                        err=min((hypot(a-.216*sx,b-.229*sz) for a,b in pts),default=10)
                        assert err<.044,(truck,side,along,'bearing retainer corner error m',err)
        for j,u in enumerate(PITCH):
            key=f'AXLE{i}{j}'
            centre=x+u,y,BASE+.5
            close(dist(parts[key]['pivot_enu'],centre),0,key)
            for side in (-1,1):
                band=[p for p in g[key,'tyre'] if (p[1]-y)*side>0]
                count=len(set((a,c) for a,b,c in band))
                sag=.5*(1-cos(pi/count))
                assert sag<(.001 if '-low' in path.name else .0005),(path,key,sag)
                for a,b,c in band:
                    close(hypot(a-centre[0],c-centre[2]),.5,'tread')
                close(sum(bounds(band)[1])/2,y+.375*side,'wheel gauge')
    print('4 bearing and anchor pairs, 16 axles, 32 wheels checked')


def passage(file):
    # Conservative envelopes. The constrained final tangent has no curve
    # or grade. All through components pass each X slice during withdrawal.
    hits=set()
    bearing=[]
    seat=[]
    road=[]
    open_lip=0
    max_reach=0
    for id,layer,tri in vertices(file,True):
        (left,right),(lo,hi),(bottom,top)=bounds(tri)
        if id.startswith(('TRUCK','AXLE','CARRIER','JACK')):
            max_reach=max(max_reach,abs(lo),abs(hi))
            if id.startswith('JACK'):
                top-=.065
            close_top=top-BASE
            assert close_top<=BEARING-.064,(id,layer,close_top)
            if not id.startswith('AXLE'):
                assert bottom>=BASE+.199,(id,layer,bottom)
        if id=='MOUNT':
            if bottom<BASE+BEARING-.001 and lo<8.05 and hi>-8.05:
                hits.add((id,layer,'bogie'))
            if top<BASE+.001:seat.extend(tri)
        if id=='SERVICE' and layer=='anchor' and bottom>=BASE-.001: bearing.extend(tri)
        if id=='SVAB' and layer=='anchor':road.extend(tri)
        if id not in ('SERVICE','SLP','YARD','LPS','RAIL'):continue
        if id=='SERVICE' and layer=='diverter':open_lip+=1
        if right< -162. or left>10.5: continue
        # Allow the fixed anchoring blocks at z=0 relative to the rail.
        if top>BASE+.005 and bottom<1.69 and lo<9.90 and hi>-9.89:
            hits.add((id,layer,'approach'))
        # Preserve a continuous opening in the pavement out to the riser.
        if top<BASE+.03 and bottom>BASE-.451 and left<9.86 and right>-9.86 and lo<2.855 and hi>-2.855:
            hits.add((id,layer,'pavement'))
    print(file.name,'sweep conflicts',sorted(hits),'outboard transporter reach',round(max_reach,4))
    assert not hits
    assert max_reach<7.99
    assert open_lip and seat and bearing and road
    X,Y,Z,heading=ALIGNMENT.origin()
    c,s=cos(heading),sin(heading)
    bay=[(c*(x-X)+s*(y-Y)-(DOOR-DEPTH/2),c*(y-Y)-s*(x-X),z-Z)
         for x,y,z in road if abs(z-Z)<.0004]
    for x in (-9,9):
        for y in (-9,9):
            corners=[pt for pt in bay if abs(pt[0]-x)<.85 and abs(pt[1]-y)<.85]
            assert corners,(x,y,'missing SVAB anchor face')
            u,v,h=bounds(corners)
            close(sum(u)/2,x,'SVAB anchor x',.0004)
            close(sum(v)/2,y,'SVAB anchor y',.0004)
            close(u[1]-u[0],1.655,'SVAB anchor length',.0004)
            close(v[1]-v[0],1.673,'SVAB anchor width',.0004)
            assert any(abs(v[0]-x)<.8 and abs(v[1]-y)<.8 for v in seat)
            assert any(abs(v[0]-x)<.9 and abs(v[1]-y)<.9 for v in bearing)
    print('Unobstructed envelope for approach and return. Pavement clear above exhaust faces.')


if __name__=='__main__':
    folder=Path(sys.argv[1]) if len(sys.argv)>1 else Path('build/assets')
    for lod in ('','-low'):
        measure(folder/f'pad{lod}.glb')
        passage(folder/f'pad{lod}.glb')
