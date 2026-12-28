"""Sriharikota integration halls and the SLP transport route.

R01–12 in research/pad.md. Engineering dimensions in metres. Original surfaces,
paint locations and fittings inferred from dated photos, no image sampling.
"""
from math import cos, sin, pi, hypot
from pathlib import Path
import sys

from geometry import Part, FINISH

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from yard_path import (ALIGNMENT, GROUND, BASE, GAUGE, PAIR, OFFSET, WIDTH,
                       HEIGHT, DEPTH, DOOR, ORIGINAL)

FINISH.update({
    'limewash':('f5e8cf',.01,.8), 'salmon':('dea4a1',.01,.82),
    'dustpink':('c27983',.015,.76), 'rose':('a75059',.08,.64),
    'leaf':('a7a2a0',.14,.68), 'flute':('87847f',.16,.63),
    'kerb':('a09885',.02,.87), 'sleeper':('685f52',.05,.87),
    'tarmac':('b4a48b',.01,.88), 'head':('a9a6a0',.76,.37),
    'highbay':('689195',.21,.49), 'glazing':('3a454c',.19,.27)
})


def projected(pt, offset, height=0):
    x,y,z,a=pt
    return x-sin(a)*offset,y+cos(a)*offset,z+height


def ribbon(p,points,profile,mat,layer):
    """Open strip from left (lower lateral coordinate) to right in the section."""
    n=len(profile)
    verts=[projected(pt,d,h) for pt in points for d,h in profile]
    p.geo(mat,verts,[(i,i+n,i+n+1,i+1) for j in range(len(points)-1)
                    for i in range(j*n,(j+1)*n-1)],layer)


def compact(line):
    """Keep the full arcs, simplify straight runs and retain grade within 0.25 mm."""
    result=[line[0]]
    first=0
    for i in range(2,len(line)):
        u,v=line[first],line[i]
        if u[3]==v[3] and i-first<20:
            if all(abs(line[k][2]-u[2]-(v[2]-u[2])*(k-first)/(i-first))<.00025
                   for k in range(first+1,i)):
                continue
        result.append(line[i-1])
        first=i-1
    result.append(line[-1])
    return result


def paved(p,path,branch):
    line=compact(path)
    # The through way covers the overlapping paving at the two junctions.
    # The successive shoulders sit below the road and both rail beds.
    h=-.047-branch*.009
    # At the stand only the outer strips and running beams bridge the duct.
    if branch==0:
        solid=[pt for pt in line if pt[0]<-10.14]+[(-10.14,0.,BASE,0.)]
        end=[(10.14,0.,BASE,0.),line[-1]]
        full=(solid,end)
        channel=[solid[-1],end[0]]
        for s in (-1,1):
            ribbon(p,channel,sorted([(s*10.65,-.3),(s*9.47,h-.008),(s*3.14,h-.008)]),
                   'sleeper','shoulder')
            ribbon(p,channel,sorted([(s*6.07,h),(s*3.14,h)]),'tarmac','pavement')
    else:
        full=(line,)
    for segment in full:
        ribbon(p,segment,[(-10.65,-.3),(-9.47,h-.008),(9.47,h-.008),(10.65,-.3)],
               'sleeper','shoulder')
        ribbon(p,segment,[(-6.07,h),(6.07,h)],'tarmac','pavement')
    for side in (-1,1):
        x=side*PAIR*.5
        d=h+.017
        ribbon(p,line,[(x-1.02,h-.04),(x-.99,d),(x+.99,d),(x+1.02,h-.04)],'kerb','bed')
        for direction in (-1,1):
            t=x+direction*GAUGE*.5
            ribbon(p,line,[(t-.146,d+.009),(t+.146,d+.009)],'seal','fastener')
            # 750 mm gauge is centre-to-centre in R03. A 68 mm running
            # table over a recessed root. Head z is the mechanical running datum.
            ribbon(p,path,[(t-.034,-.12),(t-.034,0.),(t+.034,0.),(t+.034,-.12)],
                   'head','head')
        for y in (side*2.18,side*5.59):
            for segment in full if abs(y)<3.14 else (line,):
                ribbon(p,segment,[(y-.047,h+.006),(y+.047,h+.006)],'rail','stripe')
    if not p.detail:
        return
    def inlay(a,v,width,depth,mat,add):
        # Flush top faces on the same slab. No buried faces or buried boxes.
        x,y,z=projected(a,v,h+add)
        s,c=sin(a[3]),cos(a[3])
        p.geo(mat,[(x+u*c-q*s,y+u*s+q*c,z)
                   for u,q in [(-width,-depth),(width,-depth),(width,depth),(-width,depth)]],
              [(0,1,2,3)],'pavement')
    for i,a in enumerate(path):
        if branch!=0 or abs(a[0])>10.17:
            inlay(a,0,.021,5.993,'kerb',.002)
        if i%3:continue
        for side in (-1,1):
            inlay(a,side*8.97,.24,.27,'concrete',.003)
            inlay(a,side*8.97,.18,.192,'sleeper',.006)


