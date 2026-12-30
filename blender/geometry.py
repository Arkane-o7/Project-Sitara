"""Metre-scale mesh construction. Batch by functional part and layer for both renderers."""
from collections import defaultdict
from math import cos, sin, tau
import bpy
from mathutils import Vector, Matrix

# sRGB albedo, metalness and perceptual roughness, illustrative finish samples.
FINISH = {
    "lift_floor": ("b6b2a5",.09,.58), "lift_glass": ("88a9b7",.07,.18),
    "lift_panel": ("96a6ac",.43,.37), "lift_brush": ("a5b0b4",.48,.40),
    "diffuser": ("eef8ff",.0,.41), "lift_sill": ("e0dcc9",.04,.65),
    "lift_enamel": ("18405e",.12,.58),
    "gilt": ("efb728",.63,.235), "graphite": ("232534",.12,.58),
    "silicon": ("202765",.26,.23), "grid": ("65749e",.52,.38),
    "asphalt": ("363539",.01,.92), "sandstone": ("b5a28e",0.,.92),
    "grass": ("727441",0.,.98),
    "satin": ("c4c5c8",.55,.37),
    "thermal": ("a66645",.03,.72), "seam": ("797060",.35,.53),
    "liner": ("c8c9bf",.04,.58), "fabric": ("455a62",.02,.91),
    "piping": ("ccd2cd",.04,.65), "seal": ("212b31",.03,.73),
    "webbing": ("b78449",.015,.86),
    "ceramic": ("e7e9e5", .06, .32), "chalk": ("ced3d2", .08, .45),
    "orange": ("ce6131", .08, .43), "cork": ("a54d2c", .12, .6),
    "oxide": ("9c382e", .17, .53), "carbon": ("20242a", .21, .48),
    "black": ("0c131d", .04, .33), "navy": ("173c5c", .18, .27),
    "alloy": ("abb8bc", .77, .29), "steel": ("576674", .69, .44),
    "burnish": ("514b44", .52, .49),
    "gunmetal": ("353d45", .71, .35), "foil": ("dea857", .83, .24),
    "copper": ("bd724a", .63, .26), "chrome": ("c7d5da", .92, .18),
    "frost": ("d8e6eb", .01, .72), "rubber": ("333038", .01, .86),
    "glass": ("143244", .38, .11), "rail": ("edb33d", .09, .41),
    "truss": ("668498", .39, .54), "beam": ("8ea3af", .36, .4),
    "concrete": ("85817e", .0, .81), "deck": ("484f55", .47, .55),
    "lamp": ("ffd5a1", .0, .22), "green": ("198455", .15, .33),
    "flood": ("f3fbff", .0, .14), "beacon": ("ff3823", .0, .18),
    "guard": ("b32117", .2, .39), "portal": ("556572", .15, .61),
    "saffron": ("ff9933",0.,.52), "india_green": ("138808",0.,.52),
    "chakra": ("000080",0.,.52), "white": ("ffffff",0.,.52),
    "isro_blue": ("0d87cf",0.,.52), "isro_orange": ("f47216",0.,.52),
    "wall": ("757d7c", .14, .69), "shade": ("2a3740", .18, .68),
    "paving": ("53677c", .19, .6), "crane": ("b98325", .38, .46),
}

def linear(hex_rgb):
    def transform(c):
        return c / 12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return [transform(int(hex_rgb[i:i+2],16)/255) for i in (0,2,4)] + [1.0]

def material(name):
    key = "finish." + name
    mat = bpy.data.materials.get(key)
    if mat:
        return mat
    mat = bpy.data.materials.new(key)
    rgb, metal, rough = FINISH[name]
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = linear(rgb)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if name=="lift_glass":
        mat.surface_render_method='BLENDED'
        mat.use_backface_culling=True
        bsdf.inputs["Alpha"].default_value=.125
    if name in ("diffuser","lift_sill"):
        bsdf.inputs["Emission Color"].default_value=linear(rgb)
        bsdf.inputs["Emission Strength"].default_value=1.36 if name=="diffuser" else .49
    if name in ("lamp","flood","beacon"):
        bsdf.inputs["Emission Color"].default_value = linear(rgb)
        bsdf.inputs["Emission Strength"].default_value = 9 if name=="flood" else 4
    return mat

def empty(name, parent, position, part):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    obj.location = position
    obj["part"] = part
    return obj

def polar(a, radius, z, x=0, y=0):
    return Vector((x+radius*cos(a), y+radius*sin(a), z))

