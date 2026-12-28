"""SVAB approach levels, real and estimated dimensions in research/pad.md.

Generate in the vehicle frame at rail level. The independent sightline and
mechanism checks can consume the very same faces without running Blender.
"""
from collections import defaultdict
from math import cos, sin, pi, hypot, ceil

LEVELS=(12.5,25.35,31.90,38.75,50.5,62.5)
HINGE=-6.85
WEST=20.35
WEST_LEVELS=(12.5,25.35,37.5,46.85,55.,65.)
PIVOT=7.55
EAST_GUIDES=(-7.66,7.66)
WEST_GUIDES=(-11.81,-8.83,8.83,11.81)
# Portal setback in metres from track centre, inferred from G05. The
# height limits and number of guides are from R07, not their setback.
WEST_TRACK=24.35
PINS={'AP2.E':(0.,HINGE,LEVELS[1]),'AP2.A':(-PIVOT,WEST,LEVELS[1]),
      'AP2.B':(PIVOT,WEST,LEVELS[1])}


def cross(a,b):
    x,y,z=a
    u,v,w=b
    return y*w-z*v,z*u-x*w,x*v-y*u


def basis(a,b):
    d=tuple(q-p for p,q in zip(a,b))
    u=cross(d,(1,0,0) if abs(d[0])<.8*hypot(*d) else (0,1,0))
    return [tuple(c/hypot(*v) for c in v) for v in (u,cross(d,u))]


BOX=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
SQUARE=[(-1,-1),(1,-1),(1,1),(-1,1)]


class Forms:
    def __init__(self,detail):
        self.detail=detail
        self.layers=defaultdict(lambda:([],[]))

    def add(self,layer,mat,pts,polys=BOX):
        vertices,faces=self.layers[layer,mat]
        first=len(vertices)
        vertices.extend(pts)
        faces.extend(tuple(first+i for i in face) for face in polys)

    def box(self,layer,mat,x,y,z,w,d,h):
        self.add(layer,mat,[(x+i*w*.5,y+j*d*.5,z+k*h*.5)
                            for k in (-1,1) for i,j in SQUARE])

    def beam(self,layer,mat,a,b,d):
        u,v=basis(a,b)
        self.add(layer,mat,[tuple(t+.5*d*(i*h+j*k) for t,h,k in zip(p,u,v))
                            for p in (a,b) for i,j in SQUARE])

    def pin(self,layer,mat,a,b,r):
        u,v=basis(a,b)
        n=16 if self.detail else 8
        pts=[tuple(t+r*(cos(w)*h+sin(w)*k) for t,h,k in zip(p,u,v))
             for p in (a,b) for w in (2*j*pi/n for j in range(n))]
        self.add(layer,mat,pts,[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)]+[
            tuple(reversed(range(n))),tuple(range(n,n+n))])

    def rail(self,layer,a,b,h=.98):
        x,y,z=a
        u,v,w=b
        count=max(1,ceil(hypot(u-x,v-y)/(1.67 if self.detail else 3.5)))
        for i in range(count+1):
            f=i/count
            self.box(layer,'guard',x+f*(u-x),y+f*(v-y),z+h*.5,.049,.049,h)
        for t in (.51,h) if self.detail else (h,):
            self.beam(layer,'guard',(x,y,z+t),(u,v,w+t),.055)
        if self.detail:
            self.beam(layer,'oxide',(x,y,z+.036),(u,v,w+.036),.074)

    def combine(self,other,transform):
        for (layer,mat),(pts,faces) in other.layers.items():
            self.add(layer,mat,[transform(*p) for p in pts],faces)

    def emit(self,p,x=0.):
        for (layer,mat),(pts,faces) in self.layers.items():
            p.geo(mat,[(u+x,v,w) for u,v,w in pts],faces,layer)

    def triangles(self):
        for (layer,_),(pts,faces) in self.layers.items():
            for face in faces:
                a=pts[face[0]]
                for j in range(1,len(face)-1):
                    yield layer,(a,pts[face[j]],pts[face[j+1]])


