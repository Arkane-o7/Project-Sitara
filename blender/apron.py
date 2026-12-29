"""The Second Launch Pad apron, in metres. G34 P20, P21 and G15 m623.
Positions and fittings approximate. No imagery is sampled for materials.
"""
from math import pi, sin, cos, atan2, hypot
from geometry import Part
from lightning import BASE
from paint import GLYPHS

Z=BASE
X=26.1
Y=-84.5


def sign(p):
    """Original letter outlines on the service face. Agency mark omitted."""
    for x in (-6.21,6.21):
        p.box("shade",(x,-16.41,BASE/2-.07),(.09,.04,-BASE-1.05),layer="sign")
    for z in (-.66,BASE+.52):
        p.box("shade",(0,-16.41,z),(12.46,.04,.09),layer="sign")
    for text,size,z,ink in (("SDSC SHAR",.54,-4.07,"navy"),("SRIHARIKOTA",.375,-5.24,"oxide")):
        for i,c in enumerate(text):
            if c==" ":continue
            x=(i-(len(text)-1)*.5)*size
            for path in GLYPHS[c]:
                for (x1,y1),(x2,y2) in zip(path,path[1:]):
                    if hypot(x1-x2,y1-y2)<1e-5: continue
                    a=(x+x1*size,-16.416,z-y1*size)
                    b=(x+x2*size,-16.416,z-y2*size)
                    # Thin strokes in the wall plane, facing the approach.
                    d=hypot(x2-x1,y2-y1)
                    u=.077*size*(y2-y1)/d
                    w=.077*size*(x2-x1)/d
                    p.geo(ink,[(v[0]+k*u,v[1],v[2]+k*w) for v,k in ((a,-1),(b,-1),(b,1),(a,1))],
                          [(0,1,2,3)],"sign")


def monitor(p,s):
    # Twin equipment stands, used as ground controls in the optical study.
    x,y=20.3*s,-25.1
    p.box("wall",(x,y,Z+.14),(3.48,3.48,.28),layer="plinth")
    p.box("chalk",(x,y,Z+1.87),(3.27,3.27,3.28),layer="plinth")
    p.box("shade",(x-s*.37,y-1.65,Z+1.41),(1.22,.13,2.43),layer="hardware")
    p.box("deck",(x,y,Z+3.55),(3.97,3.97,.21),layer="hardware")
    for dx,dy in ((1.46,1.46),(1.46,-1.46),(-1.46,-1.46),(-1.46,1.46)):
        a=(x+dx,y+dy,Z+3.66)
        b=(x-dy,y+dx,Z+5.75)
        p.beam("steel",a,b,.12,layer="hardware")
        p.beam("steel",a,(*a[:2],b[2]),.14,layer="hardware")
        p.beam("steel",b,(*a[:2],b[2]),.135,layer="hardware")
    p.rod("gunmetal",(x,y,Z+3.61),(x,y,Z+5.91),.23,n=10,layer="hardware")
    p.box("steel",(x,y,Z+5.91),(2.89,2.45,.17),layer="hardware")
    p.box("shade",(x,y,Z+6.69),(1.62,1.12,1.46),layer="hardware")
    p.rod("alloy",(x,y,Z+7.06),(x-.74*s,y+.68,Z+7.44),.23,.36,layer="hardware")
    p.box("guard",(x+.88*s,y,Z+6.73),(.11,.68,.67),layer="hardware")


def access(p):
    # P21 straight entries turn around a common green. All dimensions in m.
    p.layer="road"
    def strip(a,b,w,mat="asphalt",z=0,t=.07):
        dx,dy=b[0]-a[0],b[1]-a[1]
        p.box(mat,((a[0]+b[0])/2,(a[1]+b[1])/2,Z+z-t/2),
              (hypot(dx,dy)+.03,w,t),atan2(dy,dx))
    def at(t,r=0):
        return (cos(t)*(X+r),Y-sin(t)*(21.6+r))
    count=64 if p.detail else 36
    for i in range(count):
        a,b=pi*i/count,pi*(i+1)/count
        # Matched boundaries on the continuous arc. No overlapping bends.
        for r,R,mat,dz in ((-2.75,2.75,"asphalt",0),(-2.54,-2.4,"chalk",.021),(2.4,2.54,"chalk",.021)):
            p.geo(mat,[(*at(t,h),Z+dz) for t,h in ((a,r),(b,r),(b,R),(a,R))],[(0,1,2,3)])
        if i%4==0:strip(at(a),at(b),.12,"chalk",.022,.02)
    # A grass island with straight sides, shallower turns at the far end.
    width=23
    path=[]
    for i in range(count+1):
        t=pi*i/count
        path.append((width*cos(t),Y-18.5*sin(t)))
    for i in range(count+1):
        t=pi*i/count
        path.append((-width*cos(t),-69.5+25.5*sin(t)))
    centre=(0,-73,Z+.032)
    p.geo("grass",[centre]+[(*v,Z+.032) for v in path],
          [(0,(i+1)%len(path)+1,i+1) for i in range(len(path))],"lawn")
    # Low double fence and raised concrete walkway with a right angle.
    for i,(a,b) in enumerate(zip(path,path[1:]+path[:1])):
        n=max(1,round(hypot(a[0]-b[0],a[1]-b[1])/2.0))
        for j in range(n):
            if not p.detail and i%2 and n==1: continue
            x,y=[u+(v-u)*j/n for u,v in zip(a,b)]
            p.box("chalk",(x,y,Z+.395),(.065,.065,.79))
        for h in ((.36,.76) if p.detail else (.76,)):
            p.beam("alloy",(*a,Z+h),(*b,Z+h),.049)
    strip((0,-24),(0,-87),3.12,"sandstone",.24,.33)
    strip((0,-86.4),(37,-86.4),1.21,"sandstone",.255,.32)
    for j in range(29):
        strip((-1.54,-43.4-j*1.49),(1.54,-43.4-j*1.49),.038,"wall",.256,.021)
    for s in (-1,1):
        x=X*s
        p.box("asphalt",(x,(Y-25.1)/2,Z-.115),(5.5,abs(Y+25.1),.23),layer="entry")
        for j in range(10):
            strip((x,-27-j*5.91),(x,-29.7-j*5.91),.12,"chalk",.024,.03)
        for d in (-2.47,2.47):
            strip((x+d,-25.1),(x+d,Y),.14,"chalk",.022,.03)
    strip((22,-83.7),(30,-83.7),8.12,"concrete",.28,.37)
    strip((26.1,-78.5),(78,-72.6),3.93,"wall",-.022,.25)


