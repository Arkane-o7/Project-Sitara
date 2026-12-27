"""Flooded-well recovery ship for the rehearsal, in metres.

Lateral envelope comes from the class dimensions, in preference to
perspective estimates. G107–110 guide the silhouette, stern structure
and twin landing spots. Freeboard and all intermediate stations are
inferences for a ballasted ship at mean water. No markings of identity.
"""
from math import sin,cos,tau
from geometry import Part
from marine import shell,cable,ellipse,roundbox
from well_deck import (LENGTH,BEAM,DRAFT,BAY,HALF,DEPTH,ROOF,SOURCE,
                       railing,interior,stern,fixture)

DECK=7.31
EXTENT=BEAM/2
BOW=[(78,12.74,DECK),(103,12.74,DECK),(118,12.42,DECK+.51),
     (128,11.73,DECK+1.04),(139,10.84,DECK+1.77),(149,9.11,DECK+2.57),
     (157,7.01,DECK+3.25),(164,4.57,DECK+3.96),(169.1,2.41,DECK+4.51),
     (LENGTH,.15,DECK+5.)]


def hull(p):
    p.layer="hull"
    def section(y,w,z,last=-1.89):
        # The afterbody carries the basin across its full installed width.
        f=max(0.,(y-120)/(LENGTH-120))
        bottom=-DRAFT+f**4.8*(DRAFT+10.43)
        chine=max(bottom+1.,-2.16+f**5*12.48)
        verts=[(.36,bottom),(.69,bottom+.28),(.795,bottom+.78),
               (.845,chine),(.88,chine+.1*(z-chine)),(1,z)]
        if y<=BAY and z<0:
            verts=verts[:3]+[(.88,last-.36),(.96,last-.114),(1.,z)]
        return [(s*w*x,y,h) for s,edge in [(1,verts),(-1,verts[::-1])] for x,h in edge]
    section_base=-DEPTH-.245
    rows=[(0.,9.95), (7.83,10.98),(23.3,12.024),(BAY,12.74)]
    shell(p,"shade",[section(y,w*.845,section_base,section_base) for y,w in rows])
    # Stem to the forward bulkhead of the well.
    shell(p,"haze",[section(y,w,z) for y,w,z in [(BAY,12.74,DECK),*BOW]])
    # Each quarter has an upper gallery and a cutout at the transom.
    for s in (-1,1):
        spans=[]
        for y,w in rows:
            contour=[(HALF+.294,section_base),(.845*w,section_base),
                     (w,DECK-1.904),(w,DECK-.19),(HALF+1.926,DECK-.19),
                     (HALF+1.926,1.916),(HALF+.294,1.916)]
            spans.append([(s*x,y if y else .184,z) for x,z in contour])
        shell(p,"haze",spans,s<0)
    p.box("plate",(0,(BAY+.518)*.5,(DECK+ROOF+.445)*.5),((HALF+2.11)*2,BAY-.518,DECK-ROOF-.445))
    p.box("plate",(0,BAY*.5,DECK-.124),(25.04,BAY,.248))
    p.layer="transom"
    # Recessed fairleads, high walkway and overhead perimeter in G108.
    for s in (-1,1):
        x=s*(HALF+.936)
        p.box("mist",(x,.311,3.465),(1.833,.338,2.85))
        for z,rad in ((2.836,.306),(3.87,.415)):
            p.rod("plate",(x,.08,z),(x,.031,z),rad+.117,n=14)
            p.rod("dock",(x,.041,z),(x,.009,z),rad,n=12)
        p.box("cladding",(s*10.335,.157,5.777),(2.733,.284,2.084))
        p.box("transom",(s*10.396,.141,5.76),(2.546,.17,1.845))
        # Recesses terminate a hair inboard of the datum.
        p.box("dock",(s*10.389,.067,5.86),(2.35,.084,1.539))
        p.box("plate",(s*10.97,.55,6.794),(3.554,1.1,.214))
        railing(p,(s*9.357,.109,6.9),(s*12.58,.109,6.9),.894,1.21,.035,"cladding")
        p.box("tread",(s*8.21,.195,1.897),(.689,.265,.246))
        for i in range(4):
            z=.931+i*.182
            p.rod("dock",(s*8.235,.063,z),(s*8.235,.006,z),.059,n=8)
        cable(p,"rubber_pad",[(s*7.742,.43,.111),(s*7.742,.43,1.75),
                              (s*7.742,.175,2.286),(s*7.742,.175,4.495)],.092)
    p.box("tread",(0,.114,ROOF+.392),(15.37,.224,.346))
    for j in range(15):
        p.beam("mist",(-7.419+j, .199,ROOF+.189),(-6.908+j,.196,ROOF+.819),.109)
    p.box("cladding",(0,.112,ROOF+.759),(15.943,.224,.119))
    p.box("plate",(0,.335,5.887),(16.04,.47,1.19))
    for i in range(17):
        p.box("transom",(-7.639+i*.952,.062,5.976),(.104,.091,1.256))
    p.box("cladding",(0,.104,6.65),(18.79,.194,.39))
    for s in (-1,1):
        for j in range(2):
            top=DECK+.114
            x=s*(11.221+j*1.172)
            p.rod("gunmetal",(x,1.59,top-.29),(x,1.59,top+.673),.219,n=10)
            p.rod("plate",(x,1.59,top+.59),(x,1.59,top+.695),.274,n=10)
        x=s*EXTENT
        p.box("plate",(x-s*.726,38.616,DECK-.528),(1.452,77.23,.478))
        p.box("tread",(x-s*.061,38.616,DECK-.309),(.121,77.23,.378))
        railing(p,(x-s*.11,.56,DECK-.18),(x-s*.11,78.71,DECK-.18),
                h=.88,every=2.1 if p.detail else 3.4,thick=.028,mat="mist")
        for j in range(18):
            y=1.33+4.355*j
            p.beam("plate",(x-s*.126,y,DECK-.712),(x-s*2.46,y,DECK-2.143),.218,.143)
            if p.detail:
                p.box("dock",(x-s*.049,y,DECK-.438),(.087,.563,.204))
                p.rod("mist",(x-s*.193,y,DECK-.379),(x-s*.193,y,DECK+.221),.093,n=7)
        for y in (12.,17.,45.,50.):
            p.box("plate",(x-s*.68,y,DECK+.096),(1.21,3.,.099))
            for i in (-1,1):
                a=x-s*.796
                p.rod("bib",(a,y+i*.62,DECK+.114),(a+s*.714,y+i*.62,DECK+.114),.443,n=10)
                p.rod("steel",(a+s*.37,y+i*.62,DECK+.114),(a+s*.46,y+i*.62,DECK+.114),.455,n=10)
    p.layer="bulkhead"
    p.box("well",(0,BAY-.041,1.46),(19,.082,6.208))
    p.box("transom",(0,BAY-.126,1.376),(10.421,.14,5.67))
    for i in range(16):
        p.box("cladding",(0,BAY-.208,-.894+i*.318),(10.18,.053,.154))
    for s in (-1,1):
        p.box("rail",(s*5.51,BAY-.199,.992),(.18,.123,4.616))
        p.box("shade",(s*6.573,BAY-.115,-.384),(1.347,.096,2.526))
        p.box("transom",(s*6.574,BAY-.175,-.377),(1.18,.061,2.341))
        p.box("glass",(s*6.574,BAY-.22,.256),(.659,.055,.637))


