"""Removable transporter. R04 general arrangements 001 and 002, in metres.

The frame and swivel centres are modelled at the seated bearing level. The
running grades and rotation of each wheelset come from the simulator. See
research/pad.md for the R01 and R12 comparisons and inferred equipment.
"""
from math import cos, sin, tau

from geometry import Part, FINISH
from yard_path import GROUND, BASE, PAIR, GAUGE

SPAN, OUTER, INNER, DIAM, SEAT, STROKE=GROUND['carrier']
AXLES=(-INNER/2-OUTER,-INNER/2,INNER/2,INNER/2+OUTER)
EVIDENCE=['R04','R10','R01','R12','G34','synthetic']

# Coated web and dark face flange. Pigment and roughness estimated.
FINISH.update({'wheel':('d54d2d',.045,.48),'bearing':('312a30',.34,.51)})


def axle(detail,key,x,y):
    r=DIAM/2
    z=BASE+r
    p=Part(key,'Carrier · wheelset '+key[-2:],(x,y,z),EVIDENCE,detail)
    p.layer='tyre'
    n=28 if detail else 16
    for side in (-1,1):
        centre=y+side*GAUGE/2
        half=.086
        # Revolved drum. The continuous tread is independent of its recesses.
        def ring(mat,a,b,radius,end=None,layer='web',segments=n):
            p.rod(mat,(x,centre+side*a,z),(x,centre+side*b,z),radius,end,n=segments,layer=layer)
        # Only the tread needs this resolution. Limit polygon sag between
        # samples of the rotating steel wheel to 0.5 mm High and 1 mm Low.
        ring('head',-half,half,r,layer='tyre',segments=72 if detail else 52)
        ring('steel',-half-.029,-half-.002,r+.012,r+.022)
        # G34 P10. The red web extends nearly to the polished tread. The
        # dark band is the bearing flange, not a second tyre. Its 12 heads
        # and the eight smaller cover fasteners follow the R04 D1 view.
        ring('wheel',half,.102,.492,.483,segments=44 if detail else 28)
        ring('bearing',.102,.131,.294,.285)
        ring('wheel',.131,.172,.197,.193)
        if detail:
            ring('wheel',.172,.181,.193,.179)
        for count,rad,foot,top,size,finish in (
                (12,.247,.131,.154,.024,'steel'),
                (8,.107,.181,.189,.014,'wheel')):
            if not detail and count==8:continue
            for k in range(count):
                a=k*tau/count
                u,w=x+cos(a)*rad,z+sin(a)*rad
                p.rod(finish,(u,centre+side*foot,w),(u,centre+side*top,w),size,n=6,layer='web')
    p.rod('steel',(x,y-.337,z),(x,y+.337,z),.15,n=n,layer='web')
    return p


def plate(p,mat,outline,y,width,layer):
    """Longitudinal web from ordered points in the XZ plane."""
    n=len(outline)
    contour=list(outline)
    if sum(x*t-u*z for (x,z),(u,t) in zip(contour,contour[1:]+contour[:1]))<0:
        contour.reverse()
    verts=[(x,Y,BASE+z) for Y in (y-width/2,y+width/2) for x,z in contour]
    faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
    faces.extend((i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n))
    p.geo(mat,verts,faces,layer)


def retainer(p,along,across,height,side,upper,detail):
    """Square cheek, circular pin and double corner fasteners in R04 D1."""
    z=BASE+height
    layer='pivot' if upper else 'rocker'
    edge=.473 if upper else .2455
    face=.521 if upper else .388
    def place(u,v,h):
        return (along+u,across+side*v,z+h)
    # Behind the front plate, the lower link moves out from the two
    # narrow rocker webs. The narrow return clears both wheel lips.
    p.box('guard',place(0,(edge+face)/2,.019),(.587,face-edge,.531),layer=layer)
    p.box('bearing',place(0,face+.008,0),(.432,.022,.458),layer=layer)
    p.rod('gunmetal',place(0,face+.019,0),place(0,face+.039,0),.15,n=24 if detail else 12,layer=layer)
    if not detail:return
    for sign in (-1,1):
        p.box('wheel',place(.318*sign,face+.012,.038),(.039,.066,.601),layer=layer)
        for end in (-1,1):
            for u,w in ((.165,.12),(.118,.176)):
                p.rod('steel',place(u*sign,face+.019,w*end),
                      place(u*sign,face+.034,w*end),.023,n=6,layer=layer)


