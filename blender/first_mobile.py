"""Original First Launch Pad mobile enclosure in the transfer configuration.

The blue walls start at X=0, with X along the straight towards the parking
end. See research/first-pad.md for evidence, assumptions and other states.
This is an empty infrastructure model. No second mission is running.
"""
from math import ceil
from mathutils import Vector
from geometry import FINISH
from first_pad import Upright,foundation,fp

EVIDENCE=['F01','F02','F05','F09','F10','F11','F19','F20','F21','synthetic']
FINISH.update({
    'mst_sky':('8baaca',.15,.63),
    'mst_sheet':('9fbdd6',.19,.62),
    'mst_trim':('667d94',.23,.56),
    'mst_sill':('374a60',.13,.68),
    'mst_band':('48435a',.12,.61),
    'mst_fern':('66825c',.18,.6),
    'mst_leaf':('97aa7a',.14,.56),
    'mst_inner':('363742',.19,.68),
    'mst_rear':('878b86',.19,.7),
    'mst_shadow':('273335',.19,.66),
    'mst_deck':('8a928c',.22,.57),
    'mst_drive':('b63f20',.31,.48),
    'mst_orange':('cd772d',.18,.53),
    'mst_worn':('a1937e',.02,.94),
    'mst_way':('5c5b59',.01,.96),
    'mst_sand':('a27951',0.,.97),
    'mst_kerb':('62745c',.01,.91),
})

EDGE=12.65
SLOT=3.35
LEVEL=18.65
SEAM=6.45
LINTEL=LEVEL+6*SEAM
DEPTH=20.2
EAVE=73.0
RIDGE=76.25
TRACK=9.55
RAIL=.16
RADIUS=.48
BOGIES=((-5.95,4),(0.1,4),(13.8,4),(19.85,4))


def block(p,mat,x,y,z,dx,dy,dz,layer):
    p.box(mat,(x,y,z),(dx,dy,dz),layer=layer)


def railings(p,a,b,h,layer='railings',mat='mst_leaf'):
    x,y=a
    u,v=b
    count=max(1,ceil(((x-u)**2+(y-v)**2)**.5/2.1))
    for z in (h+.48,h+1.04) if p.detail else (h+1.,):
        p.beam(mat,(x,y,z),(u,v,z),.052,layer=layer)
    for i in range(count+1):
        t=i/count
        block(p,mat,x+(u-x)*t,y+(v-y)*t,h+.52,.052,.052,1.04,layer)


class Grade(Upright):
    def geo(self,mat,verts,faces,layer=None):
        # The tangent plane misses the ground by >4 mm at the parking
        # end. Retain a single root and follow the same sphere as the road.
        super().geo(mat,[(x,y,z-(x*x+y*y)/(2*6378136.6)) for x,y,z in verts],faces,layer)