def landing(p):
    p.layer="landing"
    p.box("weather",(0,36.67,DECK+.017),(21.23,72.104,.034))
    z=DECK+.044
    def bar(a,b,w=.168):
        p.beam("stripe",(*a,z),(*b,z),w,.01)
    for x in (-9.81,-7.015,0.,7.015,9.81):
        bar((x,1.723),(x,71.72))
    for y in (1.736,71.72):
        bar((-9.81,y),(9.81,y))
    for y in (15.1,54.2):
        count=64 if p.detail else 28
        ring=[(3.43*cos(k*tau/count),y+3.43*sin(k*tau/count)) for k in range(count+1)]
        for a,b in zip(ring,ring[1:]): bar(a,b)
        for sign in (-1,1):
            bar((sign*3.21,y+1.794),(sign*9.803,y+1.794))
            bar((sign*3.21,y-1.794),(sign*9.803,y-1.794))
            bar((sign*9.803,y-9.82),(-sign*9.803,y+9.82),.201)
            for k in range(3):
                x=sign*(4.579+2.117*k)
                bar((x-.49,y),(x+.49,y),.695)
    for k in range(14):
        x=(k-6.5)*1.387
        bar((x-.417,8.072),(x+.417,8.072),.49)
    if p.detail:
        for j in range(33):
            for x in (-9.114,-5.741,5.741,9.114):
                p.rod("dock",(x,3.45+j*2.219,z-.018),(x,3.45+j*2.219,z-.006),.06,n=7)