def guides(p):
    # R07 8.1 and 9.3. Two I guides on the east side. Two pairs of
    # channels for the separate swinging platforms on the west side.
    for s,columns in ((-1,EAST_GUIDES),(1,WEST_GUIDES)):
        y=-10.98 if s<0 else WEST_TRACK
        for x in columns:
            p.box('portal-wall','limewash',x,y+s*1.10,40.5,1.04,1.26,81.)
            p.box('column','portal',x,y,41.5,.66,.68,65.)
            if p.detail:
                for t in (-1,1):
                    p.box('column','truss',x+t*.306,y,41.5,.09,.91,65.)
                for h in range(10,74,2):
                    p.box('column','deck',x,y+s*.45,h,.62,.51,.175)
            p.box('column','alloy',x,y-s*.356,41.5,.202,.054,65.)
        heights=LEVELS if s<0 else WEST_LEVELS
        for i,h in enumerate(heights):
            for x in columns:
                p.box('winch','deck',x,y-s*.67,h+.3,.85,.68,2.76)
                p.box('winch','truss',x,y-s*1.1,h+.43,.692,.23,2.4)
                if p.detail:
                    for w in (h-.69,h+1.23):
                        p.pin('winch','alloy',(x-.51,y-s*.64,w),(x+.51,y-s*.64,w),.189)
                    p.pin('winch','cable',(x+.112,y-s*.65,h+1.34),
                          (x+.112,y-s*.65,(heights[i+1]-1.07) if i<5 else 73.),.023)


def east_gallery(p):
    # G05. Repeating light-coloured edges behind the folded leaves. Only
    # the visible spacing is constrained. The full length and count are
    # inferred, and the crosswalks serve those nominal levels that align.
    for x in (-26.,-18.4,-10.8,-3.2,4.4,12.,19.6,27.2,34.8,39.8):
        p.box('mezzanine','limewash',x,-13.84,38.,.73,.8,76.)
    for i in range(21):
        z=5.+3.5*i
        p.box('mezzanine','liner',6.65,-16.48,z-.195,66.82,5.97,.39)
        p.box('mezzanine','limewash',6.65,-13.47,z-.31,66.82,.35,.62)
        for h in ((.52,1.03) if p.detail else (1.03,)):
            p.box('balcony','guard',6.65,-13.49,z+h,66.81,.062,.064)
        p.box('balcony','oxide',6.65,-13.49,z+.074,66.81,.063,.148)
        for j in range(43 if p.detail else 20):
            x=-26.71+j*66.64/(42 if p.detail else 19)
            p.box('balcony','guard',x,-13.49,z+.52,.048,.049,1.05)
        for x in (-18.4,-3.2,12.,27.2):
            p.box('gallery-light','flood',x,-13.335,z-.44,.37,.316,.32)
            if p.detail:
                p.box('mezzanine','deck',x,-13.445,z-.43,.5,.26,.49)
                p.box('mezzanine','shade',x+2.95,-18.35,z+1.15,1.66,.16,2.3)
                p.box('mezzanine','leaf',x+4.21,-18.35,z+2.14,.56,.15,.54)
        if 1<i<20:
            for s in (-1,1):
                x=s*9.094
                p.box('landing','walkgreen',x,-12.29,z-.125,1.76,2.56,.246)
                p.box('landing','guard',x+s*.85,-12.29,z+.961,.065,2.47,.079)
                p.box('landing','guard',x+s*.85,-11.12,z+.49,.065,.069,.98)


