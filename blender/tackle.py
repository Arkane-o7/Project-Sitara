"""Reconstructed vertical approach rig. See research/pad.md R06, R11 and G05.

One independent authored frame per load. Never include these in the flight
vehicle. The small fixtures and reeving are illustrative, in metres.
"""
from math import pi, cos, sin


def runway(p, offset, fence):
    # Origin on the vehicle axis at rail level. Leave a clear well between
    # the side frames, including at the off-centre second booster station.
    for side in (-1,1):
        y=offset+side*18.75
        p.box('crane',(0,y,83.31),(9.72,1.24,1.38),layer='bridge')
        for i in (-3,-1,1,3):
            x=i*1.38
            p.rod('gunmetal',(x,y-.4,82.7),(x,y+.4,82.7),.53,n=16,layer='bridge')
        x=side*2.69
        p.box('saffron',(x,offset,84.24),(1.26,37.5,2.81),layer='bridge')
        p.box('crane',(x,offset,82.91),(1.47,37.5,.22),layer='bridge')
        p.box('steel',(x,offset,85.74),(.26,36.95,.19),layer='bridge')
        p.box('deck',(x+side*1.11,offset,83.11),(1.27,36.66,.16),layer='bridge')
        fence(p,(x+side*1.69,offset-18.33,83.2),(x+side*1.69,offset+18.33,83.2),
              'bridge','rail')
        if p.detail:
            for j in range(-9,10):
                p.box('crane',(x+side*.7,offset+1.92*j,84.25),(.2,.081,2.72),layer='bridge')
        # Travel trucks, bearings and a slotted trolley deck.
        p.box('rail',(x,0,86.55),(2.74,10.6,.88),layer='trolley')
        for s in (-1,1):
            v=s*3.82
            p.rod('carbon',(x-.24,v,86.275),(x+.24,v,86.275),.44,n=16,layer='trolley')
            p.box('gunmetal',(side*3.72,s*2.22,87.62),(.64,1.04,1.32),layer='trolley')
            p.rod('crane',(side*3.48,s*2.22,88.26),(side*4.,s*2.22,88.26),.81,
                  n=24 if p.detail else 12,layer='trolley')
        p.box('rail',(0,side*4.85,86.55),(3.62,.9,.88),layer='trolley')
        p.box('rail',(0,side*1.93,86.55),(2.64,.83,.88),layer='trolley')
    # The fixed-end lines terminate at the central headstock.
    p.box('deck',(0,0,88.59),(4.21,1.16,.66),layer='trolley')
    for side in (-1,1):
        p.box('steel',(side*2.05,0,87.645),(.37,.6,1.61),layer='trolley')
        for x in (-.69,-.23,.23,.69):
            p.rod('carbon',(x,side*.54,88.055),(x,side*.54,88.31),.057,n=8,layer='trolley')


def drum(p):
    n=40 if p.detail else 16
    p.rod('steel',(-3.42,0,0),(3.42,0,0),1.17,n=n,layer='drum')
    for s in (-1,1):
        p.rod('crane',(s*3.32,0,0),(s*3.49,0,0),1.32,n=n,layer='drum')
        p.box('rail',(s*1.47,0,1.164),(.47,.19,.046),layer='witness')
        p.box('seal',(s*2.05,0,1.164),(.47,.19,.046),layer='witness')
        if p.detail:
            for i in range(4,10):
                x=s*i*.31
                p.rod('alloy',(x,0,0),(x+s*.03,0,0),1.184,n=n,layer='drum')


def reeve(fall,hook):
    n=24 if hook.detail else 12
    for side in (-1,1):
        y=side*.795
        # Each vertical line ends on a tangent to the moving tackle.
        hook.rod('steel',(-1.03,y,0),(1.03,y,0),.098,n=n,layer='axle')
        for x in (-.69,-.23,.23,.69):
            for r in (.54,1.05):
                fall.rod('cable',(x,side*r,0),(x,side*r,8.26),.019,
                         n=10 if fall.detail else 6,layer='wire')
            hook.rod('seal',(x-.072,y,0),(x+.072,y,0),.255,n=n,layer='sheave')
            if hook.detail:
                for s in (-1,1):
                    hook.rod('steel',(x+s*.045,y,0),(x+s*.077,y,0),.292,n=n,layer='sheave')
        hook.box('carbon',(0,y,-.34),(1.99,.66,.16),layer='block')
        for s in (-1,1):
            hook.box('deck',(s*.939,y,-.04),(.127,.65,.63),layer='block')
            hook.beam('carbon',(s*.939,y,-.362),(s*.29,0,-.69),.25,layer='block')
            hook.rod('rail',(s*1.,y,0),(s*1.076,y,0),.16,n=n,layer='block')
    hook.box('gunmetal',(0,0,-.72),(1.08,.85,.37),layer='block')
    hook.rod('steel',(0,0,-.77),(0,0,-1.1),.224,n=n,layer='swivel')
    hook.rod('carbon',(0,0,-1.02),(0,0,-1.29),.347,n=n,layer='swivel')
    # Twin clevis cheeks around the central pin of the selected beam.
    for s in (-1,1):
        hook.box('carbon',(s*.231,0,-1.53),(.146,.29,.699),layer='clevis')
        hook.rod('carbon',(s*.157,0,-1.84),(s*.306,0,-1.84),.194,n=n,layer='clevis')
    hook.rod('steel',(-.338,0,-1.84),(.338,0,-1.84),.094,n=n,layer='clevis')


