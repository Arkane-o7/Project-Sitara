"""Second Launch Pad rehearsal. See research/pad.md for datums and proxy choices."""
from geometry import Part
from works import works
from first_pad import first_pad
from carrier import carrier, skirt
from apron import apron, sign
from service_stair import service_stair
from suppression import suppression
from connections import services, tether, anchors
from lightning import lightning, BASE

TOP = BASE + 70.
WALK = 37.53


def rails(p,a,b,z,posts,mat="guard",layer="rails"):
    x,y=a
    dx,dy=(b[0]-x)/posts,(b[1]-y)/posts
    for i in range(posts+1):
        xx,yy=x+dx*i,y+dy*i
        p.rod(mat,(xx,yy,z),(xx,yy,z+1.06),.027,n=6,layer=layer)
    for h in (.53,1.06):
        p.rod(mat,(*a,z+h),(*b,z+h),.027,n=8,layer=layer)


def floor(p,x,y,z,w,d,layer="deck"):
    p.box("deck",(x,y,z-.073),(w,d,.146),layer=layer)
    for side in (-1,1):
        p.box("truss",(x+side*(w-.12)/2,y,z-.24),(.12,d,.26))
    if p.detail:
        for i in range(int(d/.21)):
            p.box("beam",(x,y-d/2+.067+.21*i,z),(w,.04,.014),layer="treads")


def gallery(p,level,h,reach,depth):
    """Parked pair of service leaves. Separate levels have their own framing."""
    layer="platform-"+level
    n=13 if p.detail else 8
    height=2.98 if level!="l" else 2.83
    for s in (-1,1):
        hx,hy=5.36*s,12.8
        p.rod("oxide",(hx,hy,h-1.42),(hx,hy,h+1.88),.57,n=16,layer=layer)
        for z in (h-1.3,h+.1,h+1.51):
            p.box("guard",(hx,hy,z),(1.64,2.68,.31),layer=layer)
            p.rod("steel",(hx,hy,z+.21),(hx,hy,z+.42),.74,n=16,layer=layer)
        # A shallow dogleg and open outer truss as seen in the M6 gallery.
        def point(k,front,dz=0):
            t=k/n
            x=hx+(reach*s-hx)*t
            warp=1.13*min(1,max(0,(t-.38)/.19))
            y=hy+front*(depth/2)+warp
            return x,y,h+dz
        for k in range(n):
            for end in (-1,1):
                a,b=point(k,end),point(k+1,end)
                c,d=point(k,end,height),point(k+1,end,height)
                p.beam("steel",a,b,.22,.39,layer)
                p.beam("beam",c,d,.12,layer=layer)
                p.beam("steel",a,c,.097,layer=layer)
                p.beam("beam",a if k%2 else c,d if k%2 else b,.095,layer=layer)
                if p.detail:
                    for z in (.43,.94):
                        p.beam("guard",point(k,end,z),point(k+1,end,z),.049,layer=layer)
            p.beam("alloy",point(k,1,height),point(k,-1,height),.114,layer=layer)
            p.beam("steel",point(k,1),point(k,-1),.224,layer=layer)
            if p.detail:
                p.beam("alloy",point(k,1,height),point(k+1,-1,height),.083,layer=layer)
                p.beam("deck",point(k,1),point(k+1,-1),.16,layer=layer)
        # Real work areas flank openings, leaving the truss centre visible.
        for end in (-1,1):
            p.beam("steel",point(n,end),point(n,end,height),.23,layer=layer)
            p.beam("beam",point(n,end),point(n,-end,height),.14,layer=layer)
            p.beam("steel",point(n,1,1.47*(end+1)),point(n,-1,1.47*(end+1)),.17,layer=layer)
        for a,b in ((0,.31),(.54,.97)):
            p.box("deck",((5.36+(reach-5.36)*(a+b)/2)*s,hy+(a>.4)*1.13,h-.13),
                  ((reach-5.36)*(b-a),depth,.24),layer=layer)
        p.box("green" if level=="l" else "shade",(s*reach*.85,hy+1.13,h+.7),
              (1.68,depth*.54,1.4),layer=layer)
        p.box("oxide",(s*8.4,hy-2.1,h-.26),(6.9,1.08,.29),layer=layer)
        p.box("guard",(s*9.1,hy-2.56,h+.85),(6.1,.08,.09),layer=layer)
        p.socket("leaf-"+level+("W" if s<0 else "E"),point(n,0,height/2))