def spur(detail):
    """F21 images 23–26. Launch end and estimated parking spur."""
    p=Grade('FLP.Spur','First Pad · service rails, estimated',detail,foundation(fp.FACE),EVIDENCE)
    end=fp.PARK-fp.FACE+28.
    def strip(x0,x1,y0,y1,z,material,layer='apron',depth=.21):
        count=max(1,ceil((x1-x0)/12))
        step=(x1-x0)/count
        for i in range(count):
            block(p,material,x0+(i+.5)*step,(y0+y1)/2,z-depth/2,
                  step,abs(y1-y0),depth,layer)
    # Two complete rails cross the open duct on bridge beams. The
    # approach pavement stops separately on the near side.
    strip(-29,5.90,-31,31,.015,'mst_worn')
    strip(13.70,41,-33.,33.,.015,'mst_worn')
    for s in (-1,1):
        strip(5.90,13.70,s*27.,s*31.,.015,'mst_worn')
    strip(41,end,-13.4,13.4,.018,'mst_worn')
    strip(27.,end,-8.16,8.16,.042,'mst_way')
    for s in (-1,1):
        y=s*TRACK
        strip(-19.,end,y-.79,y+.79,.078,'pif_joint','bed')
        strip(-19.,end,y-.6,y+.6,.092,'pif_haze','bed')
        strip(-19.,end,y-.15,y+.15,.107,'deck','bed')
        strip(-19.,end,y-.061,y+.061,.136,'pif_steel','web',.029)
        strip(-19.,end,y-.092,y+.092,RAIL,'pif_steel','head',.024)
        strip(32.,end,12.82*s,13.24*s,.21,'mst_kerb','edge',.27)
        strip(38.,end,13.5*s,15.4*s,.014,'mst_sand','edge')
        for x in (-18.72,end-.5):
            block(p,'mst_fern',x,y,.66,.6,1.14,1.,'stops')
            block(p,'pif_ivory',x,y,1.19,.71,1.15,.06,'stops')
        for x in range(37,int(end),12):
            strip(x,x+.043,8.27*s,12.82*s,.035,'pif_joint','edge',.011)
        if detail:
            for x in range(-17,52):
                for a in (-.22,.22):
                    block(p,'pif_joint',x,y+a,.112,.18,.12,.04,'clips')
    return p


def wheels(p,s):
    # F02 confirms total wheel count. Axle pitch, grouping, visible
    # shrouds and drive units estimated from the F11 and F21 approaches.
    y=s*TRACK
    h=RAIL+RADIUS
    for start,count in BOGIES:
        middle=start+(count-1)*.66
        for i in range(count):
            x=start+i*1.32
            p.rod('pif_steel',(x,y-.215,h),(x,y+.215,h),RADIUS,n=24 if p.detail else 12,layer='wheel')
            for d in (-1,1):
                p.rod('mst_drive',(x,y+d*.22,h),(x,y+d*.54,h),.34,n=10,layer='bearings')
                if p.detail:
                    p.rod('pif_steel',(x,y+d*.54,h),(x,y+d*.61,h),.174,n=10,layer='bearings')
        for side in (-.51,.51):
            block(p,'mst_drive',middle,y+side,1.24,5.06,.21,.72,'carriage')
        block(p,'mst_drive',middle,y,1.75,5.16,1.28,.43,'carriage')
        block(p,'mst_fern',middle,y,2.31,3.36,1.46,.64,'carriage')
        block(p,'mst_shadow',middle,y,2.04,2.91,1.11,.14,'carriage')
        if p.detail:
            for x in (middle-1.32,middle+1.32):
                p.rod('mst_drive',(x,y+.69*s,1.28),(x,y+1.31*s,1.28),.33,n=12,layer='motors')
                block(p,'pif_steel',x,y+1.33*s,1.28,.49,.08,.39,'motors')
    block(p,'mst_fern',8.86,y,2.98,31.06,2.1,.71,'lower')
    for x in (-6.46,24.25):
        block(p,'mst_drive',x,y,1.06,.35,1.31,1.78,'carriage')
        block(p,'pif_ivory',x,y,.4,.53,2.05,.28,'carriage')