def truck(detail,i):
    x,y=(SPAN/2 if i&2 else -SPAN/2),(PAIR/2 if i&1 else -PAIR/2)
    origin=(x,y,BASE)
    p=Part(f'TRUCK{i}','Carrier · compensating beams '+str(i+1),origin,EVIDENCE,detail)
    # R04 D1. Split each articulated beam into two axle equalizers and one
    # cranked span. Their pitch relative to the truck is fixed for this grade.
    for sign in (-1,1):
        mid=x+sign*(INNER+OUTER)/2
        for side in (-1,1):
            y0=y+side*.192
            rail=[(-1.4,1.218),(-1.235,1.332),(1.235,1.332),(1.4,1.218),
                  (1.4,1.102),(.434,1.102),(.218,.843),(-.218,.843),
                  (-.434,1.102),(-1.4,1.102)]
            plate(p,'oxide',[(mid+u,v) for u,v in rail],y0,.107,'rocker')
            for u in (-OUTER/2,OUTER/2):
                p.box('guard',(mid+u,y0,BASE+.83),(.241,.085,.62),layer='rocker')
                p.rod('seal',(mid+u,y0-.063,BASE+.5),(mid+u,y0+.063,BASE+.5),
                      .194,n=12,layer='rocker')
            retainer(p,mid,y,.967,side,False,detail)
            if detail:
                p.beam('guard',(mid-1.18,y0,BASE+1.339),(mid+1.18,y0,BASE+1.339),
                       .122,.047,layer='rocker')
        p.box('oxide',(mid,y,BASE+1.419),(.793,.874,.115),layer='rocker')
        p.rod('gunmetal',(mid,y,BASE+1.477),(mid,y,BASE+1.611),.354,n=16,layer='rocker')
        p.box('guard',(mid,y,BASE+1.657),(.942,.979,.102),layer='rocker')
        # Crank the main equalizer around the central bearing, R04 S2S2.
        def curve(layer,side,band):
            shape=[(0,1.76),(.46,1.76),(1.12,2.126),(2.48,2.126),
                   (2.48,1.72),(1.2,1.72),(.418,1.335),(0,1.335)]
            plate(p,'guard',[(x+sign*u,v) for u,v in shape],y+side*band,.072,layer)
        for side in (-1,1):
            curve('boxbeam',side,.437)
        p.box('oxide',(x+sign*1.81,y,BASE+2.133),(1.34,.962,.052),layer='boxbeam')
        if detail:
            for u in (1.21,1.43,1.67,1.94,2.25,2.46):
                p.box('oxide',(x+u*sign,y,BASE+1.92),(.045,.97,.404),layer='boxbeam')
            for a in (-1,1):
                for b in (-1,1):
                    u=mid+.32*a
                    v=y+.382*b
                    p.rod('steel',(u,v,BASE+1.33),(u,v,BASE+1.785),.031,n=6,layer='boxbeam')
    # The swivel interface is below the hydraulic unit.
    for w,h,z,mat in ((.92,.46,1.972,'oxide'),(1.31,.101,2.255,'guard')):
        p.box(mat,(x,y,BASE+z),(w,w,h),layer='pivot')
    for side in (-1,1):
        p.rod('gunmetal',(x,y,BASE+1.482),(x,y+side*.475,BASE+1.482),.15,n=16,layer='pivot')
        retainer(p,x,y,1.482,side,True,detail)
    p.rod('steel',(x,y,BASE+2.304),(x,y,BASE+2.362),.49,n=20,layer='pivot')
    jack=Part(f'JACK{i}','Carrier · ram '+str(i+1),origin,EVIDENCE,detail)
    jack.layer='ram'
    jack.rod('chrome',(x,y,BASE+2.682),(x,y,BASE+SEAT-.138),.219,n=20)
    jack.rod('gunmetal',(x,y,BASE+SEAT-.187),(x,y,BASE+SEAT-.089),.337,.394,n=20)
    jack.box('steel',(x,y,BASE+SEAT-.051),(.956,.97,.102),layer='bearing')
    return [p,jack,*[axle(detail,f'AXLE{i}{j}',x+u,y) for j,u in enumerate(AXLES)]]


def catwalk(p,x,y,width,depth):
    p.box('green',(x,y,BASE+.481),(width,depth,.149),layer='walk')
    p.box('deck',(x,y,BASE+.563),(width-.036,depth-.036,.025),layer='walk')
    for side in (-1,1):
        edge=y+side*(depth/2-.04)
        for k in range(6):
            u=x+(k/5-.5)*(width-.1)
            p.rod('green',(u,edge,BASE+.5),(u,edge,BASE+1.646),.032,n=6,layer='walk')
        for h in (1.105,1.64):
            p.rod('green',(x-width/2,edge,BASE+h),(x+width/2,edge,BASE+h),.032,n=6,layer='walk')


