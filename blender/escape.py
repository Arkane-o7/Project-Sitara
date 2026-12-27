"""Articulated crew escape hardware. See research/geometry.md for the reference fit."""
from math import cos, pi, radians, sin, sqrt, tan, tau
from mathutils import Vector
from geometry import polar

# Shared by the shell and conformal paint. The +Y crew access stays below the shoulder.
SHOULDER = [(39.87,2.22),(40.43,2.22),(40.82,2.18),(41.29,2.045),
            (41.78,1.83),(42.16,1.57),(42.44,1.32),(44.50,.48),(44.66,.46)]


def fin(p, angle, index):
    """H10 figs 2–4. The pin axes are straight and parallel at both trunnions."""
    base, radius = 37.72, 2.305
    radial = polar(angle,1,0)
    tangent = Vector((-sin(angle),cos(angle),0))
    panel,cylinder,rod = (f"grid{index}{s}" for s in "abc")
    n = 16 if p.detail else 8

    def point(x,y,d=0):
        return tangent*x+radial*(radius+d)+Vector((0,0,base+y))

    p.socket(f"hinge{index}",point(0,0))
    p.socket(f"axis{index}",point(1,0))
    p.socket(f"damper{index}",point(0,1.38))
    p.socket(f"eye{index}",point(0,.34))
    half, height, sill = .752, 2.03, .12
    corners = [(-half,sill),(half,sill),(half,height),(-half,height)]

    def web(a,b,width,depth,mat):
        u,v = a
        dx,dy = b[0]-u,b[1]-v
        length = (dx*dx+dy*dy)**.5
        if length < .01:
            return
        w = width/(2*length)
        verts = [point(x-dy*k,y+dx*k,d)
                 for x,y in (a,b) for k,d in
                 [(-w,-depth/2),(w,-depth/2),(w,depth/2),(-w,depth/2)]]
        p.geo(mat,verts,[(j,(j+1)%4,4+(j+1)%4,4+j) for j in range(4)]+
              [(3,2,1,0),(4,5,6,7)],panel)

    edges = list(zip(corners,corners[1:]+corners[:1]))
    for a,b in edges:
        web(a,b,.056,.13,"chalk")
    for sign in (-1,1):
        for i in range(-2,10):
            hits = []
            for (x,y),(X,Y) in edges:
                f = y-sign*x-sill-i*.376
                g = Y-sign*X-sill-i*.376
                if (f<0) != (g<0):
                    t = f/(f-g)
                    hits.append((x+t*(X-x),y+t*(Y-y)))
            if len(hits)==2:
                web(*hits,.024,.082,"graphite")

    # The two clevises remain on the fairing. Each central lug moves
    # with the panel. Both hydraulic barrels share a rotation, as do
    # their two sliding rods. All three bodies are posed by the pilot.
    def pin(x,y,halfspan,r,mat,layer):
        p.rod(mat,point(x-halfspan,y),point(x+halfspan,y),r,n=n,layer=layer)

    def seat(mat,x,y,halfwidth,halfheight,outside):
        # Sink the base into the 2.16–2.22 m wall without breaking the
        # inside surface. Both ends lie on the same cylindrical datum.
        left,right=x-halfwidth,x+halfwidth
        profile=[(left,sqrt(2.195**2-left**2)-radius),(left,outside),
                 (right,outside),(right,sqrt(2.195**2-right**2)-radius)]
        verts=[point(x,h,d) for h in (y-halfheight,y+halfheight) for x,d in profile]
        p.geo(mat,verts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),
                          (2,3,7,6),(3,0,4,7)],"hinges")

    for side in (-1,1):
        x = side*.575
        seat("chalk",x,-.145,.145,.074,.018)
        for dx in (-.104,.104):
            p.box("steel",point(x+dx,-.072,-.018),(.122,.047,.166),angle,layer="hinges")
            pin(x+dx,0,.024,.058,"alloy","hinges")
        pin(x,0,.074,.056,"gunmetal",panel)
        p.box("alloy",point(x,.073),(.054,.12,.106),angle,layer=panel)
        x = side*.842
        seat("ceramic",x,1.38,.083,.06,-.085)
        p.box("chalk",point(x+side*.073,1.38,-.042),(.16,.03,.12),angle,layer="hinges")
        pin(x,1.38,.056,.052,"steel",cylinder)
        pin(side*.811,.34,.071,.049,"alloy",panel)
        p.rod("steel",point(x,1.355),point(x,.58),.034,n=n,layer=cylinder)
        p.rod("alloy",point(x,.34),point(x,1.13),.018,n=n,layer=rod)
        if p.detail:
            for h in (.61,.66,1.26,1.31):
                p.rod("alloy",point(x,h-.012),point(x,h+.012),.042,n=n,layer=cylinder)
            pin(x,.34,.05,.029,"gunmetal",rod)
            for h in (.25,.87,1.54,1.98):
                p.rod("alloy",point(side*half,h,.06),point(side*half,h,.071),
                      .024,n=8,layer=panel)
    # Central upper stow stop and thermal pad.
    p.box("ceramic",point(0,height,-.103),(.057,.214,.132),angle,layer="hinges")
    p.box("gunmetal",point(0,height,-.073),(.008,.172,.087),angle,layer="hinges")