def side_frame(p,s):
    y=TRACK*s
    lo,hi=(TRACK-2.45)*s,(TRACK+2.45)*s
    # Open first three levels, with a platform below the shutters.
    for x in (-5.96,.45,7.1,13.65,19.8,23.73):
        for v in (lo,hi):
            p.beam('mst_fern',(x,v,3.16),(x,v,16.33),.355,layer='columns')
        for a,b,cross in ((3.24,6.14,True),(6.14,11.28,False),(11.28,16.12,True)):
            p.beam('mst_leaf',(x,lo,a),(x,hi if cross else y,b),.26,layer='columns')
            p.beam('mst_leaf',(x,hi,a),(x,lo if cross else y,b),.26,layer='columns')
            p.beam('mst_fern',(x,lo,b),(x,hi,b),.33,layer='columns')
        for v in (lo,hi):
            p.beam('mst_fern',(x,v,3.18),(x,y,3.03),.44,layer='columns')
    for z in (6.14,11.28,16.12):
        block(p,'mst_fern',8.8,y,z,30.37,5.3,.33,'lower')
        block(p,'mst_deck',8.8,y,z+.18,30.46,5.4,.07,'platforms')
        if p.detail or z>15.:
            railings(p,(-6.41,y-2.67),(-6.41,y+2.67),z+.22)
    for x0,x1 in ((-5.96,.45),(19.8,23.73)):
        for z0,z1 in ((3.39,6.14),(6.14,11.28),(11.28,16.12)):
            for a,b in ((x0,x1),(x1,x0)):
                p.beam('mst_fern',(a,hi,z0),(b,hi,z1),.17,layer='lower')
    # Outer stairs and short escape landings are assumed where obscured.
    for x in (-2.1,21.96):
        v=s*13.65
        for h in (3.4,6.34):
            block(p,'mst_deck',x,v,h,4.5,3.34,.15,'landings')
            railings(p,(x-2.15,v+1.55*s),(x+2.15,v+1.55*s),h+.08)
            railings(p,(x-2.18,v+1.55*s),(x-2.18,v-1.55*s),h+.08)
            for d in (-1.,1.):
                p.beam('mst_fern',(x+d*1.9,v-2.2*s,h-2.52),(x+d*1.9,v+1.55*s,h),.14,layer='lower')
        if not p.detail:
            continue
        for i in range(17):
            block(p,'mst_deck',x-2.24+i*.256,v+.65*s,.19+i*.196,.27,1.12,.088,'landings')
        for d in (.07,1.26):
            p.beam('mst_fern',(x-2.21,v+d*s,1.2),(x+2.1,v+d*s,4.4),.071,layer='lower')


def shutters(p,s):
    w=EDGE-SLOT
    y=s*(SLOT+w/2)
    for i in range(6):
        h=LEVEL+SEAM*i
        block(p,'mst_sheet' if i%3 else 'mst_sky',.148,y,h+SEAM/2,.296,w,SEAM,'shutter')
        block(p,'mst_sill',-.041,y,h+.054,.16,w+.16,.108,'slots')
        block(p,'mst_sheet',-.082,y,h+.165,.22,w+.13,.122,'slots')
        block(p,'mst_trim',-.035,s*(SLOT+.047),h+SEAM/2,.16,.094,SEAM,'slots')
        block(p,'mst_trim',-.022,s*(EDGE-.065),h+SEAM/2,.103,.13,SEAM,'slots')
        if p.detail:
            for j in range(1,24):
                block(p,'mst_sheet',-.015,s*(SLOT+w*j/24.),h+SEAM/2,.034,.043,SEAM-.32,'ribs')
            for offset in (2.1,4.3,5.4):
                block(p,'mst_trim',-.02,y,h+offset,.039,w-.11,.03,'ribs')
        # Shelf and guides between the moving leaves and the inner rooms.
        block(p,'mst_sill',.81,y,h+.12,1.11,w,.24,'inner')
        for m in (0,1):
            block(p,'mst_trim',1.38,s*(SLOT+.18+m*.4),h+SEAM/2,.18,.16,SEAM,'guides')
    # Narrower throat plates and exposed hinges beneath the main door.
    block(p,'mst_sill',-.11,y,LINTEL-.05,.34,w+.43,.22,'slots')
    block(p,'mst_sky',-.48,5.43*s,12.21,1.1,2.19,11.24,'folded')
    block(p,'mst_trim',-1.,6.42*s,12.03,.38,.28,11.62,'folded')
    for h in (6.7,12.2,17.6):
        block(p,'mst_fern',-.64,5.45*s,h,1.27,2.1,.22,'folded')
    x=-3.26
    p.beam('mst_fern',(.2,6.85*s,6.56),(-5.9,6.85*s,6.56),.31,layer='lower')
    p.beam('mst_fern',(.2,6.85*s,18.55),(-5.9,6.85*s,18.55),.31,layer='lower')
    block(p,'mst_sky',x,6.81*s,12.49,5.67,.2,11.92,'folded')
    block(p,'mst_fern',-6.05,6.81*s,12.49,.18,.39,12.1,'folded')
    if p.detail:
        for z in (7.13,9.51,11.89,14.27,16.65,18.4):
            p.beam('mst_fern',(-6.,6.81*s,z),(-.41,6.81*s,z),.12,layer='lower')