def crane(p):
    # Slewing head and visibly offset top chord, parked toward the west.
    p.layer="crane"
    p.rod("steel",(0,15.45,TOP),(0,15.45,TOP+.84),2.6,n=22)
    p.box("crane",(1,15.45,TOP+1.84),(6.8,3.4,2.15))
    p.box("shade",(1.75,13.71,TOP+2.03),(2.83,.23,.98))
    def q(t,side,level):
        return (-t+.43*side,15.45+.421*t+side,TOP+.69+level)
    for j in (-1,1):
        for h in (0,2):
            p.beam("crane",q(0,j,h),q(16.6,j,h),.25)
        for i in range(12):
            a,b=16.6*i/12,16.6*(i+1)/12
            p.beam("crane",q(a,j,0),q(a,j,2),.132)
            p.beam("gunmetal",q(a,j,i%2*2),q(b,j,2-i%2*2),.139)
            p.beam("oxide",q(a,-1,0),q(b,1,0),.136)
        p.beam("crane",q(16.6,j,0),q(16.6,j,2),.166)
    p.rod("beacon",(0,15.45,TOP+2.9),(0,15.45,TOP+3.4),.125,n=8)
    p.layer="skin"

def tower(detail):
    p=Part("SLP","Second Launch Pad · umbilical tower",(0,11,0),["G02","G03","G15","G17","G26","G120","synthetic"],detail)
    # Ten by ten shaft. Keep two actual openings in the front face.
    p.layer="shaft"
    for s in (-1,1):
        p.box("wall",(s*4.87,15.45,BASE+35),(.26,10,70))
        p.box("wall",(s*3.12,10.58,BASE+35),(3.24,.26,70))
    p.box("portal",(0,20.32,BASE+35),(9.48,.26,70))
    for lo,hi in ((BASE,0),(3.55,WALK),(WALK+3.48,TOP)):
        p.box("shade",(0,10.58,(lo+hi)/2),(3,.26,hi-lo))
    # Reconstructed wall seen from inside the moving car. Keep equipment
    # within the shaft and outside the measured swept car envelope.
    for s in (-1,1):
        p.box("steel",(.946*s,10.762,20.54),(.121,.097,33.91),layer="shaft-track")
        p.rod("gunmetal",(.645*s,10.832,3.55),(.645*s,10.832,37.53),.036,n=12,layer="shaft-track")
    for i in range(16):
        z=3.96+i*2.08
        p.box("portal",(0,10.825,z),(2.72,.064,.122),layer="shaft-track")
        for s in (-1,1):
            p.box("alloy",(.645*s,10.878,z),(.136,.054,.184),layer="shaft-track")
        if i%2==0:
            p.box("rail",(-.27,10.735,z+.52),(.065,.032,.72),layer="shaft-track")
            p.box("beam",(0,10.735,z+1.28),(1.01,.022,.31),layer="shaft-track")
            p.box("lamp",(0,10.775,z+1.28),(.87,.061,.053),layer="shaft-track")
    p.box("wall",(0,15.45,TOP-.24),(10,10,.48))
    p.layer="elevation"
    for s in (-1,1):
        for y in (10.435,20.59):
            p.box("portal",(s*4.88,y,BASE+35.01),(.82,.47,69.96))
            p.box("shade",(s*4.83,y,BASE+35.01),(.56,.71,69.96))
            p.box("truss",(s*5.31,y,BASE+35.01),(.31,.91,69.96))
            for i in range(29):
                p.box("beam",(s*4.97,y,BASE+1.83+i*2.36),(1.08,.96,.12))
        for i in range(17):
            h=4.17*i+BASE+.26
            p.box("steel",(s*2.97,10.4,h),(3.02,.15,.042))
            p.box("steel",(s*5.04,15.45,h),(.16,9.68,.054))
            if i<16:
                p.box("shade",(s*2.08,10.37,h+1.81),(.69,.24,1.53))
                p.box("black",(s*2.08,10.22,h+1.93),(.53,.09,1.12))
                p.box("guard",(s*2.08,10.16,h+1.29),(.79,.06,.065))
                p.box("shade",(s*5.04,14.72,h+1.79),(.16,.65,1.4))
            if detail:
                for k in range(3):
                    p.box("portal",(s*5.021,12+k*2,h+1.93),(.052,.031,4.1))
        for y in (16.3,17.2,18.1):
            p.rod("steel",(s*5.18,y,BASE),(s*5.18,y,59.7),.132,n=10)
        for z in (1,5.24,19.5,26,36,44,51.5,60.6):
            p.box("steel",(s*5.78,13,z),(1.68,5.37,.28))
            if detail:
                rails(p,(s*6.55,10.35),(s*6.55,15.59),z+.14,4)
    p.box("portal",(0,10.21,59.8),(9.74,.62,2.6))
    for i in range(10):
        p.box("beam",(0,9.88,58.84+i*.21),(8.21,.13,.064))
    # The interior visible past the glazing is inferred. Keep the external
    # shaft closed, as on the inspected sides of G15/G17. Fixed service
    # lights and rail brackets give the car a real moving reference.
    p.layer="well"
    p.box("shade",(0,16.92,24.31),(5.92,.28,49.2))
    for s in (-1,1):
        p.box("truss",(s*1.64,15.31,21.1),(.20,2.95,44.7))
        p.box("steel",(s*1.175,14.25,21.1),(.118,.151,44.7))
        p.box("alloy",(s*1.175,14.14,21.1),(.039,.094,44.7))
        for x in (1.37,1.43):
            p.rod("gunmetal",(s*x,14.44,-1),(s*x,14.44,42),.019,n=8)
    for z in (0,WALK):
        p.box("lift_sill",(0,16.70,z-.50),(3.12,.10,1.44))
        p.box("diffuser",(0,16.71,z+1.46),(3.12,.10,2.44))
        p.box("alloy",(0,16.646,z+.231),(3.12,.092,.035))
        for s in (-1,1):
            p.box("lift_sill",(s*1.518,15.40,z-.50),(.036,2.49,1.44))
            p.box("diffuser",(s*1.518,15.40,z+1.46),(.036,2.49,2.44))
            p.box("alloy",(s*1.484,15.40,z+.231),(.045,2.49,.035))
        p.box("lamp",(0,16.53,z+2.69),(2.55,.14,.065))
    p.layer="well-trim"
    for i in range(17):
        z=3.04+1.96*i
        p.box("truss",(0,16.61,z),(3.05,.16,.14))
        p.box("beam",(0,16.68,z+.96),(2.95,.065,1.726))
        if i%2==0:
            p.box("steel",(0,16.54,z+1.51),(1.18,.102,.158))
            p.box("diffuser",(0,16.48,z+1.51),(1.09,.041,.094))
        for s in (-1,1):
            p.box("steel",(1.368*s,14.30,z),(.46,.18,.113))
            if detail:
                p.box("alloy",(1.27*s,14.19,z),(.073,.044,.193))
                p.box("shade",(.92*s,16.58,z+.80),(.148,.115,1.49))
    p.layer="guide"
    for s in (-1,1):
        for x in (1.28,1.43):
            p.box("steel",(s*x,12.55,21.1),(.14,.22,44.7))
        for z in (0,WALK):
            p.box("oxide",(s*1.36,10.2,z+1.42),(.16,.32,2.84))
            p.box("lamp",(s*.8,10.04,z+2.75),(1.39,.24,.14))
            p.box("green",(s*1.26,10.24,z+1.32),(.16,.18,.28))
            p.box("guard",(0,10.29,z+2.94),(2.89,.29,.17))
            rails(p,(s*1.15,8.11 if z else 9.946),(s*1.15,10.37),z,3 if z else 1)
        for i in range(13):
            z=i*3.48+.7
            p.box("wall",(s*1.89,12.55,z),(.85,.31,.116))
        p.rod("copper",(s*1.69,11.92,BASE),(s*1.69,11.92,43),.105,n=10)
    # Leave 21 mm between the lift edge and both fixed floors.
    floor(p,0,9.757,WALK,2.45,3.472,"landing")
    floor(p,0,10.7065,0,2.45,1.573,"threshold")
    for z in (0,WALK):
        p.box("rail",(0,11.43,z+.011),(2.25,.09,.005),layer="threshold-mark")
        for side in (-1,1):
            p.box("oxide",(side*.86,11.05,z+.011),(.063,.64,.005),layer="threshold-mark")
    gallery(p,"l",4.28,27.21,3.44)
    gallery(p,"m",39.51,27.64,3.2)
    gallery(p,"u",48.04,28.1,3.2)
    for s in (-1,1):
        p.box("oxide",(s*11.52,14.28,30.82),(12,2.15,.28),-.32*s)
        for k in range(3):
            p.rod("alloy" if k else "copper",(s*5.37,15.82+.21*k,31.24),
                  (s*17.15,12+.21*k,31.24),.074,n=8)
        p.beam("steel",(s*5.51,14.61,29.26),(s*9.95,14.51,30.6),.2)
    crane(p)
    anchors(p)
    # The offset bridge hinge bears on fixed brackets above and below the
    # rotary actuators. Leave the path to the lift clear.
    for z in (36.09,40.71):
        p.box("steel",(1.04,9.22,z),(.69,2.55,.22),layer="pintle")
        p.rod("gunmetal",(1.04,8,z-.116),(1.04,8,z+.116),.52,n=20,layer="pintle")
    # Camera bracket and service hinge housing, set above the moving arm.
    p.box("steel",(3.54,9.02,41.38),(.71,2.99,.26))
    p.box("alloy",(3.53,7.94,41.7),(.34,.43,.32))
    p.socket("towerCam",(3.53,7.63,41.7))
    return p

