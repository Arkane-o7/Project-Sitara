"""Compare solver-driven meshes at common phases, with a free camera per frame.

The original browser specimen is kept as a separate control. It must retain
its own centre positions and camera. Neither solver receives image data.
"""
from pathlib import Path
import argparse
import numpy as np

import compare_canopy as survey
from cluster_projection import Sample, unit


def fit(cloud,other,vents,up,stamp):
    observed,edges=survey.SIGHTS[stamp]
    camera,order,error=survey.fit(vents,up,observed)
    scores=[]
    for shell in (cloud,other):
        residual,_=survey.check([(s,) for s in shell],camera,order,edges)
        assert len(residual)==(10 if stamp=="57" else 12)
        scores.append((float(np.median(abs(residual))),float(abs(residual).max())))
    assert np.isfinite(scores).all()
    return float(np.sqrt(np.mean(error**2))),scores


def original(path):
    survey.ROOT=path
    survey.OUT=path/"survey"
    high,low=Sample("gpu"),Sample("gl")
    _,scores=fit(high.reals,low.reals,high.vents,high.up,"634")
    assert np.max(np.abs(np.array(scores)-[42.60,55.32]))<.01
    print(f'Archived 242000 control {scores[0][0]:.2f}/{scores[0][1]:.2f} px')


def meshes(path,key,level,axes,centres):
    vertices,vents=[],[]
    for i in range(3):
        p=np.fromfile(path/f"{key}-{level}-{7+i}.f32",dtype="<f4").reshape(-1,3).astype(float)
        dz=np.einsum('ij,j->i',p-centres[i],axes[i])
        skirt=p[dz<dz.min()+.01]
        # Vertex density changes the mean rise over each raised gore. Select
        # the unraised seam vertices of the vent, shared by both levels.
        ring=dz>dz.max()-.01
        crown=p[ring & (dz<dz[ring].min()+.0001)]
        width=2*np.linalg.norm(skirt-skirt.mean(axis=0),axis=1).mean()
        assert abs(width-17.25)<.01 and len(skirt)>=80 and len(crown)==160
        assert np.isfinite(p).all()
        vertices.append(p)
        vents.append(crown.mean(axis=0))
    return np.stack(vertices),np.stack(vents)


def report(path):
    poses={}
    for line in (path/"poses.txt").read_text().splitlines():
        key,tick,*values=line.split()
        frame=np.array(values,dtype=float).reshape(7,3)
        assert key not in poses
        poses[key]=(int(tick),frame[0],frame[1::2],frame[2::2])
    opened=poses["open"][0]
    assert poses["plus4"][0]==opened+80 and poses["plus6"][0]==opened+128
    assert poses["repeat"][0]==242000
    print(path.name)
    for key,stamp in (("open","57"),("plus4","61"),("plus6","634"),("repeat","634")):
        tick,up,contacts,centres=poses[key]
        axes=unit(centres-contacts)
        angles=np.rad2deg(np.arccos(np.clip(axes@unit(axes.sum(axis=0)),-1.,1.)))
        high,vents=meshes(path,key,"gpu",axes,centres)
        low,low_vents=meshes(path,key,"gl",axes,centres)
        assert np.max(np.abs(vents-low_vents))<1.e-5
        rms,((a,b),(c,d))=fit(high,low,vents,up,stamp)
        label="63.4" if stamp=="634" else stamp
        print(f'{tick} {label:>4} s  mean {angles.mean():.2f}°  markers {rms:.2f} px  '
              f'High {a:.2f}/{b:.2f}   Low {c:.2f}/{d:.2f}')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive",type=Path,help="REC.rig 1 descent directory with web and survey")
    parser.add_argument("runs",type=Path,nargs="+")
    args=parser.parse_args()
    if args.archive:
        original(args.archive)
    for case in args.runs:
        report(case)
