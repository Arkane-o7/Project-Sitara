"""SLP external water banks from G17 and G38. Jet deflection is illustrative."""
from math import pi, sin, cos


def suppression(mount,service):
    # Four elevated rows. Instrument datum is at the centre of each exit row.
    for i,(x,north) in enumerate([(-3.92,-10.12),(3.92,-10.12),(-3.92,9.405),(3.92,9.405)]):
        p=mount if north>0 else service
        sign=-1 if north>0 else 1
        y=north-.49 if sign>0 else north+.221
        p.socket('spray'+str(i),(x,north,1.48))
        p.layer='header'
        tube=.383 if sign>0 else .205
        p.rod("guard",(x-1.79,y,.61),(x+1.79,y,.61),tube,n=20)
        for s in (-1,1):
            edge=x+1.79*s
            p.rod("guard",(edge,y,.61),(edge+.127*s,y,.61),tube,tube*.81,n=20)
            p.rod("oxide",(edge+.127*s,y,.61),(edge+.15*s,y,.61),tube*.81,.085,n=20)
            p.box("truss",(x+s*1.19,y,.24),(.142,1.52*tube,.48))
            p.box("steel",(x+s*1.19,y,.053),(.37,1.71*tube,.118))
        # Three swept supply lines per bank in the front views.
        for j in (-1,0,1):
            u=x+.47*j
            if sign<0:
                p.rod("guard",(u,y,-.31),(u,y,.61),.131,n=12)
                p.rod("oxide",(u,y,.21),(u,y,.28),.168,n=12)
                continue
            p.rod("guard",(u,y,.61),(u,y-.992*sign,.61),.186,n=12)
            def elbow(a):
                return (u,y-sign*(.992+.49*sin(a)),.12+.49*cos(a))
            steps=5 if p.detail else 2
            for k in range(steps):
                p.rod("guard",elbow(pi*k/(2*steps)),elbow(pi*(k+1)/(2*steps)),.186,n=12)
            p.rod("guard",elbow(pi/2),(u,y-sign*1.482,-.35),.186,n=12)
            if p.detail:
                p.rod("oxide",(u,y-.67*sign,.61),(u,y-.78*sign,.61),.229,n=16)
        p.rod("guard",(x-1.63,y,1.37),(x+1.63,y,1.37),.124,n=12)
        for k in range(-7,8):
            u=x+.218*k
            p.rod("guard",(u,y,.61+tube*.81),(u,y,1.391),.067,n=10)
            p.rod("guard",(u,y,1.391),(u,y+.10*sign,1.48),.066,n=10)
            p.rod("guard",(u,y+.10*sign,1.48),(u,north-sign*.108,1.48),.068,n=10)
            p.rod("steel",(u,north-sign*.108,1.48),(u,north,1.48),.074,.058,
                  n=10 if p.detail else 6,layer="outlet")
            if p.detail:
                p.rod("oxide",(u,y,1.02),(u,y,1.06),.088,n=10)
    # G26 fixed civil works. No depth is inferred from the quoted pile length.
    # Estimated buried curve and hot-gas return. The duct sockets remain at
    # the centre of the visible *above-grade* discharge envelope.
    p=service
    p.layer="diverter"
    profile=[(0,-8.92),(.58,-9.22),(1.64,-10.44),(2.87,-11.89),(4.32,-12.83),
             (5.66,-13.18),(7.35,-13.14),(8.73,-12.04),(9.86,-9.25)]
    for sign in (-1,1):
        for (u,z),(v,w) in zip(profile,profile[1:]):
            ends=[(sign*u,z),(sign*v,w),(sign*v,w-.38),(sign*u,z-.38)]
            verts=[(x,y,h) for y in [-2.855,2.855] for x,h in ends]
            faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
            p.geo('gunmetal',verts,faces if sign>0 else [f[::-1] for f in faces])
        for y in (-3,3):
            p.box("shade",(sign*5.01,y,-11.17),(10.02,.283,5.114),layer="duct-wall")
            if p.detail:
                for k in range(7):
                    p.box("steel",(sign*(.64+1.436*k),y,-8.659),(1.402,.306,.084),layer="duct-wall")
        p.box('seal',(sign*10.,0,-11.19),(.28,5.72,5.102),layer='duct-wall')
        p.box('seal',(sign*4.99,0,-13.81),(10.,6.23,.16),layer='duct-wall')
        p.socket("ductW" if sign<0 else "ductE",(sign*9.86,0,-5.13))