def bridge(detail):
    p=Part("ARM","Crew access arm",(1.04,8,WALK),["G03","G15","G27"],detail)
    floor(p,0,5.32,WALK,1.86,5.36)
    p.box("deck",(0,2.57,WALK-.073),(1.1,.14,.146),layer="deck")
    # Narrow entry guard with a gap to the fixed barrier when swinging.
    for s in (-1,1):
        x=.89*s
        rails(p,(x,2.68),(x,7.89),WALK,6)
        p.box("oxide",(x,5.34,36.65),(.11,5.32,.14))
        for i in range(6):
            y=2.68+i*.866
            p.beam("oxide",(x,y,36.65),(x,y+.866,37.37),.081)
            p.beam("oxide",(x,y+.866,36.65),(x,y,37.37),.081)
            p.box("rail",(s*.73,y+.433,WALK+.015),(.071,.85,.012))
        for y in (3.46,3.91,5.42,6.94,7.86):
            p.box("beam",(x,y,38.68),(.098,.095,2.31))
        p.box("steel",(x,5.7,39.81),(.15,4.60,.15))
        p.box("lamp",(x*.84,4.2,39.72),(.12,1.26,.065))
        p.box("steel",(x*.81,2.99,37.95),(.13,.88,.75))
        if detail:
            for i in range(3):
                p.rod("alloy",(x,2.68,36.66+i*.19),(x,7.8,36.66+i*.19),.042,n=8)
    # The canopy stops short of the north-facing escape outlet during retraction.
    p.box("chalk",(0,5.7,39.94),(2.05,4.60,.09))
    for i in range(9):
        p.box("truss",(0,3.48+i*.55,39.86),(1.84,.1,.124))
    # Two rotary units are documented. Their exact placement is illustrative.
    for z in (36.47,40.04):
        p.rod("guard",(1.04,8,z-.24),(1.04,8,z+.23),.57,n=24)
        p.rod("gunmetal",(1.04,8,z+.23),(1.04,8,z+.33),.49,n=24)
        p.rod("oxide",(1.04,8,z+.33),(1.04,8,z+.53),.33,n=16)
    p.socket("crossing",(0,3.6,WALK))
    return p