def skin(p,s):
    y=(EDGE-.19)*s
    # Preserve the dark horizontal bands and irregular grouped window pattern.
    boundaries=(2.97,10.1,11.72,16.44,18.,56.86,58.36,61.32,62.8,EAVE)
    for j,(z,z1) in enumerate(zip(boundaries,boundaries[1:])):
        block(p,'mst_sky' if j%2==0 else 'mst_band',DEPTH/2+.16,y,(z+z1)/2,
              DEPTH-.32,.38,z1-z,'side')
    for i in range(1,31):
        z=3.+70.*i/31.
        if p.detail or i%2==0:
            block(p,'mst_trim',DEPTH/2+.16,EDGE*s,z,DEPTH-.32,.108,.065,'flashing')
    for i in range(17):
        z=6.32+3.87*i
        for j in (0,1,2):
            if j!=1 and (i%4 or i>13):
                continue
            x=8.53+j*2.72
            block(p,'mst_sheet',x,(EDGE+.055)*s,z,1.19,.14,1.55,'windows')
            block(p,'mst_sill',x,(EDGE+.106)*s,z,1.01,.106,1.31,'windows')
            if p.detail:
                for h in ([-.31,0,.31] if i%4==0 else [.34]):
                    block(p,'mst_trim',x,(EDGE+.177)*s,z+h,1.04,.069,.085,'windows')
    block(p,'mst_trim',DEPTH-.31,s*EDGE*.5,37.9,.62,EDGE,70.2,'back')
    rear(p,s)
    if p.detail:
        for i in range(7):
            x=2.05+2.69*i
            p.beam('mst_fern',(x,EDGE*s,5.46),(x,(EDGE+1.09)*s,3.15),.1,layer='lower')
        block(p,'pif_steel',10.,(EDGE+.91)*s,2.72,19.,.18,.16,'drain')


def rear(p,s):
    # F21/23 and /24 reveal the inner rear wall and repeated V frames
    # through the front opening. Remain behind the fixed service risers.
    x=19.415
    lo,hi=3.12,56.41
    block(p,'mst_inner',19.545,s*4.10,(lo+hi)/2,.058,8.20,hi-lo,'crosswall')
    for side in (0.09,3.63,7.26):
        block(p,'mst_rear',x,s*side,(lo+hi)/2,.18,.18,hi-lo,'crosswall')
    levels=(3.22,7.98,12.8,15.18,18.8,22.,25.2,28.4,31.7,
            35.,38.2,41.4,44.6,49.2,54.3,56.32)
    for i,(a,b) in enumerate(zip(levels,levels[1:])):
        block(p,'mst_rear',x-.025,3.63*s,a,.22,7.27,.26,'crosswall')
        u,v=(a,b) if i==0 else (b,a)
        for p0,p1 in ((0.,3.63),(7.26,3.63)):
            p.beam('mst_rear',(x,s*p0,u+.08),(x,s*p1,v-.08),.195,layer='crosswall')
        if p.detail:
            block(p,'mst_shadow',x-.101,3.63*s,a-.18,.06,7.26,.11,'crosswall')
            if i in (10,11,12):
                block(p,'mst_sheet',x-.03,s*1.25,a+1.35,.11,.60,.70,'crosswall')