def outlet(p,angle,root,exit,radius,layer,name):
    """Turn a hollow bell around its canted axis, with a recessed throat."""
    a,b = [Vector(polar(angle,r,z)) for r,z in (root,exit)]
    axis = b-a
    p.socket(name,b)
    p.socket(name+'Axis',b+axis.normalized())
    u = Vector((-sin(angle),cos(angle),0))
    v = axis.normalized().cross(u)
    n = 32 if p.detail else 16
    # The two clients slice glTF primitives per material. Each lining, lip
    # and jacket must therefore be a solid with a closed wall of its own.
    profiles = [
        ("ceramic",[(0,.69),(.19,.85),(.36,.85),(.45,.63),(.45,.52),(0,.52)]),
        ("steel",[(.45,.63),(.56,.63),(.56,.52),(.45,.52)]),
        ("ceramic",[(.56,.63),(.89,.96),(.89,.872),(.56,.52)]),
        ("alloy",[(.89,.96),(.9,1),(1,1),(1,.83),(.89,.80)]),
        ("black",[(.45,.52),(.56,.52),(.89,.872),(.89,.80),(.57,.46),(.45,.46)]),
    ]
    for mat,profile in profiles:
        verts = [a+t*axis+radius*r*(cos(j*tau/n)*u+sin(j*tau/n)*v)
                 for t,r in profile for j in range(n)]
        faces = []
        for i in range(len(profile)):
            start,end = i*n,(i+1)%len(profile)*n
            for j in range(n):
                k = (j+1)%n
                faces.append((start+j,start+k,end+k,end+j))
        p.geo(mat,verts,faces,layer)
    p.rod("black",a+.44*axis,a+.46*axis,radius*.48,n=n,layer=layer)


def hardware(p):
    # H03 and H07. Use the earlier motor cant while retaining the lip
    # locations from the modern stack view. The pitch axis is illustrative.
    slope = 1/tan(radians(31))
    outlet(p,pi,(.412,51.15),(.572,51.15),.082,"pitch_bell","pitch")
    for i in range(4):
        a = i*pi/2
        fin(p,a+radians(40),i)
        outlet(p,a,(2.14,39.59+.485*slope),(2.625,39.59),.306,"shroud_bells",f"hem{i}")
        outlet(p,a,(.40,46.35+.644*slope),(1.044,46.35),.242,"tower_bells",f"lem{i}")
        outlet(p,a,(.40,48.725),(.665,48.46),.144,"upper_ports",f"cjm{i}")
        # Paired jacket rails pass between mounts.
        for sign in (-1,1):
            az = a+sign*.67
            p.rod("chalk",polar(az,.459,44.64),polar(az,.459,51.65),
                  .024,n=8,layer="mast")
        if i!=1:
            for z in (34.68,37.61):
                p.box("chalk",polar(a,2.238,z),(.14,.76,.22),a,layer="skin")
                p.box("alloy",polar(a,2.31,z-.07),(.016,.64,.035),a,layer="skin")
