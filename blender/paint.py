"""Unbranded field lettering, own stroke paths in normalized cap height units."""
from math import cos, sin, pi, hypot
from geometry import polar

def arc(cx,cy,rx,ry,lo,hi):
    return [(cx+rx*cos(pi*(lo+(hi-lo)*i/16)),cy+ry*sin(pi*(lo+(hi-lo)*i/16))) for i in range(17)]

# Glyph paths use +y down the page. These are words in plain type, not agency emblems.
GLYPHS = {
    'C': [arc(0,.5,.39,.49,.225,1.78)],
    'H': [[(-.34,0),(-.34,1)],[(.34,0),(.34,1)],[(-.34,.5),(.34,.5)]],
    'K': [[(-.32,0),(-.32,1)],[(.34,0),(-.32,.57)],[(0,.31),(.37,1)]],
    'T': [[(-.39,0),(.39,0)],[(0,0),(0,1)]],
    'I': [[(0,0),(0,1)]],
    'N': [[(-.34,1),(-.34,0),(.34,1),(.34,0)]],
    'D': [[(-.32,.99),(-.32,.01),(0,.01)]+arc(0,.5,.38,.49,-.5,.5)+[(-.32,.99)]],
    'A': [[(-.4,1),(0,0),(.4,1)],[(-.28,.71),(.28,.71)]],
    'S': [arc(0,.25,.34,.25,-.05,-.5)+arc(0,.25,.34,.25,-.5,-1.5)
          +arc(0,.75,.36,.25,-.5,.5)+arc(0,.75,.36,.25,.5,1)],
    'R': [[(-.33,1),(-.33,0),(.01,0)]+arc(.01,.26,.34,.26,-.5,.5)+[(-.33,.52)],
          [(0,.52),(.38,1)]],
    'O': [arc(0,.5,.404,.5,0,2)],
    'भा': [[(-.57,.07),(-.72,.14),(-.7,.3),(-.53,.35),(-.46,.23),(-.53,.13)],
           [(-.53,.35),(-.69,.52),(-.69,.7),(-.56,.81),(-.3,.77),(-.19,.62),(-.19,.48),(-.39,.48)],
           [(-.23,.48),(.14,.48)],[(.14,0),(.14,1)],[(.52,0),(.52,1)],[(-.05,0),(.71,0)]],
    'र': [[(-.37,0),(.4,0)],[(.18,0),(.18,.29),(.06,.43),(-.26,.47),(.26,1)]],
    'त': [[(-.43,0),(.46,0)],[(.28,0),(.28,1)],[(.28,.32),(-.23,.32),(-.34,.46),(-.29,.7),(.02,.99)]],
    'इ': [[(-.42,0),(.42,0)],[(.22,0),(.22,.2),(-.18,.2),(-.26,.35),(-.14,.46),(.13,.44),
             (.27,.56),(.21,.74),(-.17,.88),(-.34,.70),(.22,1.14)]],
    'स': [[(-.52,0),(.53,0)],[(.35,0),(.35,1)],[(.36,.4),(.04,.4)],
          [(-.09,0),(.015,.16),(.015,.34),(-.13,.51),(-.45,.51),(-.02,1)]],
    'रो': [[(-.52,0),(.57,0)],[(-.07,0),(-.07,.29),(-.19,.43),(-.51,.47),(.01,1)],
           [(.37,0),(.37,1)],[(.37,0),(.11,-.26),(-.14,-.29)]]
}

def letters(p,x,angle,z,word,size,spacing,radius=1.6):
    for row,char in enumerate(word):
        for path in GLYPHS[char]:
            for a,b in zip(path,path[1:]):
                dx,dy=b[0]-a[0],b[1]-a[1]
                length=hypot(dx,dy)
                if length<1e-4: continue
                dx,dy=dx/length,dy/length
                w=.066 if char.isascii() else .057
                # Align the paint to the surface, including on the low polygon cylinder.
                divs=max(1,int(length*11))
                verts=[]
                for i in range(divs+1):
                    f=length*i/divs+(-.025 if i==0 else (.025 if i==divs else 0))
                    for edge in (-1,1):
                        u=(a[0]+f*dx-edge*dy*w)*size
                        v=(a[1]+f*dy+edge*dx*w)*size
                        t=angle+u/radius
                        half=pi/p.n
                        r=radius*cos(half)/cos(t%(2*half)-half)+.005
                        verts.append(polar(t,r,z-spacing*row-v,x))
                p.geo("black",verts,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(divs)],"paint")
