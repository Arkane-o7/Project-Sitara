"""First Pad, separate from the human spaceflight rehearsal.

A08 registration. F09 C56 and F11 C60. See research/first-pad.md.
Original surfaces, approximate layout and finishes. Front +X on the PIF,
-Y to the stair. Heights in metres above the inferred local apron.
"""
import json
from math import ceil, cos, sin, radians
from pathlib import Path
import sys

from geometry import Part, FINISH
from works import Hall
from mathutils import Quaternion, Vector

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import first_path as fp
import yard_path

SITE=json.loads((ROOT/'assets/earth/shar.json').read_bytes())
TURN=-radians(SITE['gridNorthDeg'])-yard_path.ALIGNMENT.install
SCALE=SITE['scale']

FINISH.update({
    'pif_ivory':('d7d5cc',.01,.84),
    'pif_deep':('1d2a4c',.06,.66),
    'pif_blue':('263b70',.07,.63),
    'pif_pale':('739fca',.04,.69),
    'pif_recess':('252d3d',.04,.88),
    'pif_haze':('a9aeb4',.12,.71),
    'pif_window':('324355',.21,.31),
    'pif_road':('c6b8a3',.01,.91),
    'pif_joint':('514945',.02,.84),
    'pif_dune':('b28f68',0.,.98),
    'pif_steel':('84888b',.62,.49),
})

PIF_SOURCES=['F03','F04','F09','F11','F15','A08','G19','synthetic']
FLOORS=(5.2,8.,12.2,15.5,18.8,22.1,25.1,29.,33.,37.,41.2,45.,49.,53.)
SEAMS=(0.,8.,15.5,25.1,33.,41.2,49.,55.6)


def installed(e,n,z=0.):
    """Grid-local to the SLP pad asset basis, before installation yaw."""
    x,y=e+fp.FLP_E,n+fp.FLP_N
    c,s=cos(TURN)/SCALE,sin(TURN)/SCALE
    u,v=c*x-s*y,s*x+c*y
    return u,v,z-7.-(u*u+v*v)/(2*6378136.6)


def foundation(station):
    x,y,a=fp.at(station)
    return *installed(x,y),a+TURN


class Upright(Hall):
    """Rigid facility with its vertical referenced to the local apron."""
    def __init__(self,name,label,detail,origin,evidence):
        super().__init__(name,label,detail,origin,evidence)
        x,y,_,a=origin
        plumb=Vector((x,y,6378136.6)).normalized()
        self.orientation=Vector((0.,0.,1.)).rotation_difference(plumb)@Quaternion((0,0,1),a)

    def geo(self,mat,verts,faces,layer=None):
        v=[Vector(self.origin)+self.orientation@Vector(pt) for pt in verts]
        Part.geo(self,mat,v,faces,layer)


def road(detail):
    p=Part('FLP.Rail','First Pad · transfer alignment, estimated',installed(0,0),
           ['G19','A08','A09','F05','F09','F11','F13','F14','F16','synthetic'],detail)
    def stations(start,stop,pitch):
        count=ceil((stop-start)/pitch)
        return [start+(stop-start)*i/count for i in range(count)]

    path=stations(fp.HALL-14.,0.,13.)+stations(0.,fp.ARC,4. if detail else 9.)
    path+=stations(fp.ARC,fp.PAD,10.)+[fp.PAD]
    def strip(section,profile,mat,key):
        width=len(profile)
        pts=[installed(*fp.at(t,offset)[:2],h) for t in section for offset,h in profile]
        faces=[(j,j+width,j+width+1,j+1) for j in range(len(pts)-width) if (j+1)%width]
        p.geo(mat,pts,faces,key)
    # F09 P9 and F11 image9 show a pair on the pale slab. The spacing
    # and shoulder profile are estimates. Keep a distinct path beside it.
    strip(path,[(-9.,.021),(-6.8,.088),(6.8,.088),(9.,.021)],'pif_road','paving')
    strip(path,[(-10.,.018),(-9.04,.022)],'pif_dune','paving')
    strip(path,[(6.82,.105),(9.85,.043)],'concrete','paving')
    for s in (-1,1):
        y=s*4.25
        strip(path,[(y-.29,.093),(y+.29,.093)],'pif_joint','bed')
        strip(path,[(y-.073,.095),(y-.073,.147),(y+.073,.147),(y+.073,.095)],
              'pif_steel','head')
        if detail:
            u=s*6.25
            strip(path,[(u-.054,.098),(u+.054,.098)],'pif_ivory','bed')
    if detail:
        for t in range(-618,734,12):
            strip((t,t+.036),[(-6.8,.092),(6.8,.092)],'pif_joint','bed')
    # Main working slab and the differently worn apron beside it.
    # The rails and their bed sit above the apron.
    apron=[fp.HALL+j for j in range(-29,48,4)]
    strip(apron,[(-38.,.026),(37.,.026)],'concrete','apron')
    strip(apron,[(-23.,.045),(-6.79,.045)],'pif_haze','apron')
    strip(apron,[(6.79,.045),(29.,.045)],'pif_haze','apron')
    if detail:
        for t in apron[1:-1]:
            for s in (-1,1):
                strip([t,t+.042],sorted([(s*23.,.05),(s*7.1,.05)]),'concrete','apron')
    return p


