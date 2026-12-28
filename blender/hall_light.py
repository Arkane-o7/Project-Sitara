"""Static interior lighting, shared linear vertex multipliers in the GLB pack.

For the broad surfaces integrate the projected solid angles of the modelled
luminaires. A local occlusion term catches obstructions near the working surfaces.
Exposure and reflectance are inferred from G49, not measured photometry.
"""
from math import cos,sin,sqrt
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from geometry import Part

SLOPE=.285
FLARE=.465
HALF_WIDTH=9.29


def fixtures():
    for row in range(9):
        y=2.03+2.01*row
        for i in range(-7,7):
            x=2.66*(i+.5)
            if abs(x)+.80<HALF_WIDTH+FLARE*y:
                yield (x,-y,6.16+SLOPE*y)


def tint(mesh,values):
    coat=mesh.color_attributes.new(name="Return",type="FLOAT_COLOR",domain="POINT")
    mesh.color_attributes.active_color=coat
    for q,point in zip(values,coat.data):
        v=float(max(.09,min(1.,q)))
        point.color=(v,v,v,1.)


def plane(mesh,layer):
    vertices=np.asarray([v.co[:] for v in mesh.vertices])
    normals=np.asarray([v.normal[:] for v in mesh.vertices])
    x,y,z=vertices.T
    batten=np.maximum(0.,HALF_WIDTH-FLARE*y-np.abs(x))
    edge=np.minimum(batten,np.maximum(0.,-y))
    if layer=='ceiling':
        # Secondary diffuse return and the bright surround of the fixtures.
        glow=np.zeros(len(x))
        for a,b,c in fixtures():
            glow+=np.exp(-((x-a)**2+1.08*(y-b)**2)/.53)
        return .59+.415*glow-.36*np.exp(-edge*.32)
    fluence=np.zeros(len(x))
    for source in fixtures():
        ray=source-vertices
        length2=np.maximum(.3,np.einsum('ij,ij->i',ray,ray))
        incident=np.maximum(0.,np.einsum('ij,ij->i',ray,normals))
        emitted=np.maximum(0.,ray[:,2]+SLOPE*ray[:,1])/sqrt(1+SLOPE**2)
        fluence+=.38*incident*emitted/(length2*length2)
    if layer=='parquet':
        return (.18+3.32*fluence)*(.65+.35*np.minimum(edge*.5,1.))
    # Glancing light on the vertical acoustic panels, reduced by the skirting.
    end=6.22-SLOPE*y-z
    trim=np.maximum(0.,np.minimum(np.minimum(np.maximum(-y,batten),z),end))
    return (.27+7.35*fluence)*(.55+.45*(1-np.exp(-trim*1.74)))


def shade(mesh,tree):
    rays=[]
    for i in range(32):
        u=(i+.5)/32
        a=i*2.39996323
        rays.append(Vector((cos(a)*sqrt(u),sin(a)*sqrt(u),sqrt(1-u))))
    values=[]
    for v in mesh.vertices:
        q=v.normal.to_track_quat('Z','Y')
        start=v.co+v.normal*.002
        loss=0.
        for ray in rays:
            d=tree.ray_cast(start,q@ray,.49)[3]
            if d is not None:loss+=1.-d/.49
        values.append(max(.16,1.-loss/24))
    return values


class Interior(Part):
    def sheet(self,layer,material,point,u,v,m,n):
        a,b=Vector(u),Vector(v)
        p=Vector(point)
        if not self.detail:
            m,n=max(1,m//2),max(1,n//2)
        verts=[p+a*(i/m)+b*(j/n) for j in range(n+1) for i in range(m+1)]
        ids=(j*(m+1)+i for j in range(n) for i in range(m))
        self.geo(material,verts,[(k,k+1,k+m+2,k+m+1) for k in ids],layer)

    def finish(self):
        info=super().finish()
        objects=[o for o in self.nodes if o.type=='MESH']
        tree=None
        if self.id=='MCC.Console':
            points,faces=[],[]
            for obj in objects:
                n=len(points)
                points.extend(v.co.copy() for v in obj.data.vertices)
                faces.extend([n+i for i in f.vertices] for f in obj.data.polygons)
            tree=BVHTree.FromPolygons(points,faces)
        for obj in objects:
            layer=obj['surface']
            if layer in ('parquet','ceiling','acoustic'):
                tint(obj.data,plane(obj.data,layer))
            elif tree:
                tint(obj.data,shade(obj.data,tree))
        return info