def west_carriage(p,s,h):
    # R07 §§9.2, 9.5 and 9.6. Each guide carriage serves one swivel.
    # The carriage has a central opening and separate rear catwalk.
    def at(x,y,z):
        return s*x,y,h+z
    rear=WEST_TRACK-.31
    front=WEST+.46
    for z in (-1.31,-.22):
        for y in (front,rear):
            p.beam('carriage','truss',at(8.,y,z),at(12.57,y,z),.231)
        for x in (8.12,12.44):
            p.beam('carriage','truss',at(x,front,z),at(x,rear,z),.227)
    for x in (8.83,11.81):
        p.box('carriage','portal',*at(x,rear-.72,-.21),.81,1.43,2.75)
        p.beam('carriage','beam',at(x,front,-1.31),at(x,rear,-.22),.183)
        for z in (-1.12,.77):
            p.pin('carriage','gunmetal',at(x-.31,rear-.32,z),at(x+.31,rear-.32,z),.214)
            if p.detail:
                p.pin('carriage','alloy',at(x-.36,rear-.32,z),at(x+.36,rear-.32,z),.082)
    p.box('carriage','walkgreen',*at(10.32,(rear+front)/2,-.092),4.55,rear-front,.184)
    for x in (8.13,12.49):
        p.rail('carriage',at(x,front,0),at(x,rear,0))
    p.rail('carriage',at(9.18,front,0),at(12.43,front,0))
    landing=(rear+27.23)*.5
    span=27.23-rear
    p.box('landing','truss',*at(10.32,landing,-.32),1.69,span,.48)
    p.box('landing','walkgreen',*at(10.32,landing,-.064),1.75,span,.128)
    for x in (9.48,11.16):
        p.rail('landing',at(x,rear,0),at(x,27.17,0))
    if p.detail:
        p.rail('landing',at(9.52,rear+1.06,0),at(11.12,rear+1.06,0))
        p.box('carriage','deck',*at(9.48,front+.72,.34),.65,1.22,.68)
        for x in (9.35,9.61):
            p.pin('carriage','steel',at(x,front+.4,.67),at(x,front+1.,.67),.118)
            p.pin('carriage','cable',at(x,front+.4,.72),at(8.69,front+.7,1.22),.046)


def heads(p,h,back):
    # Reconstructed east hinge beam with three barrels, drive and lights.
    p.box('base','truss',0,-8.79,h-.76,15.98,3.74,1.146)
    p.box('base','walkgreen',0,-8.98,h-.093,16.1,3.8,.186)
    for x in (-6.45,0.,6.45):
        p.pin('hinge','gunmetal',(x-.66,HINGE,h),(x+.66,HINGE,h),.139)
        p.box('hinge','deck',x,-7.16,h-.235,.79,.65,.384)
    for s in (-1,1):
        x=s*7.66
        p.rail('base',(x,-9.87,h),(x,-7.12,h))
        p.pin('winch','crane',(x-.43,-8.39,h+.42),(x+.43,-8.39,h+.42),.317)
        p.box('winch','deck',x,-8.39,h+.112,1.05,.88,.214)
    h=back
    for s in (-1,1):
        # Large trunnions with top and bottom bearings for the west wings.
        x=s*PIVOT
        west_carriage(p,s,h)
        p.box('swing','portal',x+s*.92,WEST+1.74,h+.784,.83,2.17,3.825)
        p.pin('swing','steel',(x,WEST,h-1.22),(x,WEST,h+2.56),.152)
        for z in (h-1.27,h+2.34):
            p.box('swing','beam',x+s*.36,WEST+.65,z,1.27,1.87,.263)
        p.pin('swing','guard',(x,WEST,h+2.46),(x,WEST,h+2.92),.338)
        if p.detail:
            for t in (-1,1):
                p.pin('winch','steel',(x+.3*s,WEST+t*.196,h+2.52),
                      (x+s*1.32,WEST+1.94+t*.196,h+.72),.047)
            p.box('winch','guard',x+s*1.31,WEST+1.94,h+.454,.64,.91,.867)