def carrier(detail):
    p=Part('CARRIER','Transporter · crosshead and machinery deck',(0,0,BASE),EVIDENCE,detail)
    # R04 S2 and views V1/V3. A fixed cross frame over four pivots.
    for s in (-1,1):
        x,y=SPAN*.5*s,PAIR*.5*s
        p.layer='bridge'
        p.box('green',(x,0,BASE+2.802),(.55,12.32,.50))
        p.box('green',(0,y,BASE+2.803),(12.32,.55,.5))
        for v in (-1,1):
            tx=SPAN*.5*v
            p.box('green',(tx,y,BASE+2.456),(1.631,1.5,.189))
            p.rod('green',(tx,y,BASE+2.539),(tx,y,BASE+2.948),.457,n=20)
            p.rod('gunmetal',(tx,y,BASE+2.87),(tx,y,BASE+2.954),.368,n=20)
            for k in (-1,1):
                p.box('green',(tx+k*.692,y,BASE+2.744),(.162,1.5,.493))
                if detail:
                    for f in (-1,1):
                        u,w=tx+.675*k,y+f*.564
                        p.rod('steel',(u,w,BASE+2.329),(u,w,BASE+3.022),.062,n=8)
                        p.rod('alloy',(u,w,BASE+2.97),(u,w,BASE+3.058),.087,n=6)
            # Gusset remains inboard of the bearing and outer anchor.
            A=(tx-v*.27,y-s*2.87,BASE+2.81)
            B=(tx-v*2.87,y-s*.27,BASE+2.81)
            p.beam('green',A,B,.213,.49)
            p.beam('green',(tx-v*.32,y-s*2.9,BASE+2.69),(tx-v*1.08,y-s*3.12,BASE+.51),.153)
        # Long galleries and shorter end decks under the braced girders.
        catwalk(p,0,y-s*.858,5.11,2.038)
        p.box('green',(x-s*.676,0,BASE+.408),(2.115,6.22,.132),layer='walk')
        p.box('green',(0,y-s*.87,BASE+1.019),(2.428,1.048,.792),layer='service')
        for v in (-1,1):
            for u in (-1,1):
                a,b=x-s*(1.66 if u<0 else -.263),3.02*v
                p.box('green',(a,b,BASE+1.525),(.142,.142,2.148))
                p.beam('green',(a,b,BASE+.47),(x,b+v*1.53,BASE+2.64),.187)
                p.box('green',(3.01*v,y-s*(1.+.832*u),BASE+1.54),(.115,.122,2.18))
            p.box('guard',(x-s*.65,v*1.96,BASE+1.064),(1.75,1.531,.87),layer='service')
            p.box('gunmetal',(x+s*.252,v*1.96,BASE+1.17),(.086,1.42,.522),layer='service')
            if detail:
                for j in range(9):
                    p.box('steel',(x+s*.3,v*1.96,BASE+.969+.05*j),(.036,1.307,.018),layer='service')
                for j in range(3):
                    q=(v*(.84+.164*j),y-s*1.46,BASE+.75)
                    p.rod('oxide',q,(*q[:2],BASE+1.9),.068,n=10,layer='service')
                    p.rod('rail',(*q[:2],BASE+1.65),(*q[:2],BASE+1.76),.071,n=10,layer='service')
    # R01 resolves a white bay with a front window. Exact equipment and the
    # visibility of this enclosure on the proposed SVAB bogies are uncertain.
    p.layer='cab'
    p.box('chalk',(7.381,0,BASE+.858),(1.83,2.,.909))
    p.box('shade',(7.381,0,BASE+1.825),(1.778,1.876,1.15))
    p.box('chalk',(7.381,0,BASE+2.459),(1.945,2.105,.121))
    for s in (-1,1):
        p.box('glazing',(8.28,.467*s,BASE+1.841),(.045,.836,.98))
        p.box('chalk',(7.381,s*.966,BASE+1.85),(1.87,.121,1.17))
        p.box('glazing',(7.513,s*1.034,BASE+1.85),(1.32,.029,.964))
        p.box('chalk',(8.296,s*.922,BASE+1.84),(.081,.117,1.121))
        p.box('lamp',(8.309,s*.811,BASE+1.13),(.056,.185,.116))
    p.box('chalk',(8.296,0,BASE+1.84),(.08,.074,1.121))
    return [p,*[piece for i in range(4) for piece in truck(detail,i)]]

