"""Closed recovery visor. Estimated fit around the articulated headset, in metres."""
from math import sin, cos, sqrt, atan2, pi
from mathutils import Vector
from geometry import FINISH
from marine import cable

FINISH["optical"]=("112339",.19,.105)


def visor(p):
    # Map a square to a disk in longitude/latitude. The four edges join
    # tangentially, including where the cheek turns into the brow.
    nx,ny=(48,32) if p.detail else (24,16)
    rows=[]
    for j in range(ny+1):
        v=2*j/ny-1
        row=[]
        for i in range(nx+1):
            u=2*i/nx-1
            lon=1.51*u*sqrt(1-.5*v*v)
            lat=.055+.9*v*sqrt(1-.5*u*u)
            row.append(Vector((.134*sin(lon)*cos(.76*lat),.64+.151*sin(lat),
                               .017+.177*cos(lon)*cos(lat))))
        rows.append(row)
    # At the four turns the UV directions become nearly tangent. Split
    # towards the centre to avoid thin slivers and false reflection normals.
    triangles=[]
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i
            b,c,d=a+1,a+nx+2,a+nx+1
            if (i<nx//2)==(j<ny//2):
                triangles.extend(((a,b,c),(a,c,d)))
            else:
                triangles.extend(((a,b,d),(b,c,d)))
    p.geo("optical",[v for row in rows for v in row],triangles,layer="optics")

    edge=rows[0][:-1]+[r[-1] for r in rows[:-1]]+rows[-1][:0:-1]+[r[0] for r in rows[:0:-1]]
    # Loft the fabric back from the entire aperture. The bottom return
    # disappears into the neck ring, the crown rolls over the headset.
    def return_point(q,t):
        a=atan2(q.y-.642,q.x)
        seat=Vector((.12*cos(a),.641+sin(a)*(.154 if a>0 else .12),-.014))
        if t>1:
            back=(t-1)*pi/2
            return Vector((seat.x*cos(back),.641+(seat.y-.641)*cos(back),-.014-.085*sin(back)))
        control=Vector((.144*cos(a),.641+sin(a)*(.185 if a>0 else .12),q.z*.67))
        return q*(1-t)**2+control*(2*t*(1-t))+seat*t*t
    count=len(edge)
    bands=10 if p.detail else 5
    # Close the back with a single pole. A separate padded inner lining
    # prevents the bright outer shell showing through either side of the visor.
    shell=[return_point(q,j/bands) for j in range(2*bands) for q in edge]
    pole=len(shell)
    shell.append(Vector((0,.641,-.099)))
    faces=[(a,b,b+count,a+count) for j in range(2*bands-1) for i in range(count)
           for a,b in [(j*count+i,j*count+(i+1)%count)]]
    faces.extend((pole-count+i,pole-count+(i+1)%count,pole) for i in range(count))
    p.geo("pressure",shell,faces,layer="hood")
    centre=Vector((0,.641,.018))
    p.geo("cap",[q.lerp(centre,.033) for q in shell],
          [tuple(reversed(face)) for face in faces],layer="helmet")
    p.layer="helmet"
    # Compressed seal, polished retaining bead and a welt sewn into the hood.
    for mat,r,t in [("black",.007,0),("nickel",.003,.12),("collar",.004,.21)]:
        path=[return_point(q,t) for q in edge]
        cable(p,mat,path+path[:1],r)