def rails(detail):
    p=Part('RAIL','SLP · changeover and twin transport rails',(0,0,BASE),
           ['R01','R03','R08','R12','synthetic'],detail)
    for i,points in enumerate(ALIGNMENT.lines(2.70 if detail else 5.4)):
        paved(p,points,i)
    return p


class Hall(Part):
    """Author every moving leaf and overhead fitting in the same bay frame."""
    def __init__(self,name,label,detail,origin=None,evidence=None):
        x,y,z,a=origin or ALIGNMENT.origin()
        super().__init__(name,label,(x,y,z),evidence or
                         ['R01','R05','R06','R07','R11','R12','R13','synthetic'],detail)
        self.origin=x,y,z
        self.c,self.s=cos(a),sin(a)

    def geo(self,mat,verts,faces,layer=None):
        x,y,z=self.origin
        c,s=self.c,self.s
        super().geo(mat,[(x+c*u-s*v,y+s*u+c*v,z+w) for u,v,w in verts],faces,layer)

def split_panels(p,x,y,sign,w,lo,hi,layer,outward,thickness=.46):
    """Corrugated leaf halves with split stiles, tracks and exterior rollers."""
    mid=(lo+hi)*.5
    cy=y+sign*w/2
    p.box('leaf',(x,cy,mid),(thickness,w,hi-lo),layer=layer)
    xf=x+outward*(thickness/2+.048)
    p.box('deck',(xf,y+sign*.09,mid),(.12,.18,hi-lo),layer='stile')
    for h in (lo+.084,hi-.084):
        p.box('flute',(xf,cy,h),(.15,w,.166),layer='stile')
    for j in range(1,11 if p.detail else 4):
        v=y+sign*w*j/(11 if p.detail else 4)
        p.box('flute',(xf,v,mid),(.075,.055,hi-lo-.3),layer='stile')
    if p.detail and p.id!='VAB':
        for n in (.33,.66):
            p.box('flute',(xf,cy,lo+n*(hi-lo)),(.08,w-.12,.061),layer='stile')
        for d in (.8,w-.8):
            for h in (lo+.51,hi-.51):
                p.box('steel',(xf+outward*.07,y+sign*d,h),(.28,.62,.78),layer='stile')
                p.box('oxide',(xf+outward*.24,y+sign*d,h),(.12,.3,.44),layer='stile')


def front(detail):
    # R05 table widths are per panel. The five upper pairs stack on
    # the same track axis. Keep their individual seams and guide beams.
    leaves=[]
    for s,suffix in ((-1,'R'),(1,'L')):
        bottom=0.
        for i,(z,y) in enumerate(zip(GROUND['svab_roofs'],GROUND['svab_centres'])):
            if i<=2:
                p=Hall('HSD'+str(i+1)+suffix,'SVAB · sliding gate '+str(i+1)+suffix,detail)
                leaves.append(p)
            w=(27.5,23.2,21.2)[min(i,2)]
            # R05 sheet 8, 1000/800/700 mm door frame depth. Leave the
            # rollers on the structure side of the weather skin.
            thick=(1.,.8,.7)[min(i,2)]
            split_panels(p,-35.86,y,s,w,bottom,z,'level'+str(i+1),-1,thick)
            for j in range(4):
                v=y+s*(j+.5)*w/4
                p.box('steel',(-35.46,v,(bottom+z)*.5),(.27,.237,z-bottom),layer='carrier')
            if detail:
                for j in range(8):
                    v=y+s*(.63+j*(w-1.26)/7)
                    b=-35.86+thick*.5+.059
                    p.beam('portal',(b,v,bottom+.24),(b,v+s*1.62,z-.25),.125,layer='carrier')
                    for h in (bottom+.36,z-.36):
                        p.rod('flute',(b-.05,v,h),(b+.117,v,h),.137,n=8,layer='carrier')
            bottom=z
    return leaves


