"""G68 clean-room projection. Fit an uncalibrated view, then check both exported meshes.

The observations are hand-picked pixel centres in the public photograph resized
to 1100 x 1650 and cropped at (0,125) to 1100 x 1060. No image is embedded.
"""
from pathlib import Path
from statistics import median
import argparse
import json
import math
import sys

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests'))
from profile import read

# Sign of SM x, y and z. The right panel's far edge is occluded.
FACE=[(-1,1,1,[186,657]),(-1,-1,1,[333,612]),(-1,-1,-1,[321,931]),
      (-1,1,-1,[182,946]),(1,-1,1,[916,678]),(1,-1,-1,[922,953])]
# Top and bottom of each stack's innermost edge at the same visible end.
# Uncertain to about 5-12 px, in part due to the hinge straps.
HOLD=[(-1,-1,1,[376,612]),(-1,-1,-1,[384,939]),
      (1,-1,1,[864,673]),(1,-1,-1,[870,950])]
# Four visible fastenings on the near outer leaf. Separate from the
# silhouette observations. Never optimize the camera against these.
PINS=[(1,1,[213,732]),(-1,1,[288,712]),(1,-1,[212,854]),(-1,-1,[287,843])]
PLATES=[[503,641],[636,641],[566,845]]
AXIS=np.array([0.,0.,35.45])
CENTRE=np.array([550.,700.])


def camera(p):
    distance,u,v,tilt,yaw,f=p[:6]
    t,y=np.radians([tilt,yaw])
    ct,st,cy,sy=np.cos(t),np.sin(t),np.cos(y),np.sin(y)
    # Right, forward and up in the common metre frame.
    axes=np.array([[cy,-sy,0],[sy*ct,cy*ct,st],[-sy*st,-cy*st,ct]])
    eye=AXIS-axes.T@np.array([(u-550)*distance/f,distance,(700-v)*distance/f])
    return eye,axes,f


def project(xyz,p):
    eye,axes,f=camera(p)
    pts=np.einsum('...j,ij->...i',np.asarray(xyz)-eye,axes)
    if not np.all(np.isfinite(pts)) or np.any(pts[...,1]<=0):
        raise ValueError('Point outside the camera half-space')
    xy=pts[...,::2]*np.array([f,-f])/pts[...,1:2]
    return xy+CENTRE


def controls(p):
    def ring(radius,height):
        # Capsule landmarks have no independent azimuthal constraint.
        a=np.linspace(0,2*np.pi,1081)-np.radians(p[4])
        return project(np.stack([radius*np.cos(a),radius*np.sin(a),a*0+height],axis=-1),p)
    shield=ring(1.75,37.009)
    shoulder=ring(1.195,39.047)
    result=[('shield left',shield[shield[:,0].argmin()],[254,508],1.),
            ('shield right',shield[shield[:,0].argmax()],[865,508],1.),
            ('forward seam',ring(1.742,37.075)[810],[563,434],.36),
            ('crown',ring(.735,39.456)[810],[553,42],.28),
            ('shoulder left',shoulder[shoulder[:,0].argmin()],[369,139],.25),
            ('shoulder right',shoulder[shoulder[:,0].argmax()],[751,139],.25)]
    radial,width,height,z=p[6:]
    for sign,k,m,ref in FACE:
        point=project([sign*radial,k*width/2,z+m*height/2],p)
        result.append(('panel face',point,ref,1.))
    return result


def solve():
    def residual(p):
        return np.concatenate([(point-ref)*weight for _,point,ref,weight in controls(p)])
    fit=least_squares(residual,[10,555,785,11,30,1800,1.8,1.5,1.5,35.45],
        bounds=([4,490,700,0,0,800,1.4,1.,1.,35.2],[50,601,851,34,55,8700,1.98,1.98,1.98,35.7]))
    if not fit.success or any(fit.active_mask):raise ValueError(fit.message)
    return fit.x