def lift(detail):
    """G120 car during erection. All dimensions in metres are fitted estimates."""
    from math import atan2, hypot
    p=Part("LIFT","Bubble lift · installation study",(0,12.55,0),
           ["G03","G26","G120","G123","synthetic"],detail)
    # Existing moving platform and floor socket. The floor is level across
    # the doorway. No temporary protective wrapping or construction treads.
    p.box("deck",(0,12.55,-.085),(2.23,2.072,.122),layer="deck")
    p.box("lift_floor",(0,12.55,-.012),(2.19,2.07,.024),layer="deck")
    for side in (-1,1):
        p.box("truss",(side*1.055,12.55,-.24),(.12,2.072,.26))
    p.box("steel",(0,11.561,.002),(1.65,.087,.004))
    for i in range(4):
        p.box("alloy",(0,11.528+i*.019,.005),(1.60,.009,.003))
    if detail:
        for x in (-.55,0,.55):
            p.box("seam",(x,12.59,.0006),(.005,1.96,.0012))
        for y in (12.04,12.53,13.02):
            p.box("seam",(0,y,.0008),(2.10,.005,.0016))
    p.box("steel",(0,12.55,2.38),(2.23,2.072,.16))
    p.box("liner",(0,12.55,2.288),(2.07,2.04,.024))
    for x in (-.56,.56):
        p.box("carbon",(x,12.49,2.274),(.13,1.52,.019))
        p.box("flood",(x,12.49,2.264),(.091,1.48,.009))

    # Reflective side panels and folded edges. Keep the existing sliding
    # barrier inside the jambs with its full travel behind the header.
    for s in (-1,1):
        p.box("gunmetal",(s*1.079,12.55,1.15),(.061,2.047,2.30))
        for i in range(4):
            y=11.827+i*.49
            p.box("lift_panel" if i%2 else "lift_brush",(s*1.050,y,1.17),
                  (.022,.486,2.205),layer="panels")
            if detail:
                p.box("alloy",(s*1.038,y-.240,1.17),(.005,.004,2.201))
        p.box("steel",(s*1.038,12.55,.035),(.04,2.03,.070))
        p.box("chrome",(s*1.025,12.55,.074),(.02,2.027,.009))
        p.box("carbon",(s*.960,11.526,1.15),(.309,.022,2.30))
        p.box("steel",(s*.823,11.54,1.149),(.042,.042,2.298))
        p.box("alloy",(s*.808,11.540,1.15),(.016,.044,2.30))
        p.box("gunmetal",(s*1.047,11.66,1.15),(.013,.18,2.30))
    p.box("gunmetal",(0,11.541,2.188),(1.61,.049,.198))
    p.box("alloy",(0,11.533,2.078),(1.607,.035,.022))
    # The probable flush station is visible on the left in G120. The
    # controls and speaker are illustrative. No live floor values on it.
    p.box("steel",(-1.016,11.91,1.21),(.035,.272,1.52))
    p.box("alloy",(-.996,11.91,1.21),(.008,.255,1.496))
    p.box("seal",(-.989,11.91,1.53),(.009,.17,.073))
    if detail:
        for j in range(7):
            p.box("deck",(-.991,11.91,1.664+j*.009),(.009,.108,.004))
    for i,finish in enumerate(("guard","green")):
        z=1.13+.111*i
        p.rod("gunmetal",(-.993,11.91,z),(-.98,11.91,z),.035)
        p.rod(finish,(-.98,11.91,z),(-.974,11.91,z),.025)

    # Projected on G120. Return panes are planar facets, with unequal
    # lights above and below a common sash. Only the glazing transmits.
    def facet(a,b,left,right):
        x0,y0=a
        dx,dy=b[0]-x0,b[1]-y0
        width=hypot(dx,dy)
        angle=atan2(dy,dx)
        def cut(mat,l,r,bottom,top,thick,front=0,layer="frame"):
            f=(l+r)/2/width
            p.box(mat,(x0+dx*f+dy*front/width,y0+dy*f-dx*front/width,(top+bottom)/2),
                  (r-l,thick,top-bottom),angle,layer)
        L,R=left,width-right
        # The two short panes terminate above the central sill in the
        # photographic fit. The return step is estimated, not surveyed.
        sill=.128 if dy else .107
        cut("lift_enamel",0,width,0,sill,.08)
        cut("lift_enamel",0,width,1.722,2.29,.08)
        cut("alloy",0,width,1.771,1.788,.012,.043)
        cut("seal",0,width,2.078,2.221,.016,.043)
        for i in range(4):
            cut("steel",0,width,2.087+.033*i,2.101+.033*i,.024,.052)
        cut("steel",0,width,.015,.081,.011,.043)
        cut("lift_enamel",0,width,.815,.945,.08)
        cut("seal",0,width,.831,.842,.012,.042)
        if detail:
            cut("truss",0,width,.914,.92,.01,.043)
            cut("alloy",0,width,sill-.011,sill,.012,.044)
        for l,r in [(0,L),(R,width)]:
            cut("lift_enamel",l,r,sill,.815,.08)
            cut("lift_enamel",l,r,.945,1.722,.08)
        for lo,hi in [(sill,.815),(.945,1.722)]:
            cut("lift_glass",L,R,lo,hi,.010,layer="glazing")
            if detail:
                for bottom,top in [(lo,lo+.012),(hi-.012,hi)]:
                    cut("rubber",L,R,bottom,top,.024,.006)
                for l,r in [(L,L+.011),(R-.011,R)]:
                    cut("rubber",l,r,lo+.012,hi-.012,.024,.006)
    facet((-.61,13.54),(.61,13.54),.065,.065)
    facet((-1.054,13.386),(-.61,13.54),.165,.073)
    facet((.61,13.54),(1.054,13.386),.073,.165)
    for s in (-1,1):
        p.box("lift_panel",(s*.61,13.481,1.143),(.119,.093,2.286))
        p.box("steel",(s*.568,13.432,1.143),(.019,.013,2.286))
        p.box("chrome",(s*.656,13.431,1.143),(.015,.013,2.286))
    p.socket("floor",(0,12.55,0))
    return p