def mural(p):
    # In the pad view the stairs cross the south-western wall. The rear
    # has a tall pointed central motif and a second one over the service door.
    fy=OFFSET-WIDTH/2-.024
    def flank(mat,coords,step):
        points=[(x,fy-step*.013,h) for x,h in coords]
        p.geo(mat,points,[tuple(range(len(points)))],'wash')
    flank('salmon',[(-35,0),(35,0),(35,53),(-7,74.6),(-35,32)],0)
    flank('dustpink',[(-35,0),(35,0),(35,19),(4,7),(-35,47)],1)
    def rear(mat,coords,step):
        points=[(35.02+step*.013,OFFSET+y,z) for y,z in coords]
        p.geo(mat,points,[tuple(range(len(points)))],'wash')
    rear('salmon',[(-26,19),(26,19),(26,66),(10,54),(0,81.2),
                   (-10,54),(-26,57)],0)
    rear('dustpink',[(-26,19),(26,19),(0,39.5)],1)
    for i,x in enumerate((-33,-27,-20,3,23.7,26.1,32)):
        count=21 if p.detail else 11
        for j in range(count):
            if i==1 and j%4:continue
            z=5+j*(83/(count-1))
            p.box('glazing',(x,fy-.067,z),(.99 if i in (0,1,6) else 2.13,.18,1.04),layer='vents')
            if p.detail:
                p.box('leaf',(x,fy-.21,z-.57),(1.22 if i in (0,1,6) else 2.42,.37,.12),layer='vents')
                p.box('flute',(x,fy-.17,z),(.079,.08,1.12),layer='vents')
    for i in range(9):
        p.box('glazing',(35.095,OFFSET+5.89*(i-4),74),(.18,.77,1.02),layer='vents')
    # Red switchback stair to about the 74 m level. Rail and tread detail
    # are retained at close range, open outer silhouette at both settings.
    x=18.36
    for dx in (-4.02,4.02):
        for d in (.28,4.48):
            p.box('rose',(x+dx,fy-d,37.24),(.35,.36,74.48),layer='stairs')
    for i in range(18):
        z=i*4.10
        sign=1 if i%2 else -1
        p.box('dustpink',(x+sign*3.03,fy-2.37,z+.15),(2.32,4.54,.32),layer='stairs')
        p.beam('rose',(x+4*sign,fy-4.48,z+.16),(x-4*sign,fy-4.48,z+4.26),.25,layer='stairs')
        p.beam('leaf',(x+1.98*sign,fy-2.37,z+.24),(x-1.98*sign,fy-2.37,z+4.34),2.15,.24,layer='stairs')
        if p.detail:
            for y in (fy-1.38,fy-3.36):
                p.beam('rose',(x+2*sign,y,z+1.34),(x-2*sign,y,z+5.44),.08,layer='stairs')
    p.box('dustpink',(x,fy-2.4,74.28),(8.79,4.98,.39),layer='stairs')