def island(p):
    p.layer="island"
    # The exposed deck narrows well before the stem. Step both ends of
    # the bridge back and chamfer its leading wings to follow the hull.
    for y,w,d,z,top in [
        (96.5,19.61,39,DECK,13.68),(124,21.43,36,7.94,13.71),
        (142.55,17.11,14.72,9.05,13.71),(123,17.15,40,13.56,16.65),
        (140.77,15.92,16.32,13.61,16.86),(133.84,15.08,25.32,16.59,19.02),
        (142.8,13.46,11.777,18.94,21.59)]:
        roundbox(p,"plate",(0,y,(z+top)*.5),(w,d,top-z),.272)
        p.box("cladding",(0,y,top),(w+.26,d+.297,.156))
        p.box("weather",(0,y,top+.081),(w-.28,d-.27,.038))
    p.box("transom",(0,76.93,10.361),(13.93,.167,5.786))
    for j in range(13):
        p.box("haze",(0,76.842,7.723+.429*j),(13.695,.095,.333))
    for s in (-1,1):
        # Paired exhaust and ventilation stacks. Distribution of
        # service lockers, funnel slats and life rafts is interpretative.
        roundbox(p,"cladding",(s*6.987,103.44,16.094),(4.261,6.93,5.812),.179)
        p.box("gunmetal",(s*6.987,103.44,19.001),(3.996,6.583,.279))
        for j in range(11):
            p.box("shade",(s*9.129,100.61+.53*j,17.22),(.091,.229,2.328))
        for i in (-1,1):
            x=s*6.984+i*.885
            p.rod("gunmetal",(x,102.96,18.996),(x,102.96,19.515),.754,n=11)
            p.rod("black",(x,102.96,19.508),(x,102.96,19.52),.61,n=11)
        p.box("haze",(s*7.222,141.72,19.01),(4.981,10.796,.271))
        railing(p,(s*9.531,136.59,19.139),(s*9.531,147.01,19.139),1.06)
        railing(p,(s*6.846,147.01,19.139),(s*9.531,147.01,19.139),1.06)
        for k in range(5):
            p.box("glass",(s*6.729,141.41+1.415*k,20.42),(.065,1.239,1.037))
        for k in range(14):
            y=111.29+2.14*k
            p.box("shade",(s*10.731,y,12.526),(.061,.514,.281))
            if p.detail:
                p.rod("gunmetal",(s*10.71,y,11.42),(s*10.788,y,11.42),.152,n=9)
        for j in range(5):
            y=97.51+j*2.49
            p.box("plate",(s*11.43,y,12.315),(2.315,2.388,.175))
            p.rod("mist",(s*11.688,y-.942,13.019),(s*11.688,y+.942,13.019),.619,n=10)
            for dy in (-.516,.516):
                p.rod("shade",(s*11.688,y+dy-.045,13.019),(s*11.688,y+dy+.045,13.019),.645,n=10)
        for i in range(6):
            x=s*(8.57 if i<4 else 7.451)
            y=114.96+4.427*i
            p.box("cladding",(x,y,17.18),(1.182,2.044,1.058))
            p.box("shade",(x+s*.597,y,17.294),(.05,1.735,.328))
            p.rod("mist",(x-s*.048,y,17.383),(x-s*.048,y,19.444),.067,n=7)
        for i in range(5):
            x=s*(6.61 if i%2 else 5.743)
            y=114.45+i*3.62
            p.box("haze",(x,y,19.148),(1.727,1.421,1.216))
            p.box("tread",(x,y,19.751),(1.804,1.535,.145))
        railing(p,(s*7.416,121.511,19.113),(s*7.416,136.185,19.113),.986)
        railing(p,(s*6.49,137.124,21.683),(s*6.49,148.487,21.683),.986)
        p.rod("mist",(s*6.,136.354,18.976),(s*6.,136.354,26.69),.086,.049,n=7)
        p.rod("mist",(s*6.,126.438,18.976),(s*6.,126.438,25.95),.086,.049,n=7)
    for j in range(11):
        p.box("glass",(-6.+1.2*j,148.73,20.415),(1.078,.096,1.022))
        p.box("shade",(-6.+1.2*j,149.009,15.973),(.473,.113,.397))
    p.box("shade",(0,148.928,21.141),(13.51,.529,.122))
    p.box("mist",(0,149.001,19.48),(14.239,.576,.126))
    p.box("shade",(0,149.932,12.427),(9.781,.138,1.499))
    for i in range(8):
        p.box("plate",(0,150.031,11.838+i*.173),(9.528,.16,.112))
    railing(p,(-6.43,148.492,21.682),(6.43,148.492,21.682))
    for x,y,z,r in ((-4.712,131.,19.12,1.021),(3.071,113.228,16.67,.974),
                    (2.963,139.66,21.62,1.124),(-4.61,116.723,16.67,1.26)):
        p.rod("mist",(x,y,z),(x,y,z+1.65),.543,n=10)
        ellipse(p,"ivory",(x,y,z+1.715),(r,r,r*1.17))
    p.layer="spars"
    for s in (-1,1):
        for t in (-1,1):
            a=(s*1.95,123.712+t*1.9,19.09)
            b=(s*.433,123.712+t*.427,34.47)
            p.rod("mist",a,b,.228,.114,n=8)
            if p.detail:
                for j in range(4):
                    r=1.95-j*.37
                    z=19.124+3.774*j
                    p.rod("mist",(s*r,123.712+t*r,z),(-s*(r-.37),123.712+t*(r-.37),z+3.774),.071,n=6)
            p.rod("dock",(s*7.347,124.+t*11.,19.112),(s*.432,123.712,33.98),.022,n=5)
    p.rod("mist",(0,123.712,19.141),(0,123.712,42.112),.379,.111,n=10)
    p.rod("dock",(0,123.712,42.11),(0,123.712,45.334),.04,n=6)
    for w,z in [(10.97,28.433),(8.55,33.93),(6.413,36.321)]:
        p.box("mist",(0,123.712,z),(w,.73,.23))
        for s in (-1,1):
            x=s*(w*.5-.233)
            p.rod("mist",(x,123.712,z),(x,123.712,z+1.44),.061,n=6)
            p.beam("plate",(s*.331,123.712,z-1.616),(x,123.712,z),.159)
    p.box("plate",(0,123.712,38.552),(5.14,.424,.721),.646)
    # Stowed across the landing deck on the starboard side.
    p.layer="hoist"
    p.rod("shade",(7.218,94.85,DECK),(7.218,94.85,15.36),1.419,n=14)
    p.rod("plate",(7.218,94.85,15.36),(7.218,94.85,18.232),1.217,n=14)
    p.box("mist",(7.218,94.85,18.367),(3.751,3.473,.471))
    p.box("plate",(7.218,94.85,19.834),(2.946,2.781,2.479))
    p.box("glass",(7.218,93.456,20.073),(2.774,.154,.797))
    p.beam("haze",(-7.744,90.,23.223),(7.218,94.85,17.392),1.162,1.034)
    for dy in (-.413,.413):
        cable(p,"shade",[(-7.617,90.+dy,17.321),(-7.617,90.+dy,23.623),
                        (7.239,94.85+dy,24.119),(8.47,94.711+dy,18.023)],.057,5)
        p.beam("mist",(7.239,94.85+dy,24.119),(7.218,94.85+dy,18.22),.279)
    p.box("rail",(-7.617,90.,17.28),(.57,1.152,.501))