def gate(detail):
    """Illustrative vertical lift barrier. Stowed 1.15 m above this pivot."""
    p=Part("GATE","Lift safety bar",(0,11.601,.99),["G26","synthetic"],detail)
    p.box("rail",(0,11.601,.99),(1.92,.066,.102))
    for i in range(-6,7):
        p.box("carbon",(i*.14,11.601,.99),(.067,.068,.103))
    for s in (-1,1):
        p.box("steel",(.971*s,11.601,.99),(.127,.121,.154))
        p.box("beacon",(.878*s,11.64,.99),(.058,.031,.071))
    return p

def mount(detail):
    p=Part("MOUNT","Mobile launch pedestal",(0,0,0),
           ["G15","G26","G28","G17","G38","G41","G34","R01","R04","R12","synthetic"],detail)
    service=Part("SERVICE","Fixed approach and exhaust passage",(0,0,0),
                 ["G15","G17","G26","G38","G42","G142","G143","synthetic"],detail)
    sign(service)
    service_stair(service,p,rails)
    # Use the documented early 19.5 m pedestal as a proxy for the current unit.
    p.layer="platform"
    for s in (-1,1):
        p.box("paving",(s*7.739,0,-.32),(4.022,5.82,.64))
        p.box("paving",(0,s*6.33,-.32),(19.5,6.84,.64))
    skirt(p)
    # Only the short sill travels. The far edge remains 22 mm from the fixed floor.
    p.box("deck",(0,9.813,-.06),(2.396,.17,.12),layer="sill")
    p.layer="frame"
    for s in (-1,1):
        for v in (-1,1):
            p.box("shade",(s*3.92,v*1.96,-.42),(1.32,.89,1.74))
            p.box("steel",(s*3.92,v*1.96,.36),(1.32,.86,.21))
            p.box("guard",(s*3.92,v*1.96,.481),(1.37,.89,.095))
            p.beam("truss",(s*3.92,v*3.8,-2.2),(s*3.92,v*1.95,-.45),.55)
            p.box("wall",(v*7.07,s*5.83,-1.89),(2.29,4.82,3.12))
            p.box("leaf",(v*3.164,s*9.69,-1.569),(.94,.019,1.26))
            p.box("shade",(v*3.164,s*9.712,-1.569),(.618,.032,.983))
        p.box("steel",(0,s*3.03,-1.917),(18.95,.24,3.224))
        p.box("gunmetal",(s*5.87,0,-1.933),(.29,6.03,3.242))
        for j in range(21):
            x=-9.04+j*.904
            p.box("flute",(x,s*9.728,-.451),(.061,.124,.807),layer="cleat")
        p.rod("wall",(-9.66,s*9.739,-.19),(9.66,s*9.739,-.19),.123,n=12,layer="plumbing")
        # The aft header takes the place of the rail alongside each bank.
        if s<0:
            rails(p,(-8.15,-9.49),(-1.24,-9.49),0,5)
            rails(p,(1.24,-9.49),(9.54,-9.49),0,6)
        else:
            for side in (-1,1):
                rails(p,(side*5.94,9.49),(side*9.54,9.49),0,3)
                rails(p,(side*1.24,9.49),(side*1.89,9.49),0,1)
        rails(p,(s*9.54,-9.49),(s*9.54,9.49),0,14)
        rails(p,(s*1.15,8.11),(s*1.15,9.852),0,3)
        p.box("rail",(.831*s,6.145,.016),(.042,4.91,.006),layer="walkway")
        for y in (4.42,6.19,7.96):
            p.beam("ceramic",(s*.23,y,.018),(0,y+.23,.018),.058,.008,layer="walkway")
        for k in range(9):
            y=-8.31+2.13*k
            p.box("rail",(s*8.45,y,.013),(.093,1.19,.018))
            p.box("lamp",(s*9.55,y,-.55),(.095,.52,.095))
    # Fixed service face, downcomers and water headers in the G15 views.
    service.layer="apron"
    service.box("wall",(0,-13.082,BASE/2-.1),(13.69,6.346,-BASE-.14))
    service.box("guard",(0,-13.082,-.09),(13.72,6.336,.16))
    service.box("chalk",(0,-16.31,BASE*.5-.07),(12.91,.18,-BASE-.93))
    rails(service,(-6.7,-16.07),(6.7,-16.07),0,12)
    for s in (-1,1):
        x=s*3.92
        for dx in (-.232,.232):
            p.box("steel",(x+dx,2.56,.38),(.106,.364,.739),layer="tie")
            p.rod("gunmetal",(x+dx-.06,2.56,.67),(x+dx+.06,2.56,.67),.129,n=12,layer="tie")
        rails(service,(s*6.72,-16.07),(s*6.72,-10.1),0,4)
    for s in (-1,1):
        for v in (-1,1):
            service.box('steel',(s*9,v*9,BASE-.105),(1.655,1.673,.21),layer='anchor')
    suppression(p,service)
    return [p,service]


def pad(detail):
    return [*mount(detail),*carrier(detail),tower(detail),bridge(detail),lift(detail),gate(detail),services(detail),tether(detail),lightning(detail),apron(detail),
            *works(detail),*first_pad(detail)]
