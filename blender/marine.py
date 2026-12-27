"""Shared loft and pipe helpers. Sections advance along the local +Y axis."""
from math import cos, sin, tau
from mathutils import Vector, Matrix
from geometry import FINISH

FINISH.update(dict(
    tube=("797f7f",.016,.82),nose=("989d98",.012,.71),antiskid=("494f51",.05,.92),
    strake=("24292b",.015,.62),rib=("404749",.04,.58),
    ferry=("7f898c",.21,.56),rov=("3a464d",.38,.52),
    rescue=("e65c22",.022,.49),neoprene=("18222c",.01,.87),cuff=("28313a",.015,.65),
    life=("9e3925",.015,.85),ash=("374653",.03,.81),visor=("142227",.24,.095),
    gloves=("2a2727",.01,.82),flash=("f8e4bc",.03,.33),signal=("ee8d28",.03,.51),
    line=("d9cb92",.02,.8),lap=("202427",.07,.55),
))


def shell(part,mat,sections,reverse=False):
    n=len(sections[0])
    assert all(len(r)==n for r in sections)
    verts=[p for section in sections for p in section]
    faces=[]
    for j in range(1,len(sections)):
        for i in range(n):
            a=(j-1)*n+i
            b=(j-1)*n+(i+1)%n
            faces.append((a,a+n,b+n,b))
    faces.extend((tuple(range(n)),tuple(reversed(range(len(verts)-n,len(verts))))))
    if reverse:
        faces=[tuple(reversed(f)) for f in faces]
    part.geo(mat,verts,faces)


def cable(part,mat,points,r,n=None):
    # Sweep continuous rings with a transported orthogonal basis.
    points=list(map(Vector,points))
    n=n or (8 if part.detail else 5)
    sections=[]
    for i,p in enumerate(points):
        axis=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        if i==0:
            side=axis.orthogonal().normalized()
        else:
            side=(side-axis*axis.dot(side)).normalized()
        up=side.cross(axis)
        rad=r[i] if isinstance(r,(tuple,list)) else r
        sections.append([p+rad*(side*cos(tau*k/n)+up*sin(tau*k/n)) for k in range(n)])
    shell(part,mat,sections)


def ellipse(part,mat,centre,radii,rot=None):
    rot=rot or Matrix.Identity(3)
    centre=Vector(centre)
    x,y,z=radii
    n=14 if part.detail else 8
    rings=9 if part.detail else 5
    sections=[]
    for i in range(rings+1):
        phi=(i/rings-.5)*3.127
        sections.append([centre+rot@Vector((x*cos(phi)*cos(tau*k/n),y*cos(phi)*sin(tau*k/n),z*sin(phi)))
                         for k in range(n)])
    shell(part,mat,sections,True)


def roundbox(part,mat,centre,size,r=.045,angle=0):
    # Chamfered metal boxes, vertical corner radii and rolled lips.
    x,y,z=[s*.5 for s in size]
    r=min(r,x*.92,y*.92,z*.85)
    n=4 if part.detail else 2
    corners=[(1,1),(-1,1),(-1,-1),(1,-1)]
    roll=Matrix.Rotation(angle,3,"Z")
    rings=[]
    for h,fac in [(-z,.70),(-z+.3*r,1.),(z-.3*r,1.),(z,.70)]:
        ring=[]
        for j,(a,b) in enumerate(corners):
            for k in range(n+1):
                t=tau*(j+k/n)/4
                v=Vector((a*(x-r)+fac*r*cos(t),b*(y-r)+fac*r*sin(t),h))
                ring.append(Vector(centre)+roll@v)
        rings.append(ring)
    shell(part,mat,rings,True)
