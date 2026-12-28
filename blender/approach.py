"""SVAB approach levels, real and estimated dimensions in research/pad.md.

Generate in the vehicle frame at rail level. The independent sightline and
mechanism checks can consume the very same faces without running Blender.
"""
from collections import defaultdict
from math import cos, sin, pi, hypot, ceil

LEVELS=(12.5,25.35,31.90,38.75,50.5,62.5)
HINGE=-6.85
WEST=7.30
PIVOT=7.55
EAST_GUIDES=(-7.66,7.66)
WEST_GUIDES=(-11.81,-8.83,8.83,11.81)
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
        for x in columns:
            p.box('portal-wall','limewash',x,s*12.08,40.5,1.04,1.26,81.)
            y=s*10.98
            p.box('column','portal',x,y,41.5,.66,.68,65.)
            if p.detail:
                for t in (-1,1):
                    p.box('column','truss',x+t*.306,y,41.5,.09,.91,65.)
                for h in range(10,74,2):
                    p.box('column','deck',x,s*11.43,h,.62,.51,.175)
            p.box('column','alloy',x,y-s*.356,41.5,.202,.054,65.)
        for i,h in enumerate(LEVELS):
            for x in columns:
                p.box('winch','deck',x,s*10.31,h+.3,.85,.68,2.76)
                p.box('winch','truss',x,s*9.88,h+.43,.692,.23,2.4)
                if p.detail:
                    for w in (h-.69,h+1.23):
                        p.pin('winch','alloy',(x-.51,s*10.34,w),(x+.51,s*10.34,w),.189)
                    p.pin('winch','cable',(x+.112,s*10.33,h+1.34),
                          (x+.112,s*10.33,(LEVELS[i+1]-1.07) if i<5 else 73.),.023)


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


def heads(p,h):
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
        # Large trunnions with top and bottom bearings for the west wings.
        x=s*PIVOT
        p.box('swing','truss',x+s*2.77,9.57,h-.682,4.82,2.28,1.183)
        p.box('swing','walkgreen',x+s*2.77,9.57,h-.081,4.84,2.31,.162)
        p.box('swing','portal',x+s*.92,8.12,h+.784,.83,2.17,3.825)
        p.pin('swing','steel',(x,WEST,h-1.22),(x,WEST,h+2.56),.152)
        for z in (h-1.27,h+2.34):
            p.box('swing','beam',x+s*.36,WEST+.41,z,1.27,1.32,.263)
        p.pin('swing','guard',(x,WEST,h+2.46),(x,WEST,h+2.92),.338)
        p.rail('swing',(x+s*5.16,8.4,h),(x+s*5.16,10.68,h))
        if p.detail:
            for t in (-1,1):
                p.pin('winch','steel',(x+.3*s,WEST+t*.196,h+2.52),
                      (x+s*1.32,9.42+t*.196,h+.72),.047)
            p.box('winch','guard',x+s*1.31,9.42,h+.454,.64,.91,.867)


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
    # Authored in stow, after a quarter turn about the vertical kingpin.
    # Crop the inner end against the opposite swept half. The manual inserts
    # and sliding gap covers described by R07 are omitted.
    edge=2.53 if index<3 else 2.93
    def pt(x,y,z):
        return s*(y-WEST),PIVOT-x,z
    outline=[(.18,7.04),(.48,5.65),(1.16,3.81),(2.05,edge),
             (5.79,edge),(6.5,1.99),(7.24,1.99)]
    for (x,y),(u,v) in zip(outline,outline[1:]):
        pts=[pt(a,b,z) for z in (-.22,0.) for a,b in [(x,y),(u,v),(u,7.27),(x,7.27)]]
        if s<0:pts=[pts[k] for k in (1,0,3,2,5,4,7,6)]
        p.add('swing','walkgreen',pts)
        p.beam('swing','portal',pt(x,y,-.22),pt(u,v,-.22),.132)
        if p.detail:
            p.beam('swing','beam',pt(u,v,-.24),pt(u,7.12,-.24),.14)
    for h in (-.98,-.22):
        p.beam('swing','truss',pt(.21,6.95,h),pt(7.32,6.95,h),.191)
    p.beam('swing','truss',pt(7.27,6.95,-.96),pt(7.27,6.95,2.06),.237)
    for h in (-.89,2.02):
        p.beam('cleat','truss',pt(7.27,6.95,h),(0.,0.,h),.212)
        p.pin('cleat','steel',(0.,0.,h-.108),(0.,0.,h+.108),.217)
    p.beam('swing','portal',pt(.37,6.95,.064),pt(7.25,6.95,2.06),.134)
    for i in range(6):
        p.beam('swing','beam',pt(.21+i*1.18,6.95,-.95),pt(1.39+i*1.18,6.95,-.26),.108)
        if p.detail:
            p.beam('swing','truss',pt(.21+i*1.18,6.95,-.26),pt(1.39+i*1.18,6.95,-.95),.088)
    p.rail('swing',pt(7.19,2.01,0),pt(7.19,6.76,0))
    p.rail('swing',pt(.51,7.13,0),pt(6.69,7.13,0))


def structure(detail):
    fixed=Forms(detail)
    guides(fixed)
    east_gallery(fixed)
    mobile={}
    for i,h in enumerate(LEVELS):
        heads(fixed,h)
        for key,(x,y,_) in PINS.items():
            leaf=Forms(detail)
            if key=='AP2.E':white_leaf(leaf,i)
            else:wing(leaf,-1 if x<0 else 1,i)
            if i==1:mobile[key]=leaf
            else:fixed.combine(leaf,lambda a,b,c:(a+x,b+y,c+h))
    return fixed,mobile