def white_leaf(p,index):
    # Local coordinates along the pivot, then upwards in the parked leaf.
    # The near edge has a U-shaped recess. In the three low levels two
    # shorter scallops leave clearance for the booster shoulders.
    if index<3:
        line=[(-7.32,4.99),(-6.0,4.99),(-5.35,4.72),(-4.,4.55),
              (-2.62,4.74),(-2.14,4.59),(-1.24,4.29),(0.,4.21)]
    else:
        line=[(-7.32,6.63),(-3.18,6.63),(-2.81,5.74),(-2.33,5.1),
              (-1.48,4.46),(-.79,4.21),(0.,4.08)]
    line=line+[(-x,z) for x,z in reversed(line[:-1])]
    for (a,u),(b,v) in zip(line,line[1:]):
        pts=[(x,y,z) for top in (False,True)
             for x,y,z in [(a,.0,u if top else .0),(b,.0,v if top else .0),
                           (b,.18,v if top else .0),(a,.18,u if top else .0)]]
        p.add('fold','chalk',pts)
        # Green walking face on the reverse of the white folded panel.
        p.add('fold','walkgreen',[(x,-.014 if y==0. else .004,z) for x,y,z in pts])
        p.beam('fold','chalk',(a,.254,u-.09),(b,.254,v-.09),.177)
        p.box('fold','chalk',a,.245,u*.5,.158,.16,u)
        if p.detail:
            p.beam('fold','liner',(a,.283,2.25),(b,.283,v-.155),.109)
    p.box('fold','chalk',7.32,.245,2.495 if index<3 else 3.315,.158,.16,4.99 if index<3 else 6.63)
    for z in (.16,1.32,2.13):
        p.box('fold','chalk',0,.334,z,14.78,.254,.203)
    for x in (-6.96,6.96):
        p.box('fold','oxide',x,.378,2.18,.175,.141,3.21)
    for x in range(-4,5):
        p.box('task-light','flood',1.37*x,.453,1.14,.31,.175,.14)
    if p.detail:
        for a in (-6.78,6.78):
            p.box('fold','deck',a,.392,2.7,.18,.136,4.11)
        for j in range(-7,7):
            p.beam('fold','chalk',(j,.425,.226),(j+1,.425,1.27),.123)


