"""Original SLP lightning protection model after G26, G15. Metres, deck datum."""
from geometry import Part

# Estimated from an oblique image fit. See the pad review for uncertainties.
CENTRES=[(-42,-65),(42,-65),(42,36),(-42,36)]
BASE=-8.6


def width(h):
    return 16.6-.195*min(36,h)-.123*min(42,max(0,h-36))-.061*max(0,h-78)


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
    p=Part("LPS","Lightning protection · four towers",(0,0,0),["G15","G26"],detail)
    for index,(x,y) in enumerate(CENTRES):
        inward=-1 if x>0 else 1
        corners=[(-1,-1),(1,-1),(1,1),(-1,1)]
        def at(j,h):
            sx,sy=corners[j%4]
            r=width(h)/2
            return (x+r*sx,y+r*sy,BASE+h)
        def member(mat,a,b,side):
            p.beam(mat,a,b,side,layer="masts")
        p.box("concrete",(x,y,BASE+1.19),(17.6,17.6,2.38),layer="masts")
        p.box("chalk",(x,y,BASE+2.42),(16.8,16.8,.19),layer="masts")
        levels=(2.5,8,14,21,29,35.55,44,51,58,65,72,77.18,86,93,100,107,113)
        for j in range(4):
            p.box("steel",at(j,2.65),(1.35,1.35,.64),layer="masts")
            for i,(h,k) in enumerate(zip(levels,levels[1:])):
                color="oxide" if i in (2,4,5,11,15) else "chalk"
                a,b,c,d=at(j,h),at(j+1,h),at(j,k),at(j+1,k)
                member(color,a,c,.21 if h<37 else .154)
                member(color,a,b,.139)
                member(color,a,d,.097)
                if detail or i<6:
                    member(color,b,c,.097)
                if detail and i<10:
                    middle=tuple((aa+bb)/2 for aa,bb in zip(a,b))
                    high=tuple((aa+bb)/2 for aa,bb in zip(c,d))
                    member(color,middle,high,.081)
                    p.box("steel",a,(.38,.28,.43),layer="fixings")
        for h in (35.55,77.18,113):
            span=width(h)+2.7
            z=BASE+h
            p.box("deck",(x,y,z),(span,span,.2),layer="catwalks")
            for sign in (-1,1):
                u=span*.47*sign
                for h2 in (.95,.51) if detail else (.95,):
                    p.box("steel",(x+u,y,z+h2),(.046,span,.05),layer="catwalks")
                    p.box("steel",(x,y+u,z+h2),(span,.046,.05),layer="catwalks")
                for k in range(-2,3):
                    v=span*.235*k
                    p.box("steel",(x+u,y+v,z+.52),(.06,.06,1.01),layer="catwalks")
                    p.box("steel",(x+v,y+u,z+.52),(.06,.06,1.01),layer="catwalks")
        p.rod("alloy",(x,y,BASE+113),(x,y,BASE+120),.57,.36,12,"masts")
        for h in range(114,120):
            p.rod("gunmetal",(x,y,BASE+h),(x,y,BASE+h+.14),.64,.59,10,"masts")
        p.rod("beacon",(x,y,BASE+119.84),(x,y,BASE+120.08),.226,n=8,layer="lamps")
        for h in (10,18,26,34,50,69):
            z=BASE+h
            w=width(h)*.48
            cx=x+w*inward
            p.box("deck",(cx,y,z-.82),(2.16,3.85,.16),layer="catwalks")
            for v in (-1.32,-.44,.44,1.32):
                p.box("gunmetal",(cx,y+v,z),(.68,.83,.92),layer="lamps")
                p.box("flood",(cx+.35*inward,y+v,z),(.059,.75,.81),layer="lamps")
        nx,ny=CENTRES[(index+1)%4]
        cable(p,(x,y,BASE+116),(nx,ny,BASE+116),2.45)
        cable(p,(x,y,BASE+110),(nx,ny,BASE+110),4.4)
    return p