def inspect_details(model,p,svg):
    def mark(point,ref):
        uv=project(point,p)
        x,y=ref
        svg.append(f'<circle cx="{x}" cy="{y}" r="5" stroke="#64aaff" fill="none" stroke-width="3"/>')
        svg.append(f'<line x1="{x}" y1="{y}" x2="{uv[0]}" y2="{uv[1]}" stroke="#64aaff" stroke-width="3"/>')
        return math.dist(uv,ref)
    # Sampled on the seal lip. Use its actual GLB ring centre, recovered
    # from opposite extremes, without selecting the nearest projected point.
    points=model['wingL5']
    seals=points[np.abs(points[:,0]+1.949)<.00003]
    checks=[]
    for u,v,ref in PINS:
        ring=seals[(seals[:,1]*u>0)&((seals[:,2]-35.32)*v>0)]
        if len(np.unique(ring,axis=0))!=12:raise ValueError('Expected four seal rings')
        checks.append(mark((ring.min(0)+ring.max(0))*.5,ref))
    print('held fasteners',[round(e,2) for e in checks])
    # Identify the outer rectangle of each white plate at its physical depth.
    normal=np.array([-.5,-math.sqrt(3)/2,0])
    across=np.array([math.sqrt(3)/2,-.5,0])
    faces=model['interfaces']
    outer=faces[np.abs(np.einsum('ij,j->i',faces,normal)-1.5095)<.00002]
    mask=outer[:,2]>35.6
    u=np.einsum('ij,j->i',outer,across)
    targets=[mask&(u<0),mask&(u>0),~mask]
    plate_errors=[]
    for match,ref in zip(targets,PLATES):
        # Back edges of the narrow white ribs also touch this plane.
        pos=u[match]
        edge=(abs(pos-min(pos))<1e-5)|(abs(pos-max(pos))<1e-5)
        corners=np.unique(outer[match][edge],axis=0)
        if len(corners)!=4:raise ValueError(('Plate corners',corners))
        plate_errors.append(mark(np.mean(corners,axis=0),ref))
    print('plate centres',[round(e,2) for e in plate_errors])
    return checks


def measure(folder,name,p,result):
    groups=read(folder/name)
    model={layer:np.array(values) for (part,layer),values in groups.items() if part=='SM'}
    outer=max(math.hypot(x,y) for values in model.values() for x,y,z in values)
    layers=[key for key in model if key.startswith('wing')]
    print(name,len(layers),'moving layers. Stowed outer radius',round(outer,5),'m')
    if outer>=2.16:raise ValueError('Touches the straight shroud')
    # Hull per layer for the diagnostic overlay. Do not treat this as a
    # silhouette match, especially for disconnected pieces and occlusions.
    svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="1060">']
    for key,points in model.items():
        uv=project(points,p)
        hull=ConvexHull(uv)
        path=' '.join(f'{x:.2f},{y:.2f}' for x,y in uv[hull.vertices])
        colour='#46e4f7' if key in layers else '#e9348b'
        svg.append(f'<polygon points="{path}" fill="none" stroke="{colour}" stroke-width="2"/>')
    for sign,k,m,(x,y) in FACE+HOLD:
        colour='#f38c34' if [x,y] in [row[-1] for row in HOLD] else '#44ef79'
        svg.append(f'<circle cx="{x}" cy="{y}" r="6" stroke="{colour}" fill="none" stroke-width="3"/>')
    pins=inspect_details(model,p,svg) if layers else []
    (result/(name+'.svg')).write_text('\n'.join(svg+['</svg>']))
    if not layers:return False
    for refs,leaf,tag in [(FACE,5,'fit markers'),(HOLD,1,'held edges')]:
        errors=[]
        for sign,k,m,ref in refs:
            key=('wingL' if sign<0 else 'wingR')+str(leaf)
            core=model[key]
            # Select the board's physical corner, not a nearby cable or hinge.
            corner=np.array([sign*(1.6+.072*(leaf-.5)+(.014 if leaf==5 else -.014)),k*.82,35.32+m*.80])
            index=np.linalg.norm(core-corner,axis=1).argmin()
            if math.dist(core[index],corner)>.001:raise ValueError((key,core[index],corner))
            pix=project(core[index],p)
            errors.append(math.dist(pix,ref))
        print(tag,[round(e,2) for e in errors],'median / max',round(median(errors),2),round(max(errors),2))
    held=errors+pins
    print('eight held points, median / max',round(median(held),2),round(max(held),2))
    return True


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('result',type=Path)
    args=parser.parse_args()
    args.result.mkdir(parents=True,exist_ok=True)
    p=solve()
    print('Camera D, u, v, tilt, yaw, f then outer x, width, height and z',p.round(5))
    for tag,point,ref,_ in controls(p):
        print(tag,point.round(2),'reference',ref,'error',round(math.dist(point,ref),2))
    eye,axes,f=camera(p)
    data=dict(eye=eye.tolist(),axes=axes.tolist(),focalPixels=f,crop=[0,125,1100,1060],size=[1100,1650])
    (args.result/'camera.json').write_text(json.dumps(data,indent=2)+'\n')
    check=[measure(args.folder,name,p,args.result) for name in ('vehicle.glb','vehicle-low.glb')]
    if not all(check):raise SystemExit('Missing folded arrays. No landmark score for the absent parts.')


if __name__=='__main__':main()