def bow(p):
    p.layer="forecastle"
    for s in (-1,1):
        for (y,w,z),(end,width,height) in zip(BOW[2:-1],BOW[3:]):
            railing(p,(s*(w-.17),y,z),(s*(width-.16),end-.059,height),
                    h=1.067,every=1.91,thick=.043,mat="mist")
        for y,z in [(154.,10.52),(159.,11.03),(163.,11.29)]:
            x=s*(3.78 if y<157. else 1.893)
            p.rod("plate",(x,y,z-.49),(x,y,z+1.131),.781,n=10)
            p.rod("gunmetal",(x,y,z+1.12),(x,y,z+1.79),.592,n=12)
            p.rod("plate",(x,y,z+1.731),(x,y,z+1.915),.762,n=12)
            p.box("tread",(s*1.997,y-.911,z+.087),(1.943,.73,.19))
            if p.detail:
                for i in range(5):
                    p.rod("steel",(s*(1.347+.328*i),y-.931,z+.163),
                           (s*(1.347+.328*i),y-.931,z+.331),.109,n=7)
        cable(p,"shade",[(s*2.259,155.,10.692),(s*1.742,163.1,11.747),
                         (s*.524,171.49,12.797)],.124)
        p.box("plate",(s*3.71,151.84,11.611),(3.713,2.372,2.834))
        p.box("weather",(s*3.71,151.84,13.044),(3.427,2.073,.259))
        p.rod("haze",(s*3.71,151.65,13.),(s*3.71,151.65,13.915),.733,n=12)
        p.rod("shade",(s*3.71,151.65,13.915),(s*3.71,151.65,14.013),.624,n=11)
    p.rod("mist",(0,171.38,11.82),(0,171.38,17.69),.128,.07,n=8)


def ship_parts(detail):
    p=Part("REC.Ship","Recovery vessel",(0,0,0),SOURCE,detail)
    hull(p)
    landing(p)
    island(p)
    bow(p)
    interior(p)
    return [p,stern(detail),fixture(detail)]