def split(poly,fn):
    """Clip an original paint field directly into non-overlapping faces."""
    left,right=[],[]
    for a,b in zip(poly,poly[1:]+poly[:1]):
        da,db=fn(*a),fn(*b)
        if da<=0:left.append(a)
        if da>=0:right.append(a)
        if da*db<0:
            t=da/(da-db)
            cross=tuple(x+t*(y-x) for x,y in zip(a,b))
            left.append(cross)
            right.append(cross)
    return left,right


def chevron(p,plane,lo,hi,z0,z1,key,shift=0.,side=False):
    # On the doors the motif is continuous when closed. Translate each
    # section with its leaf for the fully open transfer configuration.
    def face(col,poly):
        if len(poly)<3:return
        verts=[(-u,plane,z) if side else (plane,u+shift,z) for u,z in poly]
        p.geo(col,verts,[tuple(range(len(poly)))],key)
    middle=33.
    for a,b,sign in ((z0,min(z1,middle),-1),(max(z0,middle),z1,1)):
        if a>=b:continue
        poly=[(lo,a),(hi,a),(hi,b),(lo,b)]
        if side:
            low,high=split(poly,lambda u,z:u-9.+.36*sign*(z-middle))
            face('pif_deep',low)
            face('pif_ivory',high)
        else:
            fields=((-10.35,'pif_ivory'),(-8.38,'pif_pale'),(5.,'pif_blue'))
            if a>=55.6:
                fields=((-8.38,'pif_ivory'),(5.,'pif_blue'))
            for offset,col in fields:
                region,poly=split(poly,lambda u,z:u-.4*sign*(z-middle)-offset)
                face(col,region)
            face('pif_deep',poly)


def sliding_leaf(detail,index,sign):
    rear=index==7
    width=10. if rear else 15. if index==0 else 7.
    lo,hi=(0.,10.) if rear else SEAMS[index:index+2]
    offset=0. if rear else sign*width/2
    x=-18.16 if rear else 18.13
    y=offset+sign*width/2
    tag='FLP.D'+str(index+1)+('L' if sign<0 else 'R')
    p=Upright(tag,'First Pad · PIF sliding leaf',detail,foundation(fp.HALL),PIF_SOURCES)
    y0,y1=y-width/2,y+width/2
    vertices=[(x+depth,u,z) for z in (lo,hi) for depth,u in
              ((-.25,y0),(.25,y0),(.25,y1),(-.25,y1))]
    faces=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(2,3,7,6),(3,0,4,7)]
    if rear:
        faces.append((1,2,6,5))
    p.geo('pif_deep',vertices,faces,'leaf')
    if not rear:
        chevron(p,x+.25,y0-offset,y1-offset,lo,hi,'leaf',offset)
        if detail:
            for z in (lo+.085,hi-.085):
                p.box('pif_blue',(x+.31,y,z),(.125,width-.024,.17),layer='seal')
            for q in (-1,1):
                p.box('pif_deep',(x+.322,y+q*(width*.5-.062),(lo+hi)*.5),
                      (.154,.124,hi-lo-.35),layer='seal')
    return p


