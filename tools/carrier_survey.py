"""Fit G34 P10 from a sliding set of focal lengths. No reference pixels shipped."""
from pathlib import Path
from math import pi
import argparse
from subprocess import run
import json
import numpy as np
from scipy.optimize import least_squares
from bay_survey import ROOT, project, read, bounds

# P10, 4912 x 7360, crop 3620x1650+810+5430 sampled at width 1136.
# Five wheel centres on the near running line plus the right anchor position.
WIDTH=1136
SCALE=WIDTH/3620.
FULL=np.array((4912,7360))*SCALE
CROP=np.array((810,5430))*SCALE
POINTS=np.array([[-7.985,-7.375,.5],[-6.015,-7.375,.5],
                 [4.125,-7.375,.5],[6.015,-7.375,.5],[7.985,-7.375,.5],
                 [9,-9.71,.12]])
OBS=np.array([[139,456],[233,456],[736,454],[826,454],[923,454],[996,474]])
# Distinct observations on brackets and beams are not used for fitting.
OBS_TEST=np.array([[65,71],[1000,70],[44,126],[1018,124],
                   [929,313],[953,351],[750,372],[820,372],[875,404]])
NAMES=('rail L','rail R','deck L','deck R','cheek','shoulder','beam L','beam R','equalizer')


def at(points,cam):
    return project(points,cam,FULL)-CROP


def fit(f):
    # Optical centre relative to rail top. Distances are constrained by
    # perspective between the running line and the foot, not a measured lens.
    def solve(params):
        x,a,h,yaw,tilt,roll=params
        return [x,-a,h,yaw,tilt,roll,f]
    def errors(params):
        cam=solve(params)
        return np.r_[(at(POINTS,cam)-OBS).ravel(),
                     (cam[2]-1.72)*2.,(cam[3]-pi/2)*6.,cam[5]*100.]
    best=least_squares(errors,[0,f/49.+7.4,1.72,pi/2,.25,0],
                       bounds=([-60,24,.25,1.25,.01,-.05],[60,385,4.,1.88,.9,.05]),x_scale='jac')
    return solve(best.x)


def inverse(cam,x,y,z0):
    return float(least_squares(lambda a:at([[x,y,float(a[0])]],cam)[0,1]-z0,[7.]).x[0])


def sample(folder,tier,cam):
    g=read(folder/('pad'+tier+'.glb'))
    foot=bounds(g['MOUNT','platform'])[2][0]
    def edge(layer,left,top):
        a=list(g['MOUNT',layer])
        floor=min(p[1] for p in a)
        close=[p for p in a if p[1]<floor+.58]
        height=top(v[2] for v in close)
        row=[p for p in close if abs(p[2]-height)<.005]
        x=left(p[0] for p in row)
        y=min(p[1] for p in row if abs(p[0]-x)<.005)
        return [x,y,height-foot+.12]
    test=[edge(layer,op,max) for layer in ('rails','platform') for op in (min,max)]
    if ('TRUCK2','boxbeam') in g:
        cheek=[p for p in g['MOUNT','cheek'] if p[0]>0 and p[1]<-9.]
        low=min(p[2] for p in cheek)
        for z in (max(p[2] for p in cheek),low):
            xx=min(p[0] for p in cheek if abs(p[2]-z)<.01)
            yy=min(p[1] for p in cheek if abs(p[0]-xx)<.01 and abs(p[2]-z)<.01)
            test.append([xx,yy,z-foot+.12])
        # G34 P7, 1670x742+1880+5465, scaled to width 1181. Independent
        # side station. Anchor centres 135,1089. Lip and underside 165,364.
        photo=(364-165)*18/(1089-135)
        depth=test[2][2]-test[4][2]
        print('P7 side depth proxy',round(photo,3),'m, exported',round(depth,3),'m')
        span=[p for p in g['TRUCK2','boxbeam'] if p[0]<7 and p[1]<-7]
        z=max(p[2] for p in span)
        edgePts=[p for p in span if p[2]>z-.005]
        for op in (min,max):
            test.append([op(p[0] for p in edgePts),min(p[1] for p in edgePts),z-foot])
        # The bearing plate projects beyond the pin. Measure the lower,
        # circular end cap of the pin, clear of the plate and swivel.
        pivot=[p for p in g['TRUCK2','pivot'] if p[2]<foot+2.]
        front=min(p[1] for p in pivot)
        h=bounds([p for p in pivot if p[1]<front+.002])
        test.append([sum(h[0])*.5,front,sum(h[2])*.5-foot])
    seen=at(test,cam)
    err=seen-OBS_TEST[:len(test)]
    for name,pt,res in zip(NAMES,seen,err):
        print(name,pt.round(1),res.round(1))
    r=np.linalg.norm(err,axis=1)
    print(folder.name,tier or 'high','pixels median/peak',np.median(r).round(2),r.max().round(2),
          'over 974 pixel width',round(100*np.median(r)/974,2),round(100*r.max()/974,2),'%')


def overlay(dest,tier):
    src=ROOT/'research/local/transfer/M4-P10.jpg.webp'
    frame=dest/('side-p10'+tier+'.png')
    crop=['magick',src,'-crop','3620x1650+810+5430','+repage','-resize','1136x518!']
    run([*crop,frame,'-append',dest/('side-p10'+tier+'-pair.jpg')],check=True)
    run([*crop,'(',frame,'-alpha','off','-colorspace','gray',
         '-blur','0x0.76','-edge','1','-threshold','31%','-alpha','copy',
         '-colorspace','sRGB','-channel','RGB','-fill','#00ffde','-colorize','100',
         '+channel','-channel','A','-evaluate','multiply','.68','+channel',')',
         '-composite',dest/('side-p10'+tier+'-edges.jpg')],check=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('output',type=Path,nargs='?',default=ROOT/'artifacts/readiness')
    parser.add_argument('--overlay',action='store_true')
    args=parser.parse_args()
    dest=args.output
    dest.mkdir(parents=True,exist_ok=True)
    for length in [1800,2800,4200,6600,9400]:
        cam=fit(length)
        e=np.linalg.norm(at(POINTS,cam)-OBS,axis=1)
        levels=[inverse(cam,9.75,-9.75,y) for y in (71,125,314)]
        print('lens',length,'camera',np.round(cam[:3],2),'residual',round(np.median(e),2),
              round(e.max(),2),'rail / edge / underside m',np.round(levels,2))
    cam=fit(4200)
    for lod in ('','-low'):
        sample(args.folder,lod,cam)
        if args.overlay:overlay(dest,lod)
    (dest/'p10.json').write_text(json.dumps(dict(camera=cam,frame=FULL.tolist(),crop=CROP.tolist()))+'\n')
