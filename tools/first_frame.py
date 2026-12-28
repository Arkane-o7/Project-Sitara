"""Fit a shared scene to C56 P10 and C60 image 6, one camera per view.

Datum and uncertainty in research/first-pad.md. Independent of the renderers.
"""
import argparse
import json
from pathlib import Path
from typing import NamedTuple

import numpy as np
from math import cos, sin, radians, sqrt
from scipy.optimize import least_squares

import first_path as route

# Crop 1470 x 509 from 1824 x 1026 at +253+226. Square pixels and a
# principal point at the centre of the full sensor are estimates.
class Frame(NamedTuple):
    name: str
    size: tuple
    crop: tuple
    ground: np.ndarray
    withheld: np.ndarray
    doors: np.ndarray
    horizon: tuple

    @property
    def centre(self):
        return np.array(self.size)*.5-self.crop


C56=Frame('C56-P10',(1824,1026),(253,226),
    np.array([[134,241],[95,298],[71,344],[135,384],
                 [302,414],[593,433],[828,423],[1070,392],
                 [1179,360],[1204,339],[1196,319]]),
    np.array([[119,263],[81,320],[93,368],[218,401],[409,424],
                   [718,430],[926,414],[1136,378],[1196,350],[1186,302]]),
    np.array([[149,209],[1185,293]]),(116.,0.))

# Separate December 2024 C60 campaign, image6, width 1600, crop +0+241.
C60=Frame('C60-6',(1600,872),(0,241),
    np.array([[129,177],[127,232],[128,274],[174,298],[384,329],
              [603,343],[878,349],[1150,342],[1384,318],
              [1498,285],[1496,260],[1428,234]]),
    np.array([[128,202],[126,251],[144,288],[211,310],[311,324],
              [489,337],[678,347],[1017,347],[1247,335],
              [1445,307],[1505,271],[1468,246]]),
    np.array([[125,163],[1366,216]]),(111.,.012))

# PIF front and MST opening. The building centrelines and distances
# to the visible face are approximate. Roof heights are held back.
LIMITS=route.HALL+17.5,route.PAD-17.
TRACK=np.array([(*route.at(s)[:2],0) for s in np.linspace(*LIMITS,161)])


def camera(params):
    x,y,z,yaw,tilt,roll,f=params
    a,b,c=map(radians,(yaw,tilt,roll))
    forward=np.array([cos(a)*cos(b),sin(a)*cos(b),sin(b)])
    right=np.array([sin(a),-cos(a),0.])
    up=np.cross(right,forward)
    axes=np.array([right*cos(c)+up*sin(c),right*sin(c)-up*cos(c),forward])
    return np.array([x,y,z]),axes,f


def project(points,params,frame):
    eye,axes,f=camera(params)
    xyz=(points-eye)@axes.T
    assert np.all(xyz[...,2]>0)
    return frame.centre+f*xyz[...,:2]/xyz[...,2:]


def distances(path,samples):
    starts=path[:-1]
    vec=np.diff(path,axis=0)
    delta=samples[:,None,:]-starts
    length=(vec*vec).sum(axis=-1)
    t=(delta*vec).sum(axis=-1)/length
    errors=np.linalg.norm(delta-np.clip(t,0,1)[...,None]*vec,axis=-1)
    return errors.min(axis=-1)


def on_ground(pixels,params,frame):
    """Intersect sightlines with an estimated level first apron."""
    eye,axes,f=camera(params)
    uv=(np.array(pixels)-frame.centre)/f
    directions=np.c_[uv,np.ones(len(uv))]@axes
    if np.any(directions[:,2]>=0):
        raise ValueError('No ground intersection')
    return eye-directions*(eye[2]/directions[:,2,None])