def tower_stair(p):
    # F09 P7–9. Resolve the open silhouette between flights. The extra
    # landings at the roof are inferred from the exposed return on P8.
    x=15.4
    for y in (-17.35,-12.23):
        for dx in (-1.66,1.66):
            p.box('pif_ivory',(x+dx,y,34.375),(.54,.62,68.75),layer='stair')
    levels=(0.,*FLOORS,57.,61.,65.,68.75)
    for z0,z1 in zip(levels,levels[1:]):
        p.box('pif_ivory',(x,-14.79,z1-.223),(3.82,5.72,.446),layer='stair')
        mid=(z0+z1)*.5
        p.box('pif_ivory',(x,-16.57,mid-.14),(3.48,1.34,.28),layer='stair')
        if z1<=12 and not p.detail:continue
        for d in (-1,1):
            a,b=(z0,mid) if d<0 else (z1,mid)
            x0=x+d*.72
            p.beam('pif_haze',(x0,-12.77,a-.1),(x0,-16.05,b-.1),1.36,.25,layer='stair')
            if p.detail:
                for h in (.57,1.05):
                    p.beam('pif_steel',(x0+d*.64,-12.77,a+h),(x0+d*.64,-16.05,b+h),
                           .046,.046,layer='stair')
                for j in range(4):
                    p.box('pif_steel',(x0+d*.64,-12.77-3.28*j/3,a+(b-a)*j/3+.51),
                          (.048,.048,1.08),layer='stair')
    p.box('pif_ivory',(x,-14.79,68.24),(3.94,5.76,1.02),layer='stair')
    p.rod('pif_steel',(x,-16.32,68.6),(x,-16.32,72.1),.09,.065,n=6,layer='stair')


def annexes(p):
    for sign,edge in ((1,18.),(-1,-12.)):
        # The lower service wings have staggered roof lines and ventilation
        # openings. Their rear extents remain obscured in the photo set.
        y=edge+sign*4.65
        p.box('pif_ivory',(-1.83,y,6.45),(31.3,9.3,12.9),layer='wing')
        for x,w,h in ((-12.,9.,13.9),(3.,7.4,14.8)):
            p.box('pif_ivory',(x,y,12.91+.5*(h-12.91)),(w,8.7,h-12.91),layer='wing')
        for i in range(9):
            x=-15.6+i*3.45
            for j in range(3):
                if (i+3*j)%7==4:continue
                z=2.8+3.86*j
                p.box('pif_window',(x,y+4.65*sign,z),(1.32,.085,1.06),layer='wing')
        for u in (1.4,4.25,7.15):
            for j in range(3):
                p.box('pif_window',(13.86,edge+sign*u,9.+j*1.59),
                      (.12,.72,1.05),layer='wing')
        if p.detail:
            for z in (4.1,8.45,12.91):
                p.box('pif_haze',(-1.83,y+4.73*sign,z),(31.46,.38,.28),layer='wing')
            for i in range(5):
                p.box('pif_ivory',(-14.1+2.9*i,y+4.65*sign,1.36),(2.84,.24,2.72),layer='wing')
    # Motor bay canopy on the north side.
    for x in (-12.,2.):
        for y in (28.3,34.2):
            p.box('pif_ivory',(x,y,4.2),(.85,.85,8.4),layer='wing')
    p.box('pif_ivory',(-5.,30.78,8.5),(16.6,7.85,.68),layer='wing')


