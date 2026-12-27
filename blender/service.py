"""SM, crewed reconstruction after G06/G20/G66–68. Metres in the vehicle frame."""
from math import cos, pi, sin, sqrt, tau
import json
from pathlib import Path
from random import Random
from mathutils import Vector
from geometry import Part, polar

# Estimated leaf corner positions from the G68 fit. See tools/module_survey.py.
PACK=Path(__file__).resolve().parents[1]/"missions/gaganyaan/habitat.json"
ROOT_RADIUS,HUB,PITCH,STEP,LEAF,HEIGHT=json.loads(PACK.read_text())["fields"]["array_rig"]["value"]
AXIS=34+HUB
COUNT=5


def structure(p):
    # One continuous hollow hexagonal drum with welded corner seams.
    def hexagon(mat,start,end,apothem,thickness,layer):
        vertices=[polar(pi/6+j*pi/3,d*2/sqrt(3),z)
                  for d,z in [(apothem,start),(apothem,end),(apothem-thickness,end),(apothem-thickness,start)]
                  for j in range(6)]
        faces=[]
        for i in range(4):
            a,b=i*6,(i+1)%4*6
            for j in range(6):
                k=(j+1)%6
                faces.append((a+j,a+k,b+k,b+j))
        p.geo(mat,vertices,faces,layer)

    hexagon("alloy",34.21,36.47,1.421,.044,"shell")
    for z in (34.20,36.402):
        hexagon("foil",z,z+.083,1.454,.133,"flanges")
    p.band("steel",34.071,1.514,.145,depth=.225,layer="flanges")
    p.band("chalk",34.040,1.532,.056,depth=.205,layer="flanges")
    p.band("alloy",34.00,1.548,.045,depth=.188,layer="flanges")
    p.rod("carbon",(0,0,34.29),(0,0,34.34),1.402,n=p.n,layer="deck")
    p.rod("foil",(0,0,36.431),(0,0,36.49),1.40,n=p.n,layer="deck")
    p.band("steel",36.684,1.40,.064,depth=.23,layer="adapter")
    # The bright collar in G68 wraps the gap below the dark mating ring.
    # Retain the physical ring. Treat the corrugations as illustrative.
    p.lathe("gilt",[(36.45,1.474),(36.518,1.49),(36.566,1.473),
        (36.615,1.443),(36.643,1.451),(36.698,1.39),(36.687,1.366),
        (36.576,1.431),(36.463,1.429)],layer="adapter")
    for i in range(6):
        a=pi/6+i*pi/3
        p.rod("gilt",polar(a,1.478,36.41),polar(a,1.202,36.70),.135,.118,layer="adapter")
        for b in (-.205,.205):
            p.rod("steel",polar(a+b,1.367,36.51),polar(a+b,1.318,36.718),.032,n=10,layer="adapter")
            p.rod("foil",polar(a+b,1.319,36.67),polar(a+b,1.318,36.721),.047,n=10,layer="adapter")
        p.rod("alloy",polar(a+.275,1.247,36.44),polar(a+.275,1.28,36.717),.041,n=8,layer="adapter")
        if p.detail:
            for b in range(6):
                u=a+b*tau/36
                p.rod("steel",polar(u,1.52,34.067),polar(u,1.554,34.067),.015,n=6,layer="fixings")
    for j in range(6):
        blanket(p,j)


