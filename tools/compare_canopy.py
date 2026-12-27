"""Compare 3D runtime cloth with G103 under one weak-perspective lens per frame.

Run node web/test/canopy.mjs after the browser test. Provide the three
reference stills locally only if needed for the review overlay. The recorded
measurements and numeric test run independently of the images.
"""
from itertools import permutations
from pathlib import Path
import json

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]/"artifacts/descent"
OUT = ROOT/"survey"
# Foreground vents (left, upper, lower right) plus the projected capsule
# centre for fitting. The separate x-min, y-min, x-max, y-max tangencies
# are held out. Unresolved overlaps are omitted. Pixel estimates, +/- 3.
SIGHTS = {
    "57": ([(314,69),(411,36),(409,159),(369,225)],
           [(277,45,None,136),(None,18,447,106),(352,116,456,221)]),
    "61": ([(215,110),(394,50),(406,245),(323,252)],
           [(184,84,272,176),(333,36,437,114),(344,188,448,297)]),
    "634": ([(237,282),(414,176),(456,375),(353,390)],
            [(206,247,302,347),(357,164,456,238),(394,326,493,428)])
}


def load(tag):
    state = next(x["state"] for x in json.loads((ROOT/"web"/(tag+".json")).read_text())
                 if x["target"]==242000)
    w,x,y,z = state["site"]
    local = Rotation.from_quat([x,y,z,w]).inv().apply
    group = []
    for i in range(7,10):
        node = state["rig"]["canopies"][i]
        pos = local(np.subtract(node["r"],state["r"]))
        axis = local(np.subtract(node["r"],node["anchor"]))
        axis /= np.linalg.norm(axis)
        vertices = np.fromfile(OUT/f"{tag}-{i}.f32",dtype="<f4").reshape(-1,10).astype(float)
        triangles = np.fromfile(OUT/f"{tag}-{i}.u32",dtype="<u4").reshape(-1,3)
        xyz = vertices[:,:3]
        assert np.isfinite(vertices).all()
        dz = np.einsum('ij,j->i',xyz-pos,axis)
        edge = xyz[dz<dz.min()+.01]
        vent = xyz[dz>dz.max()-.01]
        width = 2*np.linalg.norm(edge-edge.mean(axis=0),axis=1).mean()
        assert abs(width-17.25)<.01 and len(edge)>=80,(width,len(edge))
        group.append((vertices,triangles,vent.mean(axis=0)))
        print(f"{tag} canopy {i}   chord {width:.4f} m   depth {np.ptp(dz):.3f} m   "
              f"pressure centre to skirt {-dz.min():.3f} m")
    return group, local(state["r"])/np.linalg.norm(state["r"])


def project(camera,p):
    return Rotation.from_rotvec(camera[:3]).apply(p)[:,:2]*camera[3]+camera[4:]


def fit(vents,up,observed):
    # Estimate an orthogonal camera from the unscaled 3D points, retaining
    # only views looking down on the capsule. No scaling of individual mains.
    best = None
    for order in permutations(range(3)):
        marker = np.vstack([vents[list(order)],np.zeros(3)])
        target = np.asarray(observed,dtype=float)
        m = np.linalg.lstsq(marker[:3],target[:3]-target[3],rcond=None)[0].T
        u,s,v = np.linalg.svd(m,full_matrices=False)
        a,b = u@v
        r = Rotation.from_matrix([a,b,np.cross(a,b)]).as_rotvec()
        initial = np.r_[r,s.mean(),target[3]]
        result = least_squares(lambda c:(project(c,marker)-target).ravel(),initial)
        error = np.linalg.norm(project(result.x,marker)-target,axis=1)
        if Rotation.from_rotvec(result.x[:3]).apply(up)[2]>=0 or result.x[3]<=0:
            continue
        if best is None or result.cost<best[0]:
            best = result.cost, result.x, order, error
    return best[1:]


def check(group,camera,order,extrema):
    residual = []
    contours = []
    for i,reference in zip(order,extrema):
        screen = project(camera,group[i][0][:,:3])
        box = np.r_[screen.min(axis=0),screen.max(axis=0)]
        contours.append(screen[ConvexHull(screen).vertices])
        residual.extend(m-r for m,r in zip(box,reference) if r is not None)
    return np.asarray(residual), contours


def view(group,camera,tag,stamp,contours):
    # Render triangles with a neutral studio light. This diagnostic omits
    # rigging and CM geometry. The game captures include their actual poses.
    image=Image.new("RGB",(848,478),"#3d4855")
    draw=ImageDraw.Draw(image)
    light=np.array([-.55,-.42,-.72])
    rot=Rotation.from_rotvec(camera[:3])
    for vertices,triangles,_ in sorted(group,key=lambda a:rot.apply(a[2])[2],reverse=True):
        points=project(camera,vertices[:,:3])
        depth=rot.apply(vertices[:,:3])[:,2]
        illumination=.45+.57*np.abs(np.einsum("ij,j->i",rot.apply(vertices[:,3:6]),light))
        paint=vertices[:,6:9]*illumination[:,None]
        colour=(np.clip(paint[triangles].mean(axis=1),0,1)**(1/2.2)*255).astype(int)
        for j in np.argsort(depth[triangles].mean(axis=1))[::-1]:
            draw.polygon(list(map(tuple,points[triangles[j]])),fill=tuple(colour[j]))
    image.save(OUT/f"{tag}-{stamp}.png")
    photo=ROOT.parent/f"reference/film/air2-{stamp}.jpg"
    if not photo.exists():
        return
    with Image.open(photo) as still:
        assert still.size==image.size
        board=Image.new("RGB",(848*3,478))
        board.paste(still)
        board.paste(image,(848,0))
        board.paste(still,(1696,0))
    draw=ImageDraw.Draw(board,"RGBA")
    for edge in contours:
        draw.polygon(list(map(tuple,edge+[1696,0])),fill=(10,97,235,55),outline=(25,251,245,210))
    board.save(OUT/f"local-only-{tag}-{stamp}.png")


if __name__=="__main__":
    high,radial=load("gpu")
    low,_=load("gl")
    for time,(sights,extrema) in SIGHTS.items():
        camera,order,error=fit(np.array([item[2] for item in high]),radial,sights)
        print(time,order,"lens",camera.round(4),"fit errors",error.round(1))
        for tag,data in (("gpu",high),("gl",low)):
            residual,outline=check(data,camera,order,extrema)
            print(tag,len(residual),"held-out tangents, median / max px",
                  round(float(np.median(abs(residual))),2),round(float(abs(residual).max()),2))
            print(np.round(residual,1))
            view(data,camera,tag,time,outline)