def galleries(p,s):
    # Closest C60 transfer views show a clear central lane and the
    # access galleries folded back to either side. Depths are inferred.
    for i,z in enumerate((6.7,11.3,15.2,18.8,22.,25.2,28.4,31.7,
                          35.,38.2,41.4,44.6,47.8,51.1,54.3,57.4)):
        low=6.27 if i<=3 else 4.7
        inner=low*s
        span=11.95-low
        v=s*(11.95+low)/2
        block(p,'mst_sill',10.18,v,z-.26,17.21,span,.43,'inner')
        block(p,'mst_deck',10.18,v,z,17.19,span,.123,'inner')
        block(p,'mst_deck',10.16,s*(low+.14),z+1.15,12.19,.28,2.25,'platforms')
        if p.detail or i%2==0:
            for d in (-1,1):
                x=10.16+d*3.04
                p.beam('mst_shadow',(x-3.,inner,z+.07),(x+3.,inner,z+2.18),.14,layer='inner')
                p.beam('mst_shadow',(x+3.,inner,z+.07),(x-3.,inner,z+2.18),.14,layer='inner')
                block(p,'mst_drive',x,inner,z+.19,1.,.51,.47,'actuators')
        if p.detail:
            railings(p,(1.56,inner),(1.56,11.95*s),z+.1,'interiorRail','mst_drive')
    for x in (1.73,5.92,14.35,18.62):
        for off in (6.6,11.85):
            block(p,'mst_deck',x,s*off,33.19,.34,.37,60.,'inner')

def roof(p):
    # Original gable and sheathing. Height datum at ridge, independent
    # of the greengrey maintenance frame that stands over the low eaves.
    block(p,'mst_sky',DEPTH*.5,0,EAVE-.29,DEPTH,2*EDGE,.58,'roof')
    for s in (-1,1):
        for x in (0.,DEPTH-.3):
            yz=((0.,EAVE-.26),(EDGE*s,EAVE-.26),(EDGE*s,EAVE),(0.,RIDGE))
            if s<0:
                yz=tuple(reversed(yz))
            p.geo('mst_sky',[(x+dx,y,z) for dx in (0.,.3) for y,z in yz],
                  [(3,2,1,0),(4,5,6,7)]+[(j,(j+1)%4,(j+1)%4+4,j+4) for j in range(4)],'roof')
        a,b=(0.,0.,RIDGE-.17),(0.,s*EDGE,EAVE-.17)
        p.beam('mst_trim',a,b,.29,layer='roof')
        p.geo('mst_trim',[(x,y,z) for x in (0.,DEPTH) for _,y,z in (a,b)],
              [(0,2,3,1) if s>0 else (0,1,3,2)],'roof')
        # The upper hoist cover and its vertical guides.
        block(p,'mst_sky',.16,9.63*s,(EAVE+LINTEL)/2,.32,6.04,EAVE-LINTEL,'crown')
        block(p,'mst_sheet',.09,s*3.286,70.91,.19,6.57,6.37,'crown')
        block(p,'mst_sill',.21,s*6.77,69.17,.56,.37,9.97,'crown')
        for h in (67.67,69.8,71.98,74.1):
            block(p,'mst_trim',-.07,s*3.1,h,.13,6.2,.076,'crown')
        block(p,'mst_trim',10.,s*6.29,73.08,20.04,.2,.36,'crown')
        for x in (-1.58,DEPTH+1.39):
            p.beam('mst_fern',(x,0,76.08),(x,s*13.33,76.08),.177,layer='screen')
            p.beam('mst_fern',(x,s*13.33,76.08),(x,s*12.72,72.97),.148,layer='screen')
            for h in (73.34,75.02):
                p.beam('mst_fern',(x,s*6.98,h),(x,s*13.,h),.133,layer='screen')
            for v in (7.05,9.9,12.47):
                p.beam('mst_fern',(x,s*v,76.),(x,s*v,73.),.137,layer='screen')
            for v in (7.,10.):
                p.beam('mst_fern',(x,s*v,75.),(x,s*(v+2.54),76.),.096,layer='screen')
        for v in (7.05,12.47):
            p.beam('mst_fern',(-1.58,s*v,76.08),(DEPTH+1.39,s*v,76.08),.177,layer='screen')
        for x in (0.,6.,14.,20.):
            p.beam('mst_fern',(x,s*12.47,76.),(x,s*12.47,72.9),.144,layer='screen')
    block(p,'mst_shadow',10.,0.,67.54,19.92,13.89,.32,'crown')
    block(p,'mst_orange',5.5,0.,61.8,1.54,21.,1.41,'hoist')
    block(p,'mst_drive',5.47,0.,62.96,1.79,4.54,1.32,'hoist')
    for y in (-8.66,8.66):
        block(p,'mst_orange',5.36,y,62.96,2.1,2.02,.89,'hoist')