def fit(frame):
    def residual(params):
        path=project(TRACK,params,frame)
        # A distant horizon has an optical dip at flight height.
        eye,axes,f=camera(params)
        angles=np.array([-22,22])*np.pi/180
        rays=axes[2]*np.cos(angles[:,None])+axes[0]*np.sin(angles[:,None])
        rays[:,2]=-sqrt(2*eye[2]/6378136.6)*np.hypot(rays[:,0],rays[:,1])
        line=project(eye+rays*1e5,params,frame)
        horizon=frame.horizon[0]+(line[:,0]-frame.centre[0])*frame.horizon[1]
        return np.r_[distances(path,frame.ground)/3.,
                     (path[[0,-1]]-frame.doors).ravel()/5.,(line[:,1]-horizon)/7.]
    result=least_squares(residual,[570,-475,96,155,-7,0,1280],
                         bounds=([250,-1700,20,112,-25,-5,450],
                                 [1500,-225,500,180,0,5,3000]),
                         x_scale='jac',max_nfev=500)
    if not result.success or result.active_mask.any():
        raise ValueError('View failed or reached a fit boundary')
    return result.x


def report(frame):
    print(frame.name)
    p=fit(frame)
    print('View',p.round(3))
    path=project(TRACK,p,frame)
    print('Face centres',path[[0,-1]].round(2).tolist())
    print('Fit',distances(path,frame.ground).round(2))
    print('Check',distances(path,frame.withheld).round(2))
    if frame is C56:
        feet=on_ground([(1048,264),(1133,314),(1384,289)],p,frame)
        print('Mast feet',feet.round(1))
        for point,tip in zip(feet,[(1059,45),(1148,25),(1405,34)]):
            def residual(h):
                return project(point+[0,0,h[0]],p,frame)-tip
            h=least_squares(residual,[120.])
            print('Apparent mast height',round(float(h.x[0]),2),'m, delta px',h.fun.round(2))
    else:
        actual=project([[x,y,0.] for x,y in route.MASTS],p,frame)
        # Front base partly hidden by road and MST. The tips are cropped.
        print('Held C60 mast bases, delta px',(actual-[(1198,192),(1372,221),(1544,212)]).round(2))
    for station,h in ((LIMITS[0],60.),(LIMITS[0],64.),(LIMITS[0],66.5),
                      (LIMITS[0],74.),(LIMITS[1],76.)):
        print(round(station,2),h,project([*route.at(station)[:2],h],p,frame).round(2))


FRONT=Frame('C56-P9',(2400,1350),(831,140),np.empty(0),np.empty(0),np.empty(0),(0.,0.))


def fit_pif():
    # Use six well-separated door edges plus the lintel. All fit objects
    # are in the same PIF frame. Keep outer stair and crown independent.
    points=np.array([(18.38,-7.5,0.),(18.38,7.5,0.),(18.38,-10.5,15.5),
                     (18.38,10.5,15.5),(18.38,-3.5,41.2),(18.38,3.5,41.2),
                     (19.165,-12.12,55.6),(19.165,18.12,55.6)])
    pixels=np.array([(247,749),(374,748),(204,609),(401,609),
                     (269,365),(335,365),(186,227),(474,228)])
    def residual(q):
        return (project(points,q,FRONT)-pixels).ravel()
    result=least_squares(residual,[174.,7.,27.,180.,-1.,0.,1470.],
                         bounds=([70.,-40.,0.,150.,-20.,-8.,650.],
                                 [420.,55.,95.,210.,25.,8.,3800.]),x_scale='jac')
    print('P9 opening and lintel',np.linalg.norm(result.fun.reshape(-1,2),axis=1).round(2))
    if not result.success or result.active_mask.any():
        raise ValueError('Front calibration reached a search boundary')
    return result.x


def save(output):
    records={}
    for view in (C56,C60,FRONT):
        p=fit_pif() if view is FRONT else fit(view)
        print(view.name,'camera',p.round(3))
        eye,axes,f=camera(p)
        records[view.name]=dict(eye=eye.tolist(),axes=axes.tolist(),focal=float(f),size=view.size)
    from enclosure_fit import mobile_views
    records.update(mobile_views())
    from first_support import support_views
    records.update(support_views())
    from first_lights import night_views
    records.update(night_views())
    output.write_text(json.dumps(records,indent=2)+'\n')


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--output',type=Path)
    options=cli.parse_args()
    for item in (C56,C60):
        report(item)
    if options.output:
        save(options.output)