def wing(p,s,index):
    # In the deployed drawing X runs across a half-deck, Y back to the
    # portal. Store it parked, parallel to the rails. A single rigid
    # rotation in the solver returns it to the working position.
    def pt(x,y,z):
        return s*(WEST-y),x-PIVOT,z
    heel=WEST-.35
    parked=index!=1
    if parked:
        # Shorter front edge on the stored sections. Only the moving
        # pair carries the installed low-level booster insert here.
        # A rounded recess around the vehicle, inboard of the girder.
        # Derive a quadrant from a radius instead of sampling a silhouette.
        nose=5.8 if index<3 else 5.46
        r=1.89
        outline=[(.18,9.39)]
        segments=10 if p.detail else 5
        for j in range(segments+1):
            t=(pi*.5)*(j/segments)
            outline.append((.22+r*sin(t),7.02+r*cos(t)))
        outline.extend([(2.16,6.63),(5.7,nose),(7.24,nose)])
    else:
        nose=.54
        outline=[(.18,7.04),(.48,5.65),(1.16,3.81),(2.05,3.32),
                 (4.54,2.62),(5.79,2.53),(6.35,1.7),(6.54,nose),(7.24,nose)]
    for (x,y),(u,v) in zip(outline,outline[1:]):
        pts=[pt(a,b,z) for z in (-.22,0.) for a,b in [(x,y),(u,v),(u,heel),(x,heel)]]
        if s<0:pts=[pts[k] for k in (1,0,3,2,5,4,7,6)]
        p.add('swing','walkgreen',pts)
        p.beam('swing','portal',pt(x,y,-.22),pt(u,v,-.22),.132)
        if p.detail and (not parked or u>=2.1):
            p.beam('swing','beam',pt(u,v,-.24),pt(u,heel,-.24),.14)
    for z in (-.98,-.22):
        p.beam('swing','truss',pt(.21,heel,z),pt(7.32,heel,z),.191)
    p.beam('swing','truss',pt(7.27,heel,-.96),pt(7.27,heel,2.06),.237)
    for z in (-.89,2.02):
        p.beam('cleat','truss',pt(7.27,heel,z),(0.,0.,z),.212)
        p.pin('cleat','steel',(0.,0.,z-.108),(0.,0.,z+.108),.217)
    for i in range(6):
        p.beam('swing','beam',pt(.21+i*1.18,heel,-.95),pt(1.39+i*1.18,heel,-.26),.108)
        if p.detail:
            p.beam('swing','truss',pt(.21+i*1.18,heel,-.26),pt(1.39+i*1.18,heel,-.95),.088)
    # The upright lattice on the outside of the deck is visible across
    # the near booster in G05. The rear bearing carries its top chord.
    outer,inner=(7.23,5.71) if parked else (6.66,6.29)
    def side(y,h,x=outer):
        return pt(x,y,h)
    # Fit the two leading lattice centres, retain a short transition to
    # the trunnion. Do not stretch the end cells over the whole span.
    start=7.25 if parked else nose+.17
    pitch=1.70
    count=int((heel-start)/pitch)-1
    edges=[start+j*pitch for j in range(count+1)]
    edges.extend([.5*(edges[-1]+heel),heel])
    bottom,top=(-.18,2.04) if parked else (.06,2.)
    for z in (bottom,top):
        p.beam('swing','truss',side(start,z),side(heel,z),.21)
    for j,a in enumerate(edges):
        p.beam('swing','truss',side(a,bottom),side(a,top),.162)
        if j==len(edges)-1:break
        b=edges[j+1]
        p.beam('swing','beam',side(a,bottom+.04),side(b,top-.04),.149)
        p.beam('swing','beam',side(a,top-.04),side(b,bottom+.04),.133)
        p.beam('swing','truss',side(a,top,inner),side(b,top,inner),.156)
        p.beam('swing','truss',side(a,top,inner),side(a,top),.138)
        if parked or p.detail:
            p.beam('swing','beam',side(a,top,inner),side(b,top),.121)
        if p.detail:
            p.beam('swing','beam',side(a,top),side(b,top,inner),.114)
            if b>outline[0][1]+.08:p.beam('swing','beam',pt(.25,b,-.24),pt(7.12,b,-.24),.14)
    p.beam('swing','truss',side(heel,top,inner),side(heel,top),.156)
    if parked:
        p.beam('swing','truss',side(start,0.,inner),side(start,2.04,inner),.188)
        p.beam('swing','beam',side(start,0.,inner),side(start,2.04),.174)
        p.beam('swing','beam',side(start,2.04,inner),side(start,0.),.174)
        p.rail('swing',pt(7.12,nose,0),pt(7.12,start,0))
        p.rail('swing',pt(.34,15.5,0),pt(5.65,15.5,0))
        p.rail('swing',pt(.34,13.83,0),pt(.34,15.5,0))
    else:
        p.rail('swing',pt(6.91,start,0),pt(6.91,heel-.19,0))
    p.rail('swing',pt(.51,heel-.07,0),pt(6.69,heel-.07,0))


def structure(detail):
    fixed=Forms(detail)
    guides(fixed)
    east_gallery(fixed)
    mobile={}
    for i,h in enumerate(LEVELS):
        heads(fixed,h,WEST_LEVELS[i])
        for key,(x,y,_) in PINS.items():
            leaf=Forms(detail)
            if key=='AP2.E':white_leaf(leaf,i)
            else:wing(leaf,-1 if x<0 else 1,i)
            if i==1:mobile[key]=leaf
            else:
                z=h if key=='AP2.E' else WEST_LEVELS[i]
                fixed.combine(leaf,lambda a,b,c:(a+x,b+y,c+z))
    return fixed,mobile
