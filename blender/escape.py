"""Stowed crew escape hardware. See research/geometry.md for the reference fit."""
from math import cos, pi, sin, tau
from mathutils import Vector
from geometry import polar

# Shared by the shell and conformal paint. The +Y crew access stays below the shoulder.
SHOULDER = [(39.87,2.22),(40.43,2.22),(40.82,2.18),(41.29,2.045),
            (41.78,1.83),(42.16,1.57),(42.44,1.32),(44.50,.48),(44.66,.46)]


def fin(p, angle):
    """Folded lattice. Clip both families of webs to the chamfered frame."""
    base = 37.72
    half, height, bevel = .79, 2.03, .48
    corners = [(-half,0),(half,0),(half,height-bevel),(half-bevel,height),
               (-half+bevel,height),(-half,height-bevel)]

    def point(x,y,r):
        return Vector(polar(angle+x/2.31,r,base+y))

    def web(a,b,width,depth,mat):
        # Split longer runs to keep the inner face clear of the round shell.
        u,v = a
        dx,dy = b[0]-u,b[1]-v
        length = (dx*dx+dy*dy)**.5
        if length < .01:
            return
        steps = 1+int(abs(dx)/.31)
        w = width/(2*length)
        verts = [point(u+dx*i/steps-dy*k, v+dy*i/steps+dx*k, 2.335+d)
                 for i in range(steps+1) for k,d in
                 [(-w,-depth/2),(w,-depth/2),(w,depth/2),(-w,depth/2)]]
        faces = [(i+j,i+(j+1)%4,i+4+(j+1)%4,i+4+j)
                 for i in range(0,4*steps,4) for j in range(4)]
        faces.extend([(3,2,1,0),tuple(range(4*steps,4*steps+4))])
        p.geo(mat,verts,faces,"fins")

    edges = list(zip(corners,corners[1:]+corners[:1]))
    for a,b in edges:
        web(a,b,.06,.15,"alloy")
    for sign in (-1,1):
        for i in range(-2,10):
            hits = []
            for (x,y),(X,Y) in edges:
                f = y-sign*x-i*.36
                g = Y-sign*X-i*.36
                if (f<0) != (g<0):
                    t = f/(f-g)
                    hits.append((x+t*(X-x),y+t*(Y-y)))
            if len(hits)==2:
                web(*hits,.030,.085,"steel")
    for side in (-1,1):
        x = side*.60
        p.box("chalk",point(x,-.065,2.275),(.18,.19,.28),angle+x/2.31,layer="fins")
        for mat,span,r in [("gunmetal",.185,.065),("alloy",.115,.09)]:
            p.rod(mat,point(x-span,0,2.34),point(x+span,0,2.34),r,n=12,layer="fins")
        if p.detail:
            p.rod("alloy",point(side*.7,1.38,2.215),point(side*.7,1.38,2.431),
                  .055,layer="fins")


def outlet(p,angle,root,exit,radius,layer):
    """Turn a hollow bell around its canted axis, with a recessed throat."""
    a,b = [Vector(polar(angle,r,z)) for r,z in (root,exit)]
    axis = b-a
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
    for i in range(4):
        a = i*pi/2
        fin(p,a+pi/4)
        outlet(p,a,(2.14,40.32),(2.625,39.59),.306,"shroud_bells")
        outlet(p,a,(.40,46.89),(1.044,46.35),.242,"tower_bells")
        outlet(p,a,(.40,48.73),(.665,48.46),.144,"upper_ports")
        # Paired jacket rails pass between mounts.
        for sign in (-1,1):
            az = a+sign*.67
            p.rod("chalk",polar(az,.459,44.64),polar(az,.459,51.65),
                  .024,n=8,layer="mast")
        if i!=1:
            for z in (34.68,37.61):
                p.box("chalk",polar(a,2.238,z),(.14,.76,.22),a,layer="skin")
                p.box("alloy",polar(a,2.31,z-.07),(.016,.64,.035),a,layer="skin")