def shell(p):
    p.layer='cladding'
    for s in (-1,1):
        y=OFFSET+s*(WIDTH*.5-.29)
        p.box('limewash',(0,y,48),(70,.58,96))
        # Door reveals follow each clear width. No wall crosses the opening.
        bottom=0.
        for i,(z,gap,centre) in enumerate(zip(GROUND['svab_roofs'],GROUND['svab_front'],
                                               GROUND['svab_centres'])):
            inside=centre+s*gap*.5
            outside=OFFSET+s*(WIDTH/2-.58)
            p.box('limewash',(-34.71,(inside+outside)*.5,(z+bottom)*.5),
                  (.58,abs(outside-inside),z-bottom))
            # Fixed guide channels stop at the larger of the two adjacent
            # openings. The moving frame overhangs them at full stroke.
            if i+1<len(GROUND['svab_front']):
                other=GROUND['svab_centres'][i+1]+s*GROUND['svab_front'][i+1]*.5
                if s*other>s*inside:inside=other
            end=OFFSET+s*(30.75 if i<2 else 26.)
            p.box('portal',(-35.15,(inside+end)/2,z),(.31,abs(end-inside),.23),layer='guide')
            p.box('alloy',(-35.26,(inside+end)/2,z+.167),(.14,abs(end-inside),.12),layer='guide')
            if i<2:
                p.beam('salmon',(-34.62,end,z-.12),(-34.62,OFFSET+s*25.74,z-5.1),.56,layer='guide')
                p.box('salmon',(-34.61,OFFSET+s*28.2,z),(.83,5.1,.59),layer='guide')
            bottom=z
        inside=OFFSET+s*7.5
        outside=OFFSET+s*(WIDTH/2-.58)
        p.box('salmon',(34.71,(inside+outside)/2,9.5),(.58,abs(outside-inside),19))
        for i,(lo,hi) in enumerate(((0,11),(11,19))):
            split_panels(p,35.47,OFFSET,s,16.3,lo,hi,'rear'+str(i+1),1)
        p.box('portal',(35.53,OFFSET+s*12.12,19.25),(1.23,24.24,.56),layer='guide')
        p.box('rose',(0,OFFSET+s*25.88,96.08),(70,.18,.26),layer='roof')
        p.box('dustpink',(34.89*s,OFFSET,96.08),(.18,52,.26),layer='roof')
        if p.detail:
            for i in range(33):
                p.box('flute',(-34+i*2.12,OFFSET+s*25.78,96.84),(.075,.08,1.54),layer='roof')
            p.box('flute',(0,OFFSET+s*25.78,97.63),(69,.09,.08),layer='roof')
    p.box('limewash',(34.71,OFFSET,57.5),(.58,50.84,77))
    p.box('limewash',(-34.71,OFFSET,89),(.58,50.84,14))
    p.box('flute',(0,OFFSET,95.39),(68.84,50.84,1.22))
    p.box('concrete',(0,OFFSET,-.24),(70,52,.22),layer='floor')
    p.box('flute',(-35.29,OFFSET,-.117),(.58,65,.045),layer='sill')
    for x in (-28,0,28):
        for y in (-17.,24.):
            p.box('portal',(x,y,96.4),(5.32,3.25,.8),layer='roof')
            p.box('leaf',(x,y,96.95),(5.75,3.63,.33),layer='roof')
    mural(p)

STACK=DOOR-DEPTH/2
WORK_LEVELS=(13.5,22.,30.,38.5,50.,62.5)


def fence(p,a,b,layer,paint='guard'):
    x,y,z=a
    u,v,w=b
    n=max(1,round(hypot(u-x,v-y)/(1.56 if p.detail else 3.)))
    for i in range(n+1):
        p.box(paint,(x+(u-x)*i/n,y+(v-y)*i/n,z+.54),(.065,.065,1.08),layer=layer)
    for h in ((.54,1.08) if p.detail else (1.08,)):
        p.beam(paint,(x,y,z+h),(u,v,w+h),.063,layer=layer)


