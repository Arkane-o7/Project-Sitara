"""Fit an independent G214 camera and survey the CM under G214 and G68.

G214 coordinates are on the 510 x 735 crop at 500,43 from 1513 x 846.
G68 uses the existing 1100 x 1060 fit. No reference media is distributed.
The mounted cover comes from the flight renderer, separate from the GLB.
"""
from pathlib import Path
from statistics import median
import argparse
import json
import math

import numpy as np
from scipy.optimize import least_squares

import module_survey as clean
from profile import vertices

# Old SM estimates from G68. Use the near substrate's physical corners,
# not the outer edges of the hold-downs or its interior cell pattern.
FACE=np.array([[-1.938,.82,36.12],[-1.938,-.82,36.12],[-1.938,.82,34.52],[-1.938,-.82,34.52]])
OBS=np.array([[98,403],[295,400],[94,588],[294,593]])
RIM=np.array([[49,339],[422,340]])
PINS=np.array([[139,454],[249,454],[139,529],[246,532]])

# Pixel transects across the unobstructed shell. Each pair records one
# ordinate given the other. Never use these or the pins in the fit.
CHECKS={
    'G214':(373,[(125,92),(146,76),(174,66),(198,61),(238,59),(269,61),(309,69),(337,81),(352,92)],
            [(108,132),(96,172)],[(369,132),(380,180),(394,233),(412,306)]),
    'G68':(611,[(375,103),(463,53),(520,42),(563,40),(610,43),(660,52),(750,108)],
           [(354,144),(308,309),(285,390)],[(766,141),(811,307),(830,396)])
}


def shaker_camera(p):
    distance,x,y,tilt,yaw,f,roll=p
    # Reuse the G68 axes. Offset the principal point to the optical centre
    # of the full G214 frame, then apply one roll to the entire assembly.
    eye,axes,_=clean.camera([distance,550+x-256.5,700+y-380,tilt,yaw,f])
    c,s=math.cos(math.radians(roll)),math.sin(math.radians(roll))
    axes=np.array([[c,0,s],[0,1,0],[-s,0,c]])@axes
    return dict(eye=eye.tolist(),axes=axes.tolist(),focalPixels=f,crop=[500,43,510,735],size=[1513,846])


def project(xyz,camera):
    q=np.einsum('...j,ij->...i',np.asarray(xyz)-camera['eye'],camera['axes'])
    if not np.all(np.isfinite(q)) or np.any(q[...,1]<=0):
        raise ValueError('Invalid projection')
    centre=np.asarray(camera['size'])*.5-camera['crop'][:2]
    return q[...,::2]*[1,-1]*camera['focalPixels']/q[...,1:2]+centre


def fit():
    a=np.linspace(0,2*np.pi,721)
    rim=np.stack([1.75*np.cos(a),1.75*np.sin(a),a*0+37.009],axis=-1)
    def residual(p):
        cam=shaker_camera(p)
        uv=project(rim,cam)
        ends=uv[[uv[:,0].argmin(),uv[:,0].argmax()]]
        return np.ravel(np.vstack([(ends-RIM)*[1,.6],project(FACE,cam)-OBS]))
    res=least_squares(residual,[18,235,494,3,80,1850,0],
        bounds=([5,195,422,-10,61,450,-8],[100,275,555,35,101,11900,8]))
    if not res.success or any(res.active_mask):raise ValueError(res.message)
    cam=shaker_camera(res.x)
    print('G214 D, axis u,v, tilt, yaw, focal px, roll',res.x.round(4))
    print('G214 board fit errors',np.linalg.norm(project(FACE,cam)-OBS,axis=1).round(2))
    eye,axes,f=clean.camera(clean.solve())
    return {'G214':cam,'G68':dict(eye=eye.tolist(),axes=axes.tolist(),focalPixels=f,
                                  crop=[0,125,1100,1060],size=[1100,1650])}


def section(triangles,axis,at,high=False):
    # Use the triangle edges, not a convex hull that fills notches or a
    # search for a convenient fitting close to the expected screen point.
    a=triangles.reshape(-1,2)
    b=np.roll(triangles,-1,axis=1).reshape(-1,2)
    cross=(a[:,axis]>at)!=(b[:,axis]>at)
    a,b=a[cross],b[cross]
    if len(a)==0:raise ValueError(('No intersection at',at))
    t=(at-a[:,axis])/(b[:,axis]-a[:,axis])
    other=a[:,1-axis]+t*(b[:,1-axis]-a[:,1-axis])
    return max(other) if high else min(other)


