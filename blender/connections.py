"""Ground service reconstruction. See research/pad.md, G15, G17, G32–33.
All latch geometry, locations and travel are illustrative. Units are metres.
"""
from math import cos, sin, tau
from mathutils import Vector
from geometry import Part

AXIS=(.42,7.45,0)
LOW=(0,2.56,.67)
# Socket centres in the vehicle frame at the mated face. Each pair uses
# the same basis, so a coarser tessellation cannot open up a gap.
RUNS=(("LC","lower",11.34),("LC","upper",21.52),("CY","cryo",30.94))
FEET=(("HS.1","west",-3.92),("HS.2","east",3.92))


def joint(p,name,centre,angle,scale,flight):
    n=Vector((-sin(angle),cos(angle),0))
    t=Vector((cos(angle),sin(angle),0))
    def at(d=0,u=0,v=0):
        return centre+scale*(d*n+u*t+Vector((0,0,v)))
    layer="receiver" if flight else "coupling"
    def ring(mat,a,b,r,s=None):
        p.rod(mat,at(a),at(b),scale*r,scale*(s if s else r),24 if p.detail else 12,layer)
    if flight:
        ring("alloy",-.178,-.096,.202,.19)
        ring("gunmetal",-.096,-.044,.16)
        ring("oxide",-.044,-.013,.203)
        ring("seal",-.013,0,.18)
    else:
        ring("steel",0,.042,.18)
        ring("guard",.042,.095,.207)
        ring("alloy",.095,.246,.166,.121)
        ring("steel",.246,.274,.137)
    if p.detail:
        for j in range(8):
            u,v=.181*cos(tau*j/8),.181*sin(tau*j/8)
            z=-.059 if flight else .09
            p.rod("alloy",at(z,u,v),at(z+.022,u,v),.013*scale,n=6,layer=layer)
    p.socket(name,centre)
    return at


def interface(p,run,flight):
    _,name,z=run
    a=.194
    return joint(p,name,Vector((-2.15*sin(a),2.15*cos(a),z)),a,1,flight)


def lower(p,foot,flight):
    _,name,x=foot
    return joint(p,name,Vector((x,1.71,3.08)),0,.73,flight)


def receivers(p):
    p.evidence.extend(["G32","G33"])
    for run in RUNS:
        if p.id==run[0]:
            interface(p,run,True)
    for foot in FEET:
        if p.id==foot[0]:
            lower(p,foot,True)


def anchors(p):
    """The brackets stay on the shaft throughout travel."""
    x,y,_=AXIS
    for _,_,z in RUNS:
        p.box("steel",(x,9.65,z-.41),(.86,1.78,1.98),layer="bracket")
        for h in (z-1.395,z+.646):
            p.box("steel",(x,8.5,h),(.59,2.1,.23),layer="bracket")
            p.rod("gunmetal",(x,y,h-.13),(x,y,h+.13),.412,n=20,layer="bracket")
        p.beam("truss",(x,y,z-1.53),(x,10.38,z-2.66),.23,layer="bracket")
        for s in (-1,1):
            p.rod("alloy",(x+s*.26,8.65,z+.75),(x+s*.26,10.69,z+1.36),.081,n=10,layer="bracket")


def services(detail):
    p=Part("UMB","Upper and lower service arms",AXIS,["G15","G17","G32","G33","synthetic"],detail)
    x,y,_=AXIS
    for run in RUNS:
        z=run[2]
        at=interface(p,run,False)
        p.rod("gunmetal",(x,y,z-1.2645),(x,y,z+.5155),.246,n=20,layer="hinge")
        for h in (-1.09,.34):
            p.rod("guard",(x,y,z+h-.129),(x,y,z+h+.129),.364,n=18,layer="hinge")
        def beam(t,k=0,r=0):
            return Vector((x+.251*k-(x+.444)*t,y-4.546*t,z-.282+r))
        for k in (-1,1):
            a,b=beam(0,k),beam(1,k)
            p.beam("truss",a,b,.134,layer="boom")
            p.beam("steel",beam(0,k,-.813),b,.098,layer="boom")
            for i in range(6):
                f=i/6
                p.beam("steel",beam(f,k,-.813*(1-f)),beam(f+1/6,k),.059,layer="boom")
        p.beam("steel",beam(1),at(.163,0,-.13),.115,layer="boom")
        for i in range(1,7):
            a,b=beam(i/6,-1),beam(i/6,1)
            p.beam("steel",a,b,.131,layer="boom")
            p.box("oxide",beam(i/6,0,.18),(.622,.073,.36),layer="boom")
        for j in (-1,0,1):
            tip=at(.264,j*.083,.047 if not j else -.018)
            elbow=beam(1,j*.707,.306)
            joint=beam(0,j*.707,.306)
            color="alloy" if j<=0 else "copper"
            p.rod(color,joint,elbow,.062,n=10,layer="pipes")
            p.rod("gunmetal",elbow,tip,.047,n=10,layer="pipes")
            p.rod("alloy",tip,tip.lerp(elbow,.16),.058,n=12,layer="pipes")
        # Sagging lead under the rigid line. It remains on the moving arm.
        a=beam(.34,1,-.383)
        b=at(.224,.097,-.076)
        count=18 if detail else 9
        for i in range(count):
            def pt(t):
                return a.lerp(b,t)+Vector((.14,0,-.86))*(4*t*(1-t))
            p.rod("chalk",pt(i/count),pt((i+1)/count),.032,n=6,layer="lead")
    return p


def tether(detail):
    """Two short launch plugs on common idealised spring-return rockers."""
    p=Part("T0","Booster checkout leads",LOW,["G15","G17","G33","synthetic"],detail)
    for foot in FEET:
        x=foot[2]
        at=lower(p,foot,False)
        for j in (-1,1):
            a=Vector((x+j*.086,LOW[1],LOW[2]))
            b=at(.263,j*.072)
            p.rod("gunmetal",a,b,.033,n=8,layer="rocker")
            c=a
            count=14 if detail else 7
            for i in range(1,count+1):
                t=i/count
                q=a.lerp(b,t)+Vector((j*.098,.294,-.226))*(4*t*(1-t))
                p.rod("chalk" if j<0 else "rubber",c,q,.032,n=7,layer="lead")
                c=q
        p.rod("oxide",(x-.1715,*LOW[1:]),(x+.1715,*LOW[1:]),.099,n=14,layer="rocker")
    return p