class Part:
    def __init__(self, part, label, pivot, evidence, detail):
        self.id = part
        self.label = label
        self.detail = detail
        self.pivot = Vector(pivot)
        self.evidence = evidence
        self.nodes = [empty(part, None, pivot, part)]
        self.root = self.nodes[0]
        self.sockets = {}
        self.data = defaultdict(lambda: [[], [], []])
        self.layer = "skin"
        self.n = 72 if detail else 32

    def socket(self, name, position):
        self.nodes.append(empty(self.id+"."+name, self.root, Vector(position)-self.pivot, self.id))
        self.sockets[name] = list(position)

    def geo(self, mat, verts, faces, layer=None):
        v, f, m = self.data[layer or self.layer]
        start = len(v)
        v.extend(verts)
        for face in faces:
            f.append(tuple(start+i for i in face))
            m.append(mat)

    def finish(self):
        all_verts = []
        for layer,(v,f,m) in self.data.items():
            key = self.id+"."+layer
            mesh = bpy.data.meshes.new(key)
            mesh.from_pydata([Vector(point)-self.pivot for point in v], [], f)
            all_verts.extend(v)
            mats = list(dict.fromkeys(m))
            for mat in mats:
                mesh.materials.append(material(mat))
            mesh.polygons.foreach_set("material_index", [mats.index(name) for name in m])
            mesh.polygons.foreach_set("use_smooth", [True]*len(f))
            # Keep folds continuous across the loft rings and retain hard
            # silhouette breaks on fittings and machined surfaces.
            soft=self.id.startswith(("MCC.OP","MCC.Head","REC.Suit","REC.Boot","REC.Thigh","REC.Landing",
                                     "REC.Head","REC.Fore","REC.Upper","REC.Knee")) and layer in (
                "sleeve","lap","leg","crew","glove","hood","visor","limbs","suit")
            # A creased front panel needs uninterrupted shading between
            # tightly spaced compression folds. Fittings live on other layers.
            if self.id.startswith("REC.Suit") and layer=="torso":
                mesh.set_sharp_from_angle(angle=2.24)
            else:
                mesh.set_sharp_from_angle(angle=1.24 if soft else .26 if layer=="blankets" else .55)
            mesh.update()
            obj = bpy.data.objects.new(key, mesh)
            bpy.context.scene.collection.objects.link(obj)
            obj.parent = self.root
            obj["part"] = self.id
            obj["surface"] = layer
            self.nodes.append(obj)
        return dict(id=self.id, label=self.label, pivot_enu=list(self.pivot),
                    bounds_enu=[[fn(axis) for axis in zip(*all_verts)] for fn in [min, max]],
                    sockets=self.sockets, provenance=self.evidence, layers=list(self.data))

    def lathe(self, mat, profile, x=0, y=0, n=None, layer=None, arc=None):
        """Closed annular solid. Walk outside of (z,r) contour from bottom to top."""
        n = n or self.n
        start, end = arc or (0, tau)
        count = n+1 if arc else n
        verts = [polar(start+(end-start)*i/n,r,z,x,y)
                 for z,r in profile for i in range(count)]
        faces = []
        for j in range(len(profile)):
            a, b = j*count, ((j+1)%len(profile))*count
            for i in range(n):
                k = (i+1)%count
                faces.append((a+i,a+k,b+k,b+i))
        if arc:
            faces += [tuple(range(0,len(verts),count)), tuple(range(len(verts)-1,0,-count))]
        self.geo(mat, verts, faces, layer)

    def loft(self, mat, profile, layer=None):
        """Close a solid through displaced circular rings (z, radius, x, y)."""
        verts = [polar(tau*i/self.n,r,z,x,y) for z,r,x,y in profile for i in range(self.n)]
        faces=[]
        for j in range(len(profile)):
            a=j*self.n
            b=((j+1)%len(profile))*self.n
            for i in range(self.n):
                k=(i+1)%self.n
                faces.append((a+i,a+k,b+k,b+i))
        self.geo(mat,verts,faces,layer)

    def band(self, mat, z, r, h, x=0, y=0, depth=.021, **kw):
        self.lathe(mat, [(z,r),(z+h,r),(z+h,r-depth),(z,r-depth)],x,y,**kw)

    def box(self, mat, centre, size, angle=0, layer=None, rotation=None):
        rot = rotation if rotation is not None else Matrix.Rotation(angle, 3, "Z")
        sx,sy,sz = (a/2 for a in size)
        verts = [Vector(centre)+rot@Vector((x,y,z)) for z in (-sz,sz)
                 for x,y in [(-sx,-sy),(sx,-sy),(sx,sy),(-sx,sy)]]
        self.geo(mat,verts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],layer)

    def rod(self, mat, a, b, radius, upper=None, n=12, layer=None):
        a,b = Vector(a),Vector(b)
        d = (b-a).normalized()
        u = d.cross(Vector((1,0,0) if abs(d.x)<.8 else (0,1,0))).normalized()
        v = d.cross(u)
        verts = [p+r*(cos(i*tau/n)*u+sin(i*tau/n)*v)
                 for p,r in [(a,radius),(b,upper if upper is not None else radius)] for i in range(n)]
        faces = [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
        faces.extend([tuple(reversed(range(n))),tuple(range(n,2*n))])
        self.geo(mat,verts,faces,layer)

    def beam(self, mat, a, b, width, depth=None, layer=None):
        delta = Vector(b)-Vector(a)
        rot = delta.to_track_quat("Z","Y").to_matrix()
        self.box(mat,Vector(a)+delta/2,(width,depth or width,delta.length),rotation=rot,layer=layer)

    def bolts(self, z, radius, x=0, total=36):
        if not self.detail:
            return
        for i in range(total):
            a=i*tau/total
            self.rod("alloy",polar(a,radius,z,x),polar(a,radius+.018,z,x),.023,n=6,layer="fixings")