def survey(name,mesh,camera,output):
    span,top,left,right=CHECKS[name]
    w,h=camera['crop'][2:]
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}">']
    projected=project(mesh,camera)
    # Draw the whole projected pressure shell and lid contour. Separate
    # exterior fittings (windows, doors, straps) stay visible in renders.
    low,high=projected.reshape(-1,2)[:,0].min(),projected.reshape(-1,2)[:,0].max()
    columns=np.arange(math.ceil(low),math.floor(high)+1,2)
    outline=[(u,section(projected,0,u,lower)) for lower in (False,True)
             for u in (columns[::-1] if lower else columns)]
    path=' '.join(f'{u:.2f},{v:.2f}' for u,v in outline)
    svg.append(f'<polygon points="{path}" stroke="#47f5ee" stroke-width="1.1" fill="none"/>')
    errors=[]
    for marks,axis,high in [(top,0,False),(left,1,False),(right,1,True)]:
        for ref in marks:
            point=list(ref)
            point[1-axis]=section(projected,axis,ref[axis],high)
            error=point[1-axis]-ref[1-axis]
            errors.append(error)
            x,y=ref
            a,b=point
            svg.extend([f'<circle cx="{x}" cy="{y}" r="2.5" fill="#ffb036"/>',
                        f'<path d="M{x},{y} L{a},{b}" stroke="#fc567c" stroke-width="2"/>',
                        f'<circle cx="{a}" cy="{b}" r="2" fill="#47f5ee"/>'])
    output.write_text('\n'.join(svg+['</svg>']))
    absolute=np.abs(errors)
    med,worst=median(absolute),max(absolute)
    print(name,'signed errors',np.round(errors,1))
    print(name,'median / max',round(med,2),round(worst,2),'px',round(med*100/span,2),round(worst*100/span,2),'%')
    return dict(errors=errors,span=span,median=med,worst=worst)


def measure(source,cap,cameras,dest):
    print(source.name)
    shell,board=[],[]
    for part,layer,tri in vertices(source,triangles=True):
        if part=='CM' and layer in ('crown','shell','shield'):
            shell.append(tri)
        if part=='SM' and layer=='wingL5':
            board.extend(tri)
    board=np.unique(board,axis=0)
    if any(np.linalg.norm(board-corner,axis=1).min()>.0001 for corner in FACE):
        raise ValueError('G214 fit requires the G68 substrate')
    seals=board[abs(board[:,0]+1.949)<.00003]
    pins=[]
    for v in (1,-1):
        for u in (1,-1):
            ring=seals[(seals[:,1]*u>0)&((seals[:,2]-35.32)*v>0)]
            if len(ring)!=12:raise ValueError('Expected four seal rings')
            pins.append((ring.min(0)+ring.max(0))*.5)
    err=np.linalg.norm(project(pins,cameras['G214'])-PINS,axis=1)
    print('G214 held panel pins',err.round(2))
    cover=json.loads(cap.read_text())
    lid=np.array(cover['points'])[cover['indices']].reshape(-1,3,3)
    full=np.concatenate([shell,lid])
    return {k:survey(k,full,camera,dest/(source.stem+'-'+k+'.svg')) for k,camera in cameras.items()}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ('models','covers','out'):
        parser.add_argument(name,type=Path)
    parser.add_argument('--require-fit',action='store_true',help='apply model review limits to the sampled contours')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=False)
    cameras=fit()
    for name,cam in cameras.items():
        (args.out/(name+'.json')).write_text(json.dumps(cam,indent=2)+'\n')
    scores={name:measure(args.models/(name+'.glb'),args.covers/(name+'.json'),cameras,args.out)
            for name in ('vehicle','vehicle-low')}
    (args.out/'scores.json').write_text(json.dumps(scores,indent=2)+'\n')
    if args.require_fit:
        for model,views in scores.items():
            for source,stats in views.items():
                span=stats['span']
                if stats['median']>.01*span or stats['worst']>.02*span:
                    raise SystemExit(f'{model} exceeds the {source} contour target')


if __name__=='__main__':main()