def gusset(p,x,y,z,half,h,width,mat):
    # A triangular plate with a short flat crown surrounding the eye.
    face=[(-half,0.),(half,0.),(.105,h),(-.105,h)]
    vertices=[(x+u,y+v,z+w) for u in (-width*.5,width*.5) for v,w in face]
    faces=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    p.geo(mat,vertices,faces,'eye')


def beam(p,half,upper,lower):
    # Yellow spreader with diagonally marked web and narrow return flanges.
    n=24 if p.detail else 12
    z=upper+.259
    p.box('rail',(0,0,z),(.28,2*half+.42,.374),layer='beam')
    for side in (-1,1):
        p.box('rail',(0,0,z+side*.202),(.355,2*half+.53,.044),layer='beam')
        y=side*half
        p.rod('cable',(0,y,lower),(0,y,upper),.034,n=n,layer='pendant')
        for a,d in ((upper,-1),(lower,1)):
            p.rod('alloy',(0,y,a+d*.059),(0,y,a+d*.295),.056,.042,n=n,layer='pendant')
            p.rod('steel',(-.195,y,a),(.195,y,a),.053,n=n,layer='pin')
            if p.detail:
                for s in (-1,1):
                    p.rod('deck',(s*.162,y,a),(s*.2,y,a),.081,n=12,layer='pin')
        p.box('crane',(0,y,upper+.034),(.25,.205,.182),layer='eye')
        for s in (-1,1):
            p.rod('gunmetal',(s*.101,y,lower),(s*.106,y,lower+.116),.032,n=8,layer='eye')
            p.rod('gunmetal',(s*.106,y,lower+.116),(0,y,lower+.154),.032,n=8,layer='eye')
            for i in range(min(int((half-.10)/.256),3 if p.detail else 2)):
                a=side*(half-.31-.256*i)
                x=.142*s
                corners=[(x,a+dy,z+dz) for dy,dz in [
                    (-.15,-.176),(-.028,-.176),(.15,.176),(.028,.176)]]
                p.geo('seal',corners,[(0,1,2,3) if s>0 else (3,2,1,0)],'hazard')
    gusset(p,0,0,upper+.419,min(half*.75,.92),.698,.23,'rail')
    p.rod('crane',(-.14,0,upper+1.04),(.14,0,upper+1.04),.151,n=n,layer='eye')


def cover(p,height,radius,half,upper):
    # G05 shows a temporary flat yellow top with a green peripheral rim.
    lower=height+.14
    # Allow a radial gap where the temporary lid is clocked differently
    # to a faceted shell. The lower face still bears on the seated rim.
    p.rod('rail',(0,0,height),(0,0,height+.038),radius+.014,n=p.n,layer='lid')
    p.band('rigging',height-.045,radius+.031,.102,depth=.018,layer='rim')
    if p.detail:
        for j in range(24):
            a=j*pi/12
            x,y=cos(a)*(radius-.062),sin(a)*(radius-.062)
            p.rod('steel',(x,y,height+.038),(x,y,height+.061),.017,n=8,layer='fixing')
    for s in (-1,1):
        gusset(p,0,s*half,height+.038,.144,.173,.14,'rigging')
    beam(p,half,upper,lower)


def collar(p,height,radius,half,upper):
    # The full HS and the escape tower are handling abstractions. The R11
    # nozzle-end photograph constrains colours only, not a full-stack pick.
    clearance=.03 if radius<1 else 0.
    if clearance:
        # Eight fore-aft jacket rails stand proud of the tower cylinder.
        # Four shoes reach the bare cylinder between them below its seam.
        for i in range(4):
            a=i*pi/2
            p.band('deck',height+.01,radius+clearance+.006,.153,depth=clearance+.006,
                   n=8 if p.detail else 4,arc=(a-.19,a+.19),layer='shoe')
    p.band('rail',height,radius+clearance+.096,.196,depth=.096,layer='rim')
    for side in (-1,1):
        y=side*half
        p.box('rail',(0,side*(radius+.135),height+.09),(.365,.17,.181),layer='rim')
        gusset(p,0,y,height+.166,.163,.205,.14,'guard')
    beam(p,half,upper,height+.283)


def tackle(make,offset,deck,fence):
    parts=[]
    def new(key,label,z=0,y=0,angle=0):
        item=make('HOIST.'+key,label,(0,y,z),angle)
        parts.append(item)
        return item
    runway(new('BRIDGE','SVAB · bridge and trolley'),offset,fence)
    for i,side in enumerate((-1,1),1):
        drum(new('DRUM'+str(i),'SVAB · winding drum '+str(i),88.26,side*2.22))
    reeve(new('FALL','SVAB · falls',80.),new('HOOK','SVAB · main block',80.))
    collar(new('SLING.HS','HS200 · provisional collar',deck),22.14,1.60,1.755,26.95)
    cover(new('SLING.LC','L110-G · handling cover',deck,angle=-.076),23.51,2.,1.875,26.81)
    cover(new('SLING.CY','C32-G · illustrative handling cover',deck),34.44,2.22,1.995,37.74)
    cover(new('SLING.OM','OM · provisional crown tool',deck),39.7,.50,.34,42.16)
    collar(new('SLING.ES','CES · provisional collar',deck),51.44,.46,.627,54.97)
    return parts