def platforms(p):
    # R07 and R13, two pairs of vertical guides. Seen parked and folded
    # clear of the centre lane. The six chosen positions are illustrative.
    x=STACK
    for side in (-1,1):
        for u in (x+11.55,x+17.18):
            y=side*8.45
            p.box('highbay',(u,y,37),(.68,.87,74),layer='column')
            p.box('chalk',(u-.39,y,37),(.17,1.16,74),layer='column')
            p.box('shade',(u-.5,y,37),(.12,.21,74),layer='column')
            for j in range(1,37 if p.detail else 19):
                p.box('chalk',(u-.59,y,2*j if p.detail else 4*j),
                      (.53,.86,.23),layer='column')
        for u in range(-30,31,10):
            y=OFFSET+side*23.7
            p.box('leaf',(u,y,41),(1.2,3.72,82),layer='pylon')
            if p.detail:
                p.box('chalk',(u,y-side*1.87,41),(1.51,.17,82),layer='pylon')
        y=OFFSET+18.75*side
        p.box('flute',(0,y+side*1.82,81.13),(68.8,6.41,1.59),layer='pylon')
        p.box('head',(0,y,82.045),(68.75,.42,.25),layer='runway')
        for h in WORK_LEVELS:
            p.box('highbay',(x+11.96,side*8.45,h-.88),(12.31,1.63,1.3),layer='winch')
            p.box('deck',(x+8.46,side*8.45,h+.22),(1.64,1.72,.89),layer='winch')
            p.rod('alloy',(x+8.46,side*9.43,h+.22),(x+8.46,side*7.48,h+.22),
                  .29,n=10,layer='winch')
            # Paired swinging wings parked along the sides of the opening.
            v=side*7.64
            p.box('highbay',(x+.48,v,h-.68),(11.76,1.12,1.31),layer='swing')
            p.box('beam',(x+.48,v,h-.08),(11.76,1.63,.16),layer='swing')
            for dy in (-.78,.78):
                fence(p,(x-5.38,v+dy,h),(x+6.34,v+dy,h),'swing')
            if p.detail:
                for i in range(7):
                    u=x-5.38+i*1.68
                    p.beam('liner',(u,v-.65,h-1.24),(u+1.68,v-.65,h-.13),.119,layer='swing')
    for h in WORK_LEVELS:
        # Folding cross member. Alternating white struts are visible from
        # below in the supplier fabrication photos. Hinge is aft of the load.
        p.box('highbay',(x+9.9,0,h-1.42),(6.7,16,.33),layer='fold')
        p.box('deck',(x+9.88,0,h-.1),(6.7,16,.2),layer='fold')
        p.box('highbay',(x+6.76,0,h+2.67),(.59,13.4,5.4),layer='fold')
        fence(p,(x+13.24,-8,h),(x+13.24,8,h),'fold')
        for side in (-1,1):
            p.box('beam',(x+6.37,side*6.55,h+2.67),(.51,.4,5.4),layer='fold')
        for j in range(9):
            v=-7.7+j*1.925
            if p.detail or j%2==0:
                p.box('liner',(x+6.43,v*.84,h+2.66),(.23,.12,5.36),layer='fold')
            if p.detail:
                p.beam('liner',(x+6.46,v,h-1.43),(x+6.46,v+1.925,h-.07),.145,layer='fold')
        for u in (x+3,x+18):
            p.box('lamp',(u,OFFSET+24.93,h+3.5),(2.18,.31,.41),layer='lamps')
    for h in (5.2,15.8,26.4,37,47.6,58.2,68.8,79.4):
        p.box('leaf',(0,OFFSET+23.28,h-.24),(67.4,3.89,.48),layer='gallery')
        fence(p,(-33.7,OFFSET+21.38,h),(33.7,OFFSET+21.38,h),'gallery')
        for u in range(-30,32,5):
            p.box('shade',(u,OFFSET+25.2,h+1.45),(1.38,.62,2.9),layer='gallery')
            if u%10:
                p.box('flood',(u,OFFSET+21.2,h+2.56),(1.41,.22,.217),layer='lamps')


