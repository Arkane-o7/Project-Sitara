"""Check R03–08 dimensions and clearances against exported triangles in both tiers."""
import json
from pathlib import Path
from math import cos, sin, dist
import sys
from profile import read, bounds, vertices

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from yard_path import ALIGNMENT as path, GROUND, DEPTH, WIDTH, HEIGHT, OFFSET, DOOR, BASE, ORIGINAL


def compare(tag,a,b,err=.0003):
    assert abs(a-b)<err,(tag,a,b)


def survey(file):
    g=read(file)
    assert ('RAIL','head') in g, 'Missing mechanism rail heads'
    origin_x,origin_y,origin_z,a=path.origin()
    c,s=cos(a),sin(a)
    def position(p):
        u,v,w=p
        return (c*(u-origin_x)+s*(v-origin_y),
                c*(v-origin_y)-s*(u-origin_x),w-origin_z)
    def bay(part,layer):
        return bounds(map(position,g[part,layer]))
    shell=bay('SVAB','cladding')
    for (lo,hi),expected in zip(shell,(DEPTH,WIDTH,HEIGHT)):
        compare('building span',hi-lo,expected)
    compare('lateral offset',sum(shell[1])*.5,OFFSET)
    compare('ground',shell[2][0],0)
    old=bounds(g['VAB','cladding'])
    compare('earlier hall',old[2][1]-BASE,82.)
    compare('near roof',sum(old[0])*.5,-946.3)
    compare('VAB approach',sum(old[1])*.5,0.)
    compare('guide column',bay('SVAB','column')[2][1],74.)
    compare('guide foot',bay('SVAB','column')[2][0],9.)
    # R07 specifies two east guides and two pairs to the west.
    guides={-1:[],1:[]}
    for v in g['SVAB','column']:
        u,y,h=position(v)
        if abs(h-74)<.001:
            guides[1 if y>0 else -1].append(u-DOOR+DEPTH/2)
    for sign,expected in ((-1,(-7.66,7.66)),(1,(-11.81,-8.83,8.83,11.81))):
        groups=[]
        for u in sorted(guides[sign]):
            if not groups or u-groups[-1][-1]>.8:groups.append([])
            groups[-1].append(u)
        assert len(groups)==len(expected),('guide count',sign)
        for group,axis in zip(groups,expected):
            compare('guide station',.5*(group[0]+group[-1]),axis)
    for k in ('AP2.E','AP2.A','AP2.B'):
        assert any(id==k for id,layer in g),k
    for lo,hi in [(11.5,19),(19,27),(27,35),(35,47),(47,59),(59,70)]:
        assert any(lo<position(p)[2]<hi for p in g['SVAB','swing'])
    largest=bounds(p for p in g['VAB','shutter'] if p[0]>old[0][1] and p[2]<BASE+13.01)
    compare('double lower panel',largest[1][1]-largest[1][0],40.)
    compare('lower panel',largest[2][1]-largest[2][0],13.)
    compare('bridge rails',bay('SVAB','runway')[1][1]-bay('SVAB','runway')[1][0],37.5+.42)
    compare('crane datum',bay('SVAB','runway')[2][1],82.17)
    compare('entrance plane',bay('SVAB','sill')[0][1],-DEPTH/2)
    top=0
    for i,(height,opening,offset) in enumerate(zip(GROUND['svab_roofs'],
                                                  GROUND['svab_front'],GROUND['svab_centres'])):
        for sign,suffix in [(-1,'R'),(1,'L')]:
            t='HSD'+str(min(3,i+1))+suffix
            ax,side,h=bay(t,'level'+str(i+1))
            compare('door depth',ax[1]-ax[0],[1.,.8,.7][min(2,i)])
            compare('door bottom',h[0],top)
            compare('door top',h[1],height)
            compare('door axis',side[0 if sign>0 else 1],offset)
            compare('leaf width',side[1]-side[0],[27.5,23.2,21.2][min(2,i)])
            # Both leaves clear their relevant envelope throughout the vehicle pass.
            edge=side[0 if sign>0 else 1]+sign*.5*opening
            assert abs(edge)>[10.,6.,4.][min(2,i)],(i,sign,edge)
        top=height
    # Sweep vehicle, rigging and pedestal envelopes from the assembly centre
    # to the apron. Test the fixed beam triangles as well as the moving panels.
    envelope=((.03,11.,10.),(11.,23.,6.),(23.,62.5,4.))
    gates={'HSD'+str(i+1)+letter:sign*GROUND['svab_front'][i]/2
           for i in range(3) for letter,sign in [('L',1),('R',-1)]}
    hits=set()
    for part,layer,tri in vertices(file,True):
        if part!='SVAB' and part not in gates and not part.startswith(('AP2.','HOIST.')):continue
        if part.startswith('HOIST.SLING.'):continue  # Removed before opening the doors.
        shift=gates.get(part,0.)
        xyz=[position(p) for p in tri]
        (start,end),(left,right),(low,high)=bounds(xyz)
        for floor,roof,r in envelope:
            if start>DOOR-DEPTH/2+r or end<-54:continue
            if high<=floor+.0005 or low>=roof-.0005:continue
            if left+shift<r and right+shift>-r:hits.add((part,layer,floor))
    assert not hits,('exit obstruction',sorted(hits))
    # The four actual rail heads on the launch tangent and the SVAB straight.
    def rails(samples):
        hits=set(round(y,4) for x,y,w in samples if abs(w)<.0003 and abs(x)<32.)
        assert len(hits)==8,hits
        axes=[sum(sorted(hits)[i:i+2])*.5 for i in (0,2,4,6)]
        for a,b in zip(axes,[-7.375,-6.625,6.625,7.375]):
            compare('running line',a,b)
    heads=g['RAIL','head']
    rails([(u,v,w-BASE) for u,v,w in heads])
    rails([position(p) for p in heads])
    # Heights and lateral offsets of the curved sections, away from the switches.
    goal=[path.at(d) for d in [105,245,333,500,620,761,1000,1225,1460,1680,1875]]
    for u,v,w,b in goal:
        for offset in (-7.375,-6.625,6.625,7.375):
            d=min(dist((u-sin(b)*offset,v+cos(b)*offset,w),p) for p in heads)
            assert d<3.25,(u,v,offset,d)
    print(file.name, 'both twin gauges, full seven-level door sweep limits, '
          'two assembly halls, overhead crane and route samples passed')


if __name__=='__main__':
    folder=Path(sys.argv[1] if len(sys.argv)>1 else 'build/assets')
    for level in ('','-low'):
        survey(folder/f'pad{level}.glb')
