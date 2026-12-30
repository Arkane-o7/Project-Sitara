"""Compare live uprighting bags and imported crew module in two bench views.

Work from manual landmark readings and the meshes. Agency previews, if
present in the ignored reference folder, are used for local overlays only.
"""
import json
from pathlib import Path
import sys

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tests"))
from profile import read

SURVEY=ROOT/"artifacts/water/survey"
PHOTO=ROOT/"artifacts/reference/recovery"
# Principal point in the working image or crop. Pixel centres of near,
# right and left secondaries plus the top ring. Outer tangencies reserved.
SIGHTS={
    "G10": ([287.,292.5],[(418,268),(477,93),(88,121),(324,83)],
            [(316,161,523,375),(404,23,552,163),(9,41,168,200),(243,52,407,111)]),
    "G85": ([337.5,240.],[(424,620),(779,289),(184,249),(442,270)],
            [(257,442,592,798),(654,175,904,402),(None,138,None,None),(326,216,561,327)])
}
# The G85 far left bag is partly hidden. Two more bags are visible.
OTHER=[(176,339),(526,195)]


def fit(name,centres):
    pivot,observed,_=SIGHTS[name]
    def projection(p):
        distance,az,el,roll,u,v,f=p
        ca,sa=np.cos(az),np.sin(az)
        ce,se=np.cos(el),np.sin(el)
        cr,sr=np.cos(roll),np.sin(roll)
        side=np.array([-sa,ca,0])
        up=np.array([-se*ca,-se*sa,ce])
        axes=np.array([cr*side+sr*up,sr*side-cr*up,[-ce*ca,-ce*sa,-se]])
        centre=centres[3:].mean(axis=0)
        eye=centre-np.einsum("ij,i->j",axes,[(u-pivot[0])*distance/f,(v-pivot[1])*distance/f,distance])

        def project(x):
            xyz=np.einsum("...j,ij->...i",np.asarray(x)-eye,axes)
            return xyz[...,:2]*f/xyz[...,2:]+pivot
        return project,eye,axes
    points=np.vstack([centres[3:],[0,0,39.7]])
    def error(p):
        return (projection(p)[0](points)-observed).ravel()
    start=[7,.65 if name=="G10" else 1.06,.47,0,0.,0.,1150]
    start[4:6]=np.mean(observed[:3],axis=0)
    start[-1]=1200 if name=="G10" else 1860
    best=least_squares(error,start,bounds=([3,-.5,.12,-.24,-100,-100,440],
                                           [25,2,1.1,.24,800,800,6000]))
    project,eye,axes=projection(best.x)
    return project,eye,axes,best.x, np.sqrt(np.mean(np.sum(error(best.x).reshape(-1,2)**2,axis=1)))


def bounds(p):
    return np.concatenate([p.min(axis=0),p.max(axis=0)])


def load(tag):
    state=next(s["state"] for s in json.loads((SURVEY.parent/"web"/(tag+".json")).read_text()) if s["t"]==620)
    bags=state["sea"]["water"]["floats"]
    rotation=lambda q: Rotation.from_quat(q[1:]+q[:1])
    undo=rotation(state["q"]).inv()*rotation(state["site"])
    meshes=[]
    for i in range(6):
        v=np.fromfile(SURVEY/f"{tag}-{i}.f32",dtype="<f4").reshape(-1,10)
        p=undo.apply(v[:,:3])+state["com"]
        meshes.append(p)
    groups=read(ROOT/"build/assets"/("vehicle.glb" if tag=="gpu" else "vehicle-low.glb"))
    crown=np.array(groups["CM","crown"])
    # Use the visible outer flange. The new bevel has a smaller contact
    # surface at z=39.700, while the flange retains its original diameter.
    rim=crown[(crown[:,2]>39.63)&(np.abs(np.hypot(crown[:,0],crown[:,1])-.497)<.0001)]
    assert len(rim)>=64
    centres=np.array([b["centre"] for b in bags])+state["com"]
    radii=np.array([b["radius"] for b in bags])
    for centre,r,points in zip(centres,radii,meshes):
        lengths=np.linalg.norm(points-centre,axis=1)
        assert lengths.max()<=r+.00001 and lengths.min()>r-.005
    print(tag,"bag X/Y/Z spans",np.round([np.ptp(m,axis=0) for m in meshes[::3]],4))
    gaps=np.array([np.linalg.norm(crown-c,axis=1).min()-r for c,r in zip(centres,radii)])
    print(tag,"nearest crown vertex minus bag radius (m)",np.round(gaps,4))
    assert np.min(gaps)>0, gaps
    return centres,meshes,rim


def compare(name,tag,centres,meshes,rim):
    _,_,targets=SIGHTS[name]
    project,eye,axes,p,rms=fit(name,centres)
    print(name,tag,"fit RMS px",round(rms,1),"camera m",np.round(eye,3),"focal px",round(p[-1],1))
    outlines=[project(x) for x in [*meshes[3:],rim]]
    errors=[]
    for poly,target in zip(outlines,targets):
        errors.extend(y-t for y,t in zip(bounds(poly),target) if t is not None)
    print("held edges median / worst abs px",np.round([np.median(np.abs(errors)),max(np.abs(errors))],1),
          "signed",np.round(errors,1))
    if name=="G85":
        # Only two additional bags can be confidently identified. Do
        # not invent a control point for the missing right-front unit.
        print("other centre offsets px",np.round(project(centres[[0,2]])-OTHER,1))
        outlines.extend(project(x) for x in meshes[:3])
    src=PHOTO/("0.jpg" if name=="G10" else "85.jpg")
    if src.exists():
        img=Image.open(src).convert("RGB")
        if name=="G85":
            assert img.size==(2000,1500)
            img=img.crop((550,430,1790,1500)).resize((930,803))
        else:
            assert img.size==(574,585)
        original=img.copy()
        ink=ImageDraw.Draw(img,"RGBA")
        for j,poly in enumerate(outlines):
            col=[(0,243,255,222),(255,255,129,232),(99,246,69,242)][int(j>=3)+int(j>3)]
            edge=[tuple(pt) for pt in poly[ConvexHull(poly).vertices]]
            ink.line(edge+[edge[0]],fill=col,width=2)
        img.save(SURVEY/(name+"-"+tag+".jpg"),quality=93)
        runtime=SURVEY.parent/"web"/(tag+"-"+name+".png")
        if runtime.exists():
            scene=Image.open(runtime).convert("RGB")
            assert scene.size==img.size
            panel=Image.new("RGB",(img.width*3,img.height))
            for i,x in enumerate([original,img,scene]):
                panel.paste(x,(i*img.width,0))
            panel.save(SURVEY/(name+"-"+tag+"-comparison.jpg"),quality=94)
    return rms,errors


if __name__=="__main__":
    if len(sys.argv)>1:SURVEY=Path(sys.argv[1])/"survey"
    for lod in ["gpu","gl"]:
        article=load(lod)
        for frame in SIGHTS:
            compare(frame,lod,*article)