def gantry(p):
    # R06. Use a pair of box beams and a travelling winch frame. Modelled
    # at the stack station, 37.5 m clear between rail axes.
    for side in (-1,1):
        y=OFFSET+side*18.75
        p.box('crane',(STACK,y,83.31),(9.72,1.24,1.38),layer='bridge')
        for i in (-3,-1,1,3):
            u=STACK+i*1.38
            p.rod('gunmetal',(u,y-.4,82.7),(u,y+.4,82.7),.53,n=16,layer='bridge')
        u=STACK+side*2.69
        p.box('saffron',(u,OFFSET,84.24),(1.26,37.5,2.81),layer='bridge')
        p.box('crane',(u,OFFSET,82.91),(1.47,37.5,.22),layer='bridge')
        p.box('steel',(u,OFFSET,85.74),(.26,36.95,.19),layer='bridge')
        p.box('deck',(u+side*1.11,OFFSET,83.11),(1.27,36.66,.16),layer='bridge')
        fence(p,(u+side*1.69,OFFSET-18.33,83.2),(u+side*1.69,OFFSET+18.33,83.2),
              'bridge','rail')
        if p.detail:
            for j in range(-9,10):
                p.box('crane',(u+side*.7,OFFSET+1.92*j,84.25),(.2,.081,2.72),layer='bridge')
    p.box('rail',(STACK,0,86.5),(8.12,12.6,1.14),layer='hoist')
    for side in (-1,1):
        v=side*2.4
        p.rod('steel',(STACK-3.67,v,88.26),(STACK+3.67,v,88.26),1.17,n=24,layer='hoist')
        for x in (-3.75,3.75):
            p.rod('crane',(STACK+x-.24,v,88.26),(STACK+x+.24,v,88.26),1.4,n=24,layer='hoist')
        for i in range(-4,5):
            if p.detail:
                u=STACK+i*.66
                p.rod('alloy',(u,v,88.26),(u+.16,v,88.26),1.206,n=24,layer='hoist')
    for x in range(-30,31,10):
        for z in (91.75,94.62):
            p.box('portal',(x,OFFSET,z),(.3,50.86,.31),layer='roof-frame')
        for i in range(12 if p.detail else 6):
            v=50./(12 if p.detail else 6)
            y=OFFSET-25+i*v
            p.beam('beam',(x,y,91.75),(x,y+v,94.62),.22,layer='roof-frame')
        for y in (-8.,.5,9.,19.):
            p.box('flood',(x,y,91.37),(1.17,1.33,.32),layer='lamps')

def earlier(detail):
    # G26 gives 82 m height and twenty sliding leaves. Five upper seams
    # visible in R01 g2. The opposite elevation and depth are inferred.
    p=Hall('VAB','Original assembly hall',detail,(ORIGINAL[0],0.,BASE,0.),
           ['G26','R01','R12','synthetic'])
    p.layer='cladding'
    p.box('salmon',(0,0,41),(52,40.8,82))
    for side in (-1,1):
        p.box('dustpink',(side*26.14,0,81.75),(.28,41.03,.56),layer='parapet')
        for j in range(-3,4):
            y=6.15*j
            p.box('rose',(25.8,y,83.52),(.42,.29,3.37),layer='parapet')
            p.beam('rose',(25.8,y,85.1),(23.62,y,82.05),.17,layer='parapet')
        for u in (-22.,21.6):
            p.beam('dustpink',(u,side*31.5,.1),(u,side*20.,33.),.87,1.02,layer='support')
            for j in range(8):
                v=31.5-1.38*j
                z=.54+3.98*j
                p.box('salmon',(u,side*(v+19.82)*.5,z),(1.04,v-19.58,.79),layer='support')
            p.beam('salmon',(u,side*25.6,.1),(u,side*19.75,33),.71,layer='support')
        p.box('leaf',(0,side*20.74,23.21),(27,2.31,46.42),layer='side')
        p.box('salmon',(-3,side*21.86,24.88),(10.83,2.02,49.76),layer='side')
        for j in range(8):
            p.box('glazing',(-3,side*22.87,5.8+5.7*j),(8.32,.13,1.58),layer='side')
        for outward,levels in ((1,(13.,23.,34.,46.5,59.5,71.)),(-1,(13.,24.,35.,46.))):
            h=0.
            for i,z in enumerate(levels):
                split_panels(p,outward*26.5,0,side,20 if i<1 else 13.02,h,z,'shutter',outward)
                h=z
            p.box('flute',(outward*26.72,side*8.15,h+.64),(1.79,16.31,1.28),layer='header')
    return p


def works(detail):
    bay=Hall('SVAB','Second assembly hall · reconstructed',detail)
    shell(bay)
    platforms(bay)
    gantry(bay)
    for s in (-1,1):
        for v in (-1,1):
            bay.box('steel',(STACK+s*9,v*9,-.105),(1.655,1.673,.21),layer='anchor')
    return [rails(detail),earlier(detail),bay,*front(detail)]