def pif(detail):
    p=Upright('FLP.PIF','PSLV integration facility · estimated',detail,foundation(fp.HALL),PIF_SOURCES)
    # Seven front pairs, one at the back. The side walls are 35 m deep.
    # Origin is the transporter centre, offset from the body centre.
    for y in (-11.72,17.72):
        p.box('pif_ivory' if y<0 else 'pif_deep',(0,y,33.25),(35.,.56,66.5),layer='wall')
    p.box('pif_haze',(0,3.,66.1),(34.98,28.88,.8),layer='wall')
    for x,w,h in ((17.22,7.5,8.),(-17.22,6.,10.)):
        for start,end,mat in ((-12.,-w,'pif_ivory'),(w,18.,'pif_deep')):
            p.box(mat,(x,(start+end)*.5,h*.5),(.56,end-start,h),layer='wall')
    p.box('pif_ivory',(-17.22,3.,38.25),(.56,29.04,56.5),layer='wall')
    for start,end,mat in ((-12.,-3.5,'pif_ivory'),(3.5,18.,'pif_deep')):
        p.box(mat,(17.22,(start+end)*.5,31.8),(.56,end-start,47.6),layer='wall')
    p.box('pif_ivory',(17.22,3.,61.05),(.56,30.,10.9),layer='wall')
    chevron(p,17.529,-12.,18.,55.6,66.5,'colour')
    chevron(p,17.529,-12.,-3.5,8.,55.6,'colour')
    chevron(p,17.529,3.5,18.,8.,55.6,'colour')
    chevron(p,18.03,-17.5,17.5,12.,66.5,'colour',side=True)
    p.box('pif_blue',(18.31,3.,56.38),(1.71,30.24,1.56),layer='lintel')
    p.box('pif_pale',(19.19,3.,56.91),(.11,30.32,.16),layer='lintel')

    # Actual F03 slab levels. Retain the clear vehicle volume between
    # side galleries. Exposed structural columns mark the bay depth.
    for y in (-6.7,6.7):
        for x in (-14.5,-7.,0.,7.,14.5):
            p.box('pif_haze',(x,y,36.9),(.68,.63,57.8),layer='floors')
    for z in FLOORS:
        if z>=8:
            for y,span in [(-9.2,5.18),(11.95,10.85)]:
                p.box('pif_haze',(0,y,z-.21),(33.82,span,.42),layer='floors')
        for y in (-10.5,10.5):
            p.box('pif_haze',(0,y,z+.06),(33.7,.61,.46),layer='floors')
        if z>10:
            p.box('pif_ivory',(-14.1,0,z-.23),(1.1,13.66,.46),layer='floors')
            p.box('pif_haze',(-15.5,0,z-.18),(2.,13.45,.36),layer='floors')
            for side in (-1,1):
                p.box('lamp',(-13.43,side*1.68,z-.58),(.25,.76,.18),layer='lamps')
                if detail:
                    p.box('pif_steel',(-13.56,side*1.68,z-.39),(.37,.94,.12),layer='floors')
                    p.box('pif_steel',(-13.37,side*3.25,z+.92),(.07,6.44,.075),layer='floors')
        if detail and z>=8:
            for y in (-6.65,6.65):
                for h in (.46,1.05):
                    p.box('pif_steel',(0,y,z+h),(33.78,.074,.066),layer='floors')
                for x in range(-15,16,5):
                    p.box('pif_steel',(x,y,z+.53),(.077,.077,1.06),layer='floors')
        if z>12:
            for x in (10.92,15.1,-10.9,-14.3):
                p.box('pif_window',(x,18.07,z+1.32),(1.08,.098,1.06),layer='wing')
    p.box('pif_ivory',(-13.88,0,37.91),(.96,.91,55.38),layer='floors')
    # Lower stair room and the alternating ventilation grilles by the gate.
    p.box('pif_ivory',(16.96,-15.45,5.97),(.87,6.92,11.94),layer='wing')
    for s in (-1,1):
        for k in range(3):
            y=(18. if s>0 else -18.4)+s*2.37
            p.box('pif_haze',(14.26,y,8.63+1.82*k),(.8,4.72,.2),layer='wing')
    tower_stair(p)
    annexes(p)
    for i in range(7):
        y=-11.5+4.84*i
        for x in (-16.65,16.65):
            p.rod('pif_steel',(x,y,66.4),(x,y,69.72),.071,.035,n=5,layer='crown')
            if detail:
                for sign in (-1,1):
                    p.beam('pif_steel',(x,y+.4*sign,66.5),(x,y,69.5),.045,layer='crown')
                if i<6:
                    for z in (67.1,68.4,69.32):
                        p.beam('pif_steel',(x,y,z),(x,y+4.84,z),.028,layer='crown')
    return [p]+[sliding_leaf(detail,k,s) for k in range(8) for s in (-1,1)]


def first_pad(detail):
    return [road(detail),*pif(detail)]
