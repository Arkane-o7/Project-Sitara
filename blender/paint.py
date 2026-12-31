"""Unbranded field lettering, original strokes and filled outlines."""
from math import cos, sin, pi, hypot, ceil, floor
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
    'इ': [[(-.42,0),(.42,0)],[(.22,0),(.22,.2),(-.18,.2),(-.26,.35),(-.14,.46),(.13,.44),
             (.27,.56),(.21,.74),(-.17,.88),(-.34,.70),(.22,1.14)]],
    'स': [[(-.52,0),(.53,0)],[(.35,0),(.35,1)],[(.36,.4),(.04,.4)],
          [(-.09,0),(.015,.16),(.015,.34),(-.13,.51),(-.45,.51),(-.02,1)]],
    'रो': [[(-.52,0),(.57,0)],[(-.07,0),(-.07,.29),(-.19,.43),(-.51,.47),(.01,1)],
           [(.37,0),(.37,1)],[(.37,0),(.11,-.26),(-.14,-.29)]]
}

def curve(a,b,c,d,steps=8):
    """Cubic from a to d, excluding a so adjacent paths share their join."""
    for i in range(1,steps+1):
        t = i/steps
        h = 1-t
        yield tuple(round(h**3*w + 3*h*h*t*x + 3*h*t*t*y + t**3*z, 4)
                    for w,x,y,z in zip(a,b,c,d))


# Original filled outlines, in hundredths of the letter height, y down.
# G34 P10 and G15 M6 show a small upper counter, solid foot, continuous
# crossbar and separate long vowel. A loop of uniform ribbons loses these.
BHARAT = {
    'भा': [
        [(-64,15), *curve((-64,15),(-64,6),(-57,0),(-46,0)),
         *curve((-46,0),(-30,0),(-22,11),(-22,31)), (-22,45),(0,45),
         (0,16),(-17,16),(-25,0),(65,0),(65,16),(60,16),(60,100),
         (43,87),(43,16),(17,16),(17,100),(0,87),(0,61),(-22,61),(-22,69),
         *curve((-22,69),(-22,87),(-43,73),(-52,56),12),
         *curve((-52,56),(-56,49),(-52,45),(-45,45)), (-35,45),(-35,34),
         *curve((-35,34),(-52,36),(-64,29),(-64,15))],
        [(-51,17), *curve((-51,17),(-51,6),(-35,6),(-35,28),12),
         *curve((-35,28),(-45,29),(-51,24),(-51,17))],
    ],
    'र': [
        [(-38,0),(38,0),(38,16),(17,16),(17,32),
         *curve((17,32),(17,46),(11,59),(-3,64)), (24,92),(18,100),(-19,61),
         *curve((-19,61),(-39,40),(-20,28),(-3,40),12),
         *curve((-3,40),(1,35),(1,26),(1,16)), (-38,16)],
    ],
    'त': [
        [(-43,0),(43,0),(43,16),(26,16),(26,100),(9,87),(9,48),(-8,48),
         *curve((-8,48),(-28,48),(-28,66),(-7,91),12), (-15,99),
         *curve((-15,99),(-50,59),(-44,32),(-14,32),16), (9,32),(9,16),(-43,16)],
    ],
}


def filled_letter(p, x, angle, z, contours, size, radius):
    # Split outlines at every corner and cylinder facet. Within each strip
    # the ordered edge pairs bound solid paint, leaving counters open.
    scale = size * .011
    step = 2*pi/p.n
    edges = []
    for outline in contours:
        for a,b in zip(outline, outline[1:]+outline[:1]):
            if a[0] != b[0]:
                edges.append(sorted((a,b)))
    cuts = {u for outline in contours for u,_ in outline}
    start = floor((angle + min(cuts)*scale/radius)/step)
    end = ceil((angle + max(cuts)*scale/radius)/step)
    for i in range(start+1,end):
        cuts.add(round((i*step-angle)*radius/scale, 8))

    def point(u,v):
        t = angle + u*scale/radius
        r = radius*cos(step/2)/cos(t%step-step/2) + .005
        return polar(t, r, z + size*.05 - v*scale, x)

    cuts = sorted(cuts)
    for left,right in zip(cuts,cuts[1:]):
        spans = []
        for (u,v),(end,w) in edges:
            if u <= left and end >= right:
                slope = (w-v)/(end-u)
                spans.append((v+(left-u)*slope, v+(right-u)*slope))
        spans.sort(key=sum)
        for i in range(0,len(spans),2):
            a,b = spans[i]
            c,d = spans[i+1]
            verts = [point(left,a), point(left,c), point(right,d), point(right,b)]
            if abs(a-c) < 1e-7:
                del verts[0]
            if abs(b-d) < 1e-7:
                verts.pop()
            p.geo("black", verts, [tuple(range(len(verts)))], "paint")


def letters(p,x,angle,z,word,size,spacing,radius=1.6):
    for row,char in enumerate(word):
        if char in BHARAT:
            filled_letter(p,x,angle,z-spacing*row,BHARAT[char],size,radius)
            continue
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