def skirt(p):
    """P10 shows a diagonal shoulder, not a solid column across the rails."""
    floor=BASE+SEAT
    for s in (-1,1):
        # Slight overlap on inward-facing joins, distinct exterior planes.
        for point,size in [((s*9.559,0),(.38,16.537)),((0,s*9.486),(16.54,.38))]:
            p.box('chalk',(*point,(-.46+floor+.121)/2),(*size,-floor-.581),layer='platform')
        for v in (-1,1):
            x,y=9*s,9*v
            p.box('chalk',(x,y,(-.512+BASE+2.516)/2),(1.5,1.5,-BASE-3.028),layer='platform')
            p.box('chalk',(x,y,BASE+2.19),(1.31,1.29,.79),layer='platform')
            p.box('wall',(x,y,BASE+.942),(1.406,1.432,1.773),layer='platform')
            p.box('gunmetal',(x,y,BASE+.067),(1.48,1.482,.134),layer='platform')
            p.box('leaf',(x+s*.723,y,BASE+.877),(.067,.79,.716),layer='locks')
            p.box('head',(x,y,BASE+1.896),(1.453,1.45,.15),layer='locks')
            p.box('head',(x,y,BASE+2.455),(1.484,1.478,.102),layer='locks')
            p.box('steel',(x+.48*s,y+.48*v,BASE+2.701),(.32,.32,.419),layer='locks')
            p.rod('alloy',(x+s*.48,y+v*.48,BASE+2.91),(x+s*.48,y+v*.48,BASE+3.048),.122,n=10,layer='locks')
            # Straight, full-width saddle bears on the ram *only* at SEAT.
            u,w=7*s,7*v
            p.box('leaf',(u,w,floor+.721),(5.15,3.516,1.242),layer='saddle')
            p.box('gunmetal',(u,w,floor+.05),(1.25,1.238,.1),layer='saddle')
            for k in range(7 if p.detail else 4):
                offset=(k/(6 if p.detail else 3)-.5)*1.19
                for a,b in ((x+.643*s,y+offset),(x+offset,y+.643*v)):
                    p.rod('alloy',(a,b,BASE+2.265),(a,b,BASE+2.619),.039,n=6,layer='locks')
                    p.rod('steel',(a,b,BASE+2.527),(a,b,BASE+2.599),.073,n=6,layer='locks')
            # Two chamfers over the column. R04 and G34 clear a straight
            # withdrawal, including the swivel envelope on transfer.
            for swap in (False,True):
                profile=[(8.073,SEAT+.121),(8.368,2.502),(8.45,2.502),(8.45,SEAT+.121)]
                if not swap:
                    profile[0]=(7.782,SEAT+.121)
                pts=[(a*s,b*v,BASE+z) for b in (8.27,9.668) for a,z in profile]
                if swap:
                    pts=[(b,a,z) for a,b,z in pts]
                faces=[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
                if (s*v<0)!=swap:
                    faces=[f[::-1] for f in faces]
                p.geo('chalk',pts,faces,layer='cheek')
        # Twin lines and hangers in G34 P7 and G15, on both ends.
        for z,r in ((-.16,.166),(-.625,.095)):
            p.rod('wall',(s*9.834,-9.747,z),(s*9.834,9.747,z),r,
                  n=14 if p.detail else 8,layer='plumbing')
        for j in range(24):
            y=-9.43+j*.82
            p.box('flute',(s*9.915,y,-.496),(.351,.068,.832),layer='cleat')
            if p.detail:
                for z in (-.327,-.728):
                    p.box('steel',(s*9.85,y,z),(.547,.094,.055),layer='cleat')
                    p.rod('head',(s*10.13,y,z),(s*10.169,y,z),.038,n=6,layer='cleat')
        # Hatches and ventilation cowls. P7 is the face leaving first.
        for sign in (-1,1):
            y=sign*5.547
            p.box('leaf',(s*9.76,y,-1.736),(.037,.942,1.231),layer='aperture')
            p.box('black',(s*9.788,y,-1.736),(.022,.642,1.039),layer='aperture')
            p.box('glazing',(s*9.806,y,-1.736),(.016,.579,.972),layer='aperture')
            y=sign*1.582
            p.box('leaf',(s*9.755,y,-1.734),(.026,.851,.944),layer='aperture')
            p.rod('head',(s*9.76,y,-1.743),(s*9.933,y,-1.743),.327,n=20,layer='aperture')
            p.rod('shade',(s*9.928,y,-1.743),(s*9.941,y,-1.743),.286,n=20,layer='aperture')
            for k in range(-4,5,1 if p.detail else 2):
                p.box('wall',(s*9.947,y,-1.743+k*.057),(.039,2*(.284**2-(k*.057)**2)**.5,.023),layer='aperture')