def blanket(p,face):
    """Closed gold blankets with short angled creases pulled to the seam rails."""
    a=face*pi/3
    normal=Vector((cos(a),sin(a),0))
    across=Vector((-sin(a),cos(a),0))
    rng=Random(420+face)
    nx,nz=(27,38) if p.detail else (11,15)
    verts,faces=[],[]
    for j in range(nz+1):
        for i in range(nx+1):
            u,v=i/nx,j/nz
            y=(u-.5)*1.64
            z=34.215+v*2.242
            # Creases meet the tensioned edges. Bound jitter so every
            # projected triangle retains its winding, including on Low.
            raised=.021+.009*sin(25*u+v*7)+.007*cos(u*9-v*16)
            if 0<i<nx and 0<j<nz:
                y+=rng.uniform(-.012,.012)
                z+=rng.uniform(-.012,.012)
                ridge=abs(sin(11*u+19*v+2*cos(18*u-5*v)))
                raised=max(.001,raised+.022*(.6-ridge)+rng.uniform(-.016,.016))
            else:raised=0
            verts.append(normal*(1.438+raised)+across*y+Vector((0,0,z)))
    count=len(verts)
    verts.extend([pt-.014*normal for pt in verts[:]])
    w=nx+1
    for j in range(nz):
        for i in range(nx):
            q=j*w+i
            quad=(q,q+1,q+1+w,q+w)
            if rng.choice((True,False)):quad=quad[1:]+quad[:1]
            for triangle in ((quad[0],quad[1],quad[2]),(quad[2],quad[3],quad[0])):
                faces.append(triangle)
                faces.append(tuple(k+count for k in reversed(triangle)))
    boundary=list(range(w))+[j*w+nx for j in range(1,nz+1)]
    boundary+=[nz*w+i for i in range(nx-1,-1,-1)]+[j*w for j in range(nz-1,0,-1)]
    for i,j in zip(boundary,boundary[1:]+boundary[:1]):
        faces.append((j,i,count+i,count+j))
    p.geo("gilt",verts,faces,"blankets")
    centre=lambda d,t,z:normal*d+across*t+Vector((0,0,z))
    for t in (-.824,.824):
        p.box("foil",centre(1.431,t,35.34),(.034,.027,2.226),a,layer="blankets")
    if face in (0,3):return
    # Representative exposed plates on the non-array faces. Tape and test cables omitted.
    if face in (1,4):
        # Fit the centre of the three white rectangles separately from
        # the stowed board corners. The opposite face is inferred.
        for t,z,width in ((-.38,36.02,.296),(.305,36.02,.296),(-.06,34.965,.488)):
            p.box("foil",centre(1.468,t,z),(.062,width+.055,width+.055),a,layer="interfaces")
            p.box("ceramic",centre(1.501,t,z),(.017,width,width),a,layer="interfaces")
            if width>.40:
                for k in (-1,1):
                    for j in (-1,1):
                        p.box("steel",centre(1.517,t+k*.108,z+j*.087),(.015,.022,.032),a,layer="interfaces")
                for j in (-.08,.032,.153):
                    p.box("foil",centre(1.522,t+.012,z+j),(.019,.078,.029),a,layer="interfaces")
            if p.detail:
                for i in range(1,8):
                    p.box("chalk",centre(1.512,t+width*(i/8-.5),z),(.005,.006,width),a,layer="interfaces")
        # Long covered run from the upper connector to the bottom rail.
        p.box("gilt",centre(1.486,-.55,35.048),(.041,.11,1.244),a,layer="interfaces")
        for h in (34.353,35.544):
            p.box("steel",centre(1.51,-.55,h),(.057,.115,.122),a,layer="interfaces")
        p.box("alloy",centre(1.484,-.49,35.738),(.145,.196,.174),a,layer="interfaces")
        for t in (-.557,-.424):
            p.rod("ceramic",centre(1.53,t,35.787),centre(1.53,t,35.92),.032,n=8,layer="interfaces")
    elif p.detail:
        for t in (-.58,.58):
            p.box("alloy",centre(1.485,t,35.81),(.042,.166,.225),a,layer="interfaces")


def bell(p,start,end,radius,layer,n):
    # Open, double-walled bells. A separate throat closes the visible interior.
    axis=(end-start).normalized()
    u=axis.cross(Vector((1,0,0)) if abs(axis.x)<.8 else Vector((0,1,0))).normalized()
    v=axis.cross(u)
    rings=((0,.28),(.23,.55),(.64,.89),(.98,1),(1,1),(1,.925),(.65,.822),(.245,.47),(0,.20))
    verts=[start+(end-start)*t+radius*factor*(cos(i*tau/n)*u+sin(i*tau/n)*v)
           for t,factor in rings for i in range(n)]
    faces=[]
    for k in range(len(rings)):
        a,b=k*n,(k+1)%len(rings)*n
        for i in range(n):
            j=(i+1)%n
            faces.append((a+i,a+j,b+j,b+i))
    p.geo("gunmetal",verts,faces,layer)
    p.rod("black",start-.01*axis,start+.009*axis,radius*.27,n=n,layer=layer)


