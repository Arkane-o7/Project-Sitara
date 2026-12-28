"""Fictional crew, using only the CC0 MakeHuman neutral head surface."""
from functools import lru_cache
from math import cos
from pathlib import Path
import bpy
from mathutils import Vector
from geometry import FINISH
from marine import ellipse, cable

FINISH.update(dict(
    cap=("212834",.015,.87), trim=("8894a0",.13,.65), iris=("34211b",.03,.29),
    lash=("22191a",0.,.78), sclera=("b6a89b",0.,.38), ear=("363b44",.16,.5),
    skin0=("ac6c48",.0,.72), skin1=("c2855e",.0,.73), skin2=("914f32",.0,.75),
    lip0=("83463b",0.,.59), lip1=("a15c50",0.,.59), lip2=("733b34",0.,.6),
    beard=("503831",0.,.89),
))


@lru_cache(maxsize=2)
def neutral(detail):
    verts, faces = [], []
    for line in (Path(__file__).resolve().parents[1]/'assets/crew/head.obj').read_text().splitlines():
        if line.startswith("v "):
            verts.append(Vector(tuple(map(float,line.split()[1:]))))
        if line.startswith("f "):
            faces.append(tuple(int(v)-1 for v in line.split()[1:]))
    if not detail:
        mesh=bpy.data.meshes.new("head-source")
        mesh.from_pydata(verts,[],faces)
        obj=bpy.data.objects.new("head-reduce",mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.modifiers.new("reduce","DECIMATE").ratio=.21
        reduced=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        verts=[v.co.copy() for v in reduced.vertices]
        faces=[tuple(f.vertices) for f in reduced.polygons]
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.meshes.remove(mesh)
    return verts,faces


def head(p,i,origin,rot,comms=True,*,bare=False):
    """Axes in the garment frame are +Y up, +Z forward."""
    verts,faces=neutral(p.detail)
    width=(.100,.094,.097)[i]
    height=(.09,.094,.091)[i]
    def at(v):
        x,y,z=v
        return origin+rot@Vector((x*width,(y-7.284)*height,(z-.51)*.097))
    def cord(mat,pts,r):
        cable(p,mat,[at(pt) for pt in pts],r,n=6 if p.detail else 4)
    def disc(mat,x,y,z,w,h,d):
        ellipse(p,mat,at((x,y,z)),(w*width,h*height,d*.097),rot)

    # Deeper mandible on the first occupant. A soft skullcap fits over the
    # scalp, leaving the eyes, cheekbones and chin unobstructed.
    def fitted(v):
        x,y,z=v
        jaw=max(0,min(1,(7.12-y)*1.5))
        x*=1+(.12,-.018,.065)[i]*jaw
        z+=jaw*(.037,0,.016)[i]
        return at((x,y,z))
    skin,lip='skin'+str(i),'lip'+str(i)
    colours=[]
    for f in faces:
        x,y,z=sum((verts[k] for k in f),Vector())/len(f)
        x=abs(x)
        colour=skin
        if not bare and (z<.63 or y>7.84-.47*x*x or (x>.63 and z<1.02)):
            colour="cap"
        elif z>1.33 and ((y-6.625)/.105)**2+(x/.255)**2<1:
            colour=lip
        elif z>1.37 and i==0 and (6.68+.015*cos(x*12)<y<6.78-.17*x and x<.25):
            colour="beard"
        elif z>1.28 and .035<x<.16 and 6.796<y<6.86 and z<1.55:
            colour='beard'
        colours.append(colour)
    p.geo(skin,[fitted(v) for v in verts],faces)
    p.data[p.layer][2][-len(faces):]=colours
    for side in (-1,1):
        x=side*.308
        disc("sclera",x,7.284,1.245,.159,.16,.161)
        disc("iris",x,7.282,1.398,.062,.063,.016)
        if p.detail:
            disc("lash",x,7.28,1.412,.032,.034,.008)
            disc("white",x-.019,7.304,1.42,.011,.012,.005)
        cord("lash",[(side*a,b,c) for a,b,c in
             ((.145,7.432,1.493),(.257,7.48,1.463),(.392,7.49,1.41),(.477,7.46,1.354),(.54,7.424,1.285))],
             [.003,.005,.005,.0035,.001])
        if p.detail:
            cord("lash",[(side*a,b,c) for a,b,c in
                 ((.18,7.267,1.375),(.26,7.321,1.407),(.35,7.329,1.41),(.433,7.299,1.366))],.0014)
        if not bare:disc("cap",side*.73,7.02,.52,.207,.46,.364)
        if comms:
            disc("ear",side*.84,7.05,.53,.15,.371,.317)
            cord("cap",[(side*.79,7.1,.8),(side*.65,6.55,.85),(side*.44,6.23,.99),
                         (side*.23,6.095,1.13),(0,6.097,1.17)],.009)
            cord("ear",[(side*.825,7.07,.62),(side*.84,7.53,.68),
                        (side*.59,7.97,.68),(side*.27,8.36,.67),(0,8.47,.66)],.012)
    if bare:return
    cord("cap",[(x,7.84-.47*x*x,z) for x,z in
         [(-.685,1.035),(-.56,1.24),(-.36,1.398),(-.19,1.47),(0,1.49),
          (.19,1.47),(.36,1.398),(.56,1.24),(.685,1.035)]],.009)
    if comms:
        cord("ear",[(-.93,6.97,.66),(-.807,6.71,1.038),(-.54,6.63,1.52),(-.208,6.59,1.718)],.0031)
        disc("cap",-.194,6.59,1.72,.134,.079,.074)