def works(p):
    # Walkway rails along the channels. Subsurface shape estimated.
    for s in (-1,1):
        # The large red riser is only visible on the right in both G34
        # photos. The far end turns down ahead of the track bed.
        if s==1:
            x=32
            for d,r,mat in ((0,.81,"guard"),(2.15,.37,"oxide")):
                a,b=(x+d,-23.6,Z+1.27),(x+d,-8.66,Z+1.27)
                p.rod(mat,a,b,r,n=16,layer="water")
                for end in (a,b):
                    p.rod(mat,(*end[:2],Z),end,r,n=16,layer="water")
                for j in range(4):
                    y=-22.8+4.47*j
                    p.box("concrete",(x+d,y,Z+(1.27-r)*.5),(r*2.4,.39,1.29-r),layer="water")
                    p.rod("oxide",(x+d,y,Z+1.27),(x+d,y+.21,Z+1.27),r+.067,n=14,layer="water")
        else:
            # G15 oblique rear view shows the secondary run to the west.
            p.rod("guard",(-69,12,Z+.84),(-11,12,Z+.84),.27,layer="water")
            for x in range(-69,-10,5):
                p.box("concrete",(x,12,Z+.31),(.58,1.17,.62),layer="water")
            p.rod("guard",(-11,12,Z+.84),(-11,12,Z),.27,layer="water")
            p.rod("guard",(-69,12,Z+.84),(-69,12,Z),.27,layer="water")
        for y in (-23.7,-10.44):
            p.beam("sandstone",(s*35,y,Z-.1),(s*75,y,Z-.1),.38,.48,layer="edge")
            for i in range(15):
                u=s*(35+40*i/14)
                p.box("oxide",(u,y,Z+.55),(.078,.078,1.1),layer="edge")
            for h in (.58,1.08):
                p.beam("oxide",(s*35,y,Z+h),(s*75,y,Z+h),.057,layer="edge")


def apron(detail):
    p=Part("YARD","SLP · approach roads and apron",(0,0,0),["G15","G34","synthetic"],detail)
    p.layer="concrete"
    p.box("sandstone",(0,-29.5,Z-.176),(59,30,.312))
    p.box("sandstone",(0,-56.8,Z-.19),(48,25,.32))
    # A continuous apron with an actual slot. The lower liner spans all
    # coarse terrain cells affected by the grade cut at either detail level.
    def slab(x,y,w,d,level,mat='concrete',thickness=.33):
        p.box(mat,(x,y,Z+level-thickness*.5),(w,d,thickness))
    slab(0,20.32,116,34.36,-.038)
    slab(0,-6.32,116,6.36,-.038)
    for side in (-1,1):
        slab(side*34.07,0,47.86,6.28,-.038)
        slab(side*28.57,0,36.86,76,-.123,'wall',.13)
        slab(0,side*20.57,20.28,34.86,-.123,'wall',.13)
    p.box("sandstone",(0,-11.94,Z-.207),(62.3,5.25,.34))
    # Bring the shuttle bay and pedestrian apron up to the road datum.
    # Prior concrete stopped at Z-20 mm. The actual lane terminates here.
    slab(-18.0725,-20.68,22.455,8.84,0.,'concrete',.095)
    for x in (-28.31,-23.89):
        p.box('chalk',(x,-21.78,Z+.0008),(.078,5.86,.002),layer='bay')
    p.box('chalk',(-26.10,-18.81,Z+.0008),(4.50,.079,.002),layer='bay')
    # Pavement joints, paired rails and the cable gutters in the approach.
    for i in range(-8,9):
        p.box("wall",(i*3.63,-29.45,Z-.018),(.022,29.7,.008))
    for s in (-1,1):
        monitor(p,s)
        p.box("wall",(s*28,3.827,Z-.176),(55.9,1.306,.302))
        p.box("portal",(s*28,4.13,Z-.173),(55.9,.11,.31))
        p.box("wall",(s*29,10,Z-.166),(57.94,1.82,.29))
    access(p)
    works(p)
    return p
