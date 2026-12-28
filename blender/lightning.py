"""Original SLP lightning protection model after G26, G15. Metres, deck datum."""
from geometry import Part

# Estimated from an oblique image fit. See the pad review for uncertainties.
CENTRES=[(-46,-49),(46,-49),(46,69),(-46,69)]
PLINTH=2.7
COLLAR=PLINTH+120
TIP=COLLAR+10.8
from yard_path import BASE


def width(h):
    return 17.3-.168*min(41,h)-.105*min(46,max(0,h-41))-.074*max(0,h-87)


def cable(p,a,b,sag):
    prev=a
    segments=24 if p.detail else 10
    for i in range(1,segments+1):
        t=i/segments
        end=tuple((1-t)*v+t*w for v,w in zip(a,b))
        end=(*end[:2],end[2]-4*sag*t*(1-t))
        p.rod("gunmetal",prev,end,.037,n=5,layer="cables")
        prev=end


def lightning(detail):
    p=Part("LPS","Lightning protection · four towers",(0,0,0),["G15","G26","G34","G36","synthetic"],detail)
    for index,(x,y) in enumerate(CENTRES):
        inward=-1 if x>0 else 1
        corners=[(-1,-1),(1,-1),(1,1),(-1,1)]
        def at(j,h):
            sx,sy=corners[j%4]
            r=width(h)/2
            return (x+r*sx,y+r*sy,BASE+h)
        def member(mat,a,b,side):
            p.beam(mat,a,b,side,layer="masts")
        # G34 P20 and P21 show four separate feet and the ladder enclosure.
        p.box("concrete",(x,y,BASE-.068),(19.42,19.42,.136),layer="apron")
        p.box("chalk",(x,y-3.43,BASE+1.88),(4.51,3.44,3.76),layer="shelter")
        p.box("wall",(x,y-3.43,BASE+3.81),(4.95,3.87,.17),layer="shelter")
        p.box("shade",(x,y-5.16,BASE+2.04),(1.35,.04,1.13),layer="shelter")
        p.box("steel",(x+2.26*inward,y-3.1,BASE+1.19),(.081,1.36,2.38),layer="shelter")
        levels=(3.04,12.52,22.2,31.7,41.45,51.35,61.1,70.2,78.9,87.5,96.3,105.1,113.7,COLLAR-.22)
        for j in range(4):
            a=at(j,levels[0])
            p.box("concrete",(*a[:2],BASE+PLINTH/2),(2.3,2.3,PLINTH),layer="foundations")
            p.box("steel",(*a[:2],BASE+PLINTH+.245),(1.39,1.39,.49),layer="masts")
            for i,(h,k) in enumerate(zip(levels,levels[1:])):
                color="oxide" if i in (0,1,4,5,8,9,11,12) else "chalk"
                a,b,c,d=at(j,h),at(j+1,h),at(j,k),at(j+1,k)
                member(color,a,c,.25 if h<41 else .158)
                member(color,a,b,.155)
                midpoint=tuple((cx+dx)/2 for cx,dx in zip(c,d))
                for start,stop in ((a,c),(b,d)):
                    member(color,start,midpoint,.129)
                    if detail or i<5:
                        v=tuple((aa+bb)*.5 for aa,bb in zip(start,midpoint))
                        w=tuple((aa+bb)*.5 for aa,bb in zip(start,stop))
                        member(color,v,w,.083)
                        member(color,v,stop,.092)
                        if detail:
                            member(color,v,tuple((aa+bb)*.5 for aa,bb in zip(stop,midpoint)),.078)
                if detail:
                    p.box("steel",a,(.42,.31,.46),layer="fixings")
        # Separate end fittings keep the painted structural span measurable.
        p.box("alloy",(x,y,BASE+COLLAR-.14),(3.58,3.58,.28),layer="masts")
        for j,h in enumerate((41.45,87.5,COLLAR)):
            span=width(h)+(2.96 if j==0 else 2.46)
            z=BASE+h
            name="landing"+str(j+1)
            p.box("deck",(x,y,z),(span,span,.2),layer=name)
            for sign in (-1,1):
                u=span*.47*sign
                for h2 in (.95,.51) if detail else (.95,):
                    p.box("steel",(x+u,y,z+h2),(.046,span,.05),layer=name)
                    p.box("steel",(x,y+u,z+h2),(span,.046,.05),layer=name)
                for k in range(-2,3):
                    v=span*.235*k
                    p.box("steel",(x+u,y+v,z+.52),(.06,.06,1.01),layer=name)
                    p.box("steel",(x+v,y+u,z+.52),(.06,.06,1.01),layer=name)
        p.rod("alloy",(x,y,BASE+COLLAR),(x,y,BASE+TIP),.61,.46,12,"leads")
        for j in range(16 if detail else 8):
            h=TIP-.18-j*(.41 if detail else .82)
            p.rod("gunmetal",(x,y,BASE+h),(x,y,BASE+h+.17),.77,.62,10,"leads")
        p.rod("beacon",(x,y,BASE+TIP-.08),(x,y,BASE+TIP+.1),.26,n=8,layer="lamps")
        for u in (-.54,.54):
            p.box("steel",(x+u,y,BASE+62),(.12,.13,120),layer="ladder")
        if detail:
            for h in range(3,122):
                p.box("steel",(x,y,BASE+h),(1.15,.057,.064),layer="ladder")
        for h in (12.52,22.2,31.7,41.45,51.35,61.1):
            z=BASE+h
            cy=y+(1 if y<0 else -1)*width(h)*.352
            cx=x+width(h)*.242*inward
            p.box("deck",(cx,cy,z),(3.67,3.17,.14),layer="catwalks")
            p.beam("steel",(cx,cy,z),(x,y,z),.22,layer="catwalks")
            p.box("beam",(cx,cy,z+1.23),(2.78,2.16,2.46),layer="lamps")
            for u in (-.94,0,.94):
                for v in (.68,1.63):
                    sy=-1 if y>0 else 1
                    p.box("gunmetal",(cx+u,cy+sy*1.14,z+v),(.91,.31,.88),layer="lamps")
                    p.rod("flood",(cx+u,cy+sy*1.28,z+v),(cx+u,cy+sy*1.36,z+v),
                          .34,.36,n=10 if detail else 6,layer="lamps")
        nx,ny=CENTRES[(index+1)%4]
        cable(p,(x,y,BASE+TIP-.2),(nx,ny,BASE+TIP-.2),2.45)
        cable(p,(x,y,BASE+COLLAR+4.1),(nx,ny,BASE+COLLAR+4.1),4.4)
    return p