def gantry(p):
    # F11/1, /2 and /14. Triangular carriage clears the central throat.
    for s in (-1,1):
        for x in (-6.,-.68):
            def chord(a,b,w=.23,finish='mst_leaf'):
                p.beam(finish,(x,s*a[0],a[1]),(x,s*b[0],b[1]),w,layer='gantry')
            chord((0,66.39),(8.48,66.39),.27)
            chord((0,62.76),(2.33,62.76))
            chord((2.33,62.76),(4.39,61.13))
            chord((4.39,61.13),(8.54,61.13))
            for v in (4.44,6.35,8.36):
                chord((v,61.2),(v,66.39))
            for a,b in ((4.44,6.35),(6.35,8.36)):
                for h in (61.2,63.76):
                    chord((a,h),(b,h+2.5),.134)
                    chord((b,h),(a,h+2.5),.134)
                    chord((a,h),(b,h),.165,'mst_fern')
            chord((0.,62.76),(0.,66.36),.124)
            chord((0.,66.36),(2.33,62.76),.216)
            chord((2.33,62.76),(4.44,66.36),.27)
            chord((8.43,66.32),(11.5,57.43),.28)
            chord((11.5,57.43),(6.67,57.43),.24)
            chord((6.67,57.43),(6.67,61.18),.26)
            chord((6.67,57.43),(8.43,61.18),.224)
            chord((6.67,61.18),(10.51,57.48),.176)
        for v in (6.63,8.39):
            for z in (61.13,66.39):
                p.beam('mst_fern',(-6.,s*v,z),(.25,s*v,z),.24,layer='gantry')
            for a,b in ((-6.,-3.3),(-3.3,-.68)):
                p.beam('mst_leaf',(a,s*v,61.13),(b,s*v,66.39),.195,layer='gantry')
                p.beam('mst_leaf',(b,s*v,61.13),(a,s*v,66.39),.195,layer='gantry')
            p.beam('mst_fern',(-3.3,s*v,61.13),(-3.3,s*v,66.39),.18,layer='gantry')
        block(p,'mst_sill',-2.98,s*9.04,57.46,6.41,5.3,.32,'shelf')
        block(p,'mst_sky',-2.47,s*4.77,59.21,4.27,1.02,3.5,'folded')
        railings(p,(-6.,4.44*s),(-6.,8.43*s),66.48)


def service_tower(detail):
    p=Upright('FLP.MST','First Pad · mobile service tower, estimated',
              detail,foundation(fp.FACE),EVIDENCE)
    for sign in (-1,1):
        wheels(p,sign)
        side_frame(p,sign)
        shutters(p,sign)
        skin(p,sign)
        galleries(p,sign)
    roof(p)
    gantry(p)
    # An alternate still for the empty inspection. Use the exact same
    # surveyed rail basis as the long straight, including spherical drop.
    run=fp.RETRACTED-fp.FACE
    point=Vector(p.origin)+p.orientation@Vector((run,0.,-run*run/(2*6378136.6)))
    p.socket('Park',point)
    p.sockets['Park']=[a+b for a,b in zip(p.pivot,p.nodes[-1].location)]
    return p