def propulsion(p):
    # G20 established counts. Layout and thrust axes remain estimates.
    for i in range(5):
        a=i*tau/5
        nozzle=polar(a,.8,34)
        bell(p,Vector(polar(a,.8,34.287)),Vector(nozzle),.171,"engine",28 if p.detail else 12)
        p.rod("alloy",polar(a,.83,34.38),polar(a,.83,36.39),.46,n=24,layer="tank")
        p.socket("nozzle"+str(i+1),nozzle)
    for i,face in enumerate((1,2,4,5)):
        a=face*pi/3
        n=Vector((cos(a),sin(a),0))
        t=Vector((-sin(a),cos(a),0))
        centre=n*1.51+t*(.50 if face in (1,4) else -.50)+Vector((0,0,34.44))
        p.box("foil",centre,(.232,.268,.25),a,layer="jets")
        for j,axis in enumerate((t,-t,Vector((0,0,1)),Vector((0,0,-1)))):
            root=centre+.08*n+.12*axis
            tip=root+.083*n+.118*axis
            bell(p,root,tip,.060,"jets",14 if p.detail else 8)
            p.socket("jet"+str(i*4+j+1),list(tip))


def wing(p,s):
    label="wingL" if s<0 else "wingR"
    root=(s*ROOT_RADIUS,0,AXIS)
    p.rod("steel",(s*1.42,0,AXIS),(s*1.53,0,AXIS),.174,n=24,layer="drive")
    p.rod("alloy",(s*1.51,0,AXIS),(s*1.59,0,AXIS),.11,n=18,layer="drive")
    p.socket("drive"+label[-1],root)
    # The yoke and each leaf remain in stowed coordinates in the interchange file.
    # Each is a separate rigid layer under SM. The leading arm opens from -Y.
    y=-PITCH/2
    p.layer=label+"0"
    p.rod("steel",(root[0],0,AXIS-.068),(root[0],0,AXIS+.068),.012,n=12)
    for sign in [-1,1]:
        p.beam("alloy",(root[0],0,AXIS+sign*.036),(root[0],y,AXIS+sign*.51),.024,.044)
    p.box("carbon",(root[0],y,AXIS),(.024,.040,1.082))
    for i in range(COUNT):
        p.layer=label+str(i+1)
        x=s*(ROOT_RADIUS+(i+.5)*STEP)
        front=-s*((-1)**i)
        p.box("graphite",(x,0,AXIS),(.028,LEAF,HEIGHT))
        p.box("silicon",(x+front*.0155,0,AXIS),(.003,1.586,1.548))
        for side in (-1,1):
            p.box("steel",(x,side*.812,AXIS),(.038,.016,HEIGHT))
            p.box("steel",(x,0,AXIS+side*.793),(.038,1.61,.014))
        for j in range(1,8 if p.detail else 4):
            spacing=(j/(8 if p.detail else 4)-.5)
            for offset in (0,1):
                dims=(.003,1.586,.005) if offset else (.003,.005,1.548)
                p.box("grid",(x+front*.0185,0 if offset else 1.586*spacing,
                         AXIS+1.548*spacing if offset else AXIS),dims)
        for k in (-1,1):
            # Interleave the hinge ears axially. Pitch centres are on the seam.
            px=s*(ROOT_RADIUS+(i+(k+1)/2)*STEP)
            py=k*((-1)**i)*PITCH/2
            if i==COUNT-1 and k==1:continue
            for side in (-1,1):
                z=AXIS+side*.51
                p.beam("alloy",(x,py*.94,z+.027*k),(px,py,z+.027*k),.029)
                p.rod("alloy",(px,py,z+.027*k-.025),(px,py,z+.027*k+.025),.022,n=8)
                if k<0:p.rod("steel",(px,py,z-.064),(px,py,z+.064),.009,n=8)
        if p.detail or i==COUNT-1:
            for a in (-1,1):
                for b in (-1,1):
                    entry=Vector((x-front*.014,.435*a,AXIS+.365*b))
                    p.rod("seal",entry,entry-Vector((front*.011,0,0)),.068,n=12)
                    if p.detail:p.rod("steel",entry,entry-Vector((front*.014,0,0)),.025,n=8)
    p.layer="skin"


def service(detail):
    p=Part("SM","Service module",(0,0,34),["G01","G06","G07","G20","G66","G67","G68"],detail)
    structure(p)
    propulsion(p)
    wing(p,-1)
    wing(p,1)
    return p
