"""First Pad lattice towers. F17/F18 dimensions, F19/F20 silhouette.

Three tapered silver frames with an upper painted section, an independent
head and a pair of thin lines per span. Bracing pitch, thicknesses, colours,
attachments and sag are estimates. Decorative geometry only.
"""
from mathutils import Vector

from first_pad import Upright, TURN, installed, fp
from geometry import Part

EVIDENCE=['F09','F11','F17','F18','F19','F20','synthetic']

# Height in metres from the estimated apron, across the axes of the legs.
PROFILE=((1.,16.6),(10.,15.3),(19.8,14.0),(29.5,12.6),(39.,11.3),
         (49.,10.),(59.,8.65),(69.,7.4),(78.,6.25),(87.,5.18),
         (96.,4.18),(104.,3.6),(112.,3.52),(119.76,3.48))


def tower(number,e,n,detail):
    p=Upright('FLP.Mast'+str(number),'First Pad · lightning tower '+str(number),
              detail,(*installed(e,n),fp.END+TURN),EVIDENCE)
    sign=((-1,-1),(1,-1),(1,1),(-1,1))

    def pt(i,level):
        x,y=sign[i%4]
        z,w=PROFILE[level]
        return Vector((x*w*.5,y*w*.5,z))

    p.box('concrete',(0,0,-.058),(19.18,19.18,.152),layer='pad')
    for j in range(4):
        a=pt(j,0)
        p.box('concrete',(a.x,a.y,.55),(1.98,1.98,1.06),layer='foot')
        p.box('deck',(a.x,a.y,1.16),(.87,.87,.27),layer='anchors')
        for k in range(len(PROFILE)-1):
            a,b,c,d=pt(j,k),pt(j+1,k),pt(j,k+1),pt(j+1,k+1)
            paint='oxide' if a.z>=96. else 'pif_haze'
            # Wide lower panels with opposing diagonal bracing. The top
            # uses smaller bays after the taper ends.
            girder=.275 if k<6 else .201
            p.beam(paint,a,c,girder,layer='shaft')
            p.beam(paint,a,b,.164,layer='shaft')
            mid=(c+d)/2
            for low,high in ((a,c),(b,d)):
                p.beam(paint,low,mid,.145 if k<7 else .112,layer='shaft')
                if detail or k<4:
                    hinge=(low+mid)*.5
                    p.beam(paint,hinge,high,.105,layer='shaft')
                    if detail:
                        p.beam(paint,hinge,(low+high)/2,.077,layer='shaft')
                        p.beam(paint,hinge,(high+mid)/2,.061,layer='shaft')
            if detail:
                p.box(paint,a,(.31,.36,.36),layer='gussets')
    for index in (2,4,6,8,10,13):
        z,w=PROFILE[index]
        # Photographs show intermediate access decks within the lattice
        # rather than large solid storeys or all-around light banks.
        span=min(3.15,w*.8)
        p.box('deck',(0,0,z-.04),(span,span,.13),layer='landings')
        if detail:
            for j in range(4):
                a=pt(j,index)
                p.beam('pif_steel',a,Vector((0,0,z)),.19,layer='anchors')
                sx,sy=sign[j]
                p.box('pif_haze',(sx*span/2,sy*span/2,z+.53),(.071,.071,1.08),layer='ladder')
                p.beam('pif_haze',(sx*span/2,sy*span/2,z+1.06),
                       (*[u*span/2 for u in sign[(j+1)%4]],z+1.06),.063,layer='ladder')
    if detail:
        for s in (-.4,.4):
            p.box('pif_haze',(s,-.48,60.),(.1,.12,119.4),layer='ladder')
        for k in range(149):
            p.box('pif_haze',(0,-.48,.73+.8*k),(.85,.066,.061),layer='ladder')
    p.box('oxide',(0,0,119.88),(4.38,4.38,.24),layer='shaft')
    p.rod('oxide',(0,0,120.),(0,0,130.),.56,.48,n=12 if detail else 8,layer='tip')
    if detail:
        for k in range(14):
            z=120.63+k*.7
            p.rod('oxide',(0,0,z),(0,0,z+.16),.67,.63,n=12,layer='tip')
    return p


def lightning(detail):
    masts=[tower(i,x,y,detail) for i,(x,y) in enumerate(fp.LATTICES,1)]
    p=Part('FLP.Wires','First Pad · suspension wires, estimated',installed(0,0),EVIDENCE,detail)
    def at(mast,z):
        return Vector(mast.origin)+mast.orientation@Vector((0,0,z))
    # Do not turn a thin wire into a broad visible stripe at orbital range.
    count=24 if detail else 8
    for i in range(3):
        for z,sag in ((129.74,2.45),(123.2,4.3)):
            a,b=at(masts[i-1],z),at(masts[i],z)
            prev=a
            for j in range(1,count+1):
                t=j/count
                q=a.lerp(b,t)
                q.z-=4*sag*t*(1-t)
                p.rod('gunmetal',prev,q,.006,n=4,layer='span')
                prev=q
    return masts+[p]
