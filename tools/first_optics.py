"""Ground pinhole versus a separate, single-coefficient lens hypothesis.

F09 P10 and F11/6. Keep the B7 camera and its errors visible. Neither
camera is an airframe calibration. Coordinates refer to the original
first_frame crops. A negative row is above the crop on the full sensor.
"""
from math import sqrt
import numpy as np
from scipy.optimize import least_squares
from first_frame import C56,C60,TRACK,camera,distances,fit,project
from first_path import LATTICES,MASTS

MARKS={
    C56.name:np.array([(1048,264),(1133,314),(1384,289),(1059,45),(1148,25),(1405,35)]),
    C60.name:np.array([(1198,192),(1372,221),(1544,212),(1203,-25),(1381,-73),(1552,-37)])
}
SOLVE=[0,2,4]
HELD=[1,3,5]


def triangle():
    planar=np.array(MASTS)
    xy=planar[:,0]+1j*planar[:,1]
    phase=np.exp(2j*np.pi*np.arange(3)/3)
    yaw=np.angle(np.sum((xy-xy.mean())/phase))
    nominal=xy.mean()+180/np.sqrt(3)*np.exp(1j*yaw)*phase
    return np.array([nominal.real,nominal.imag]).T


def mapped(points,p,frame):
    v=project(points,p[:7],frame)-frame.centre
    scale=1+p[7]*np.sum(v*v,axis=-1,keepdims=True)/p[6]**2
    return frame.centre+v*scale


def error(frame,points,params):
    actual=mapped(points,params,frame)
    return np.linalg.norm(actual-MARKS[frame.name],axis=1)


def estimate(frame):
    points=np.array([(*b,h) for h in (0.,130.) for b in LATTICES])
    def residual(params):
        path=mapped(TRACK,params,frame)
        delta=mapped(points,params,frame)-MARKS[frame.name]
        # Use the distant sea level with the B7 optical horizon dip.
        eye,axes,_=camera(params[:7])
        phi=np.radians([-22,22])[:,None]
        rays=axes[2]*np.cos(phi)+axes[0]*np.sin(phi)
        rays[:,2]=-sqrt(2*eye[2]/6378136.6)*np.hypot(rays[:,0],rays[:,1])
        line=mapped(eye+rays*1e5,params,frame)
        horizon=frame.horizon[0]+(line[:,0]-frame.centre[0])*frame.horizon[1]
        return np.r_[distances(path,frame.ground)/3.,
                     (path[[0,-1]]-frame.doors).ravel()/5.,(line[:,1]-horizon)/7.,
                     delta[SOLVE].ravel()/3.,params[7]/.05]
    p0=fit(frame)
    result=least_squares(residual,np.r_[p0,0.],x_scale='jac',max_nfev=500)
    if not result.success:
        raise ValueError('Lens fit did not converge')
    return result.x


def check(frame):
    params=estimate(frame)
    path=mapped(TRACK,params,frame)
    withheld=distances(path,frame.withheld)
    ends=np.linalg.norm(path[[0,-1]]-frame.doors,axis=-1)
    print(frame.name,'coefficient',round(params[7],4),'band median and peak',
          np.round([np.median(withheld),max(withheld)],2),'ends',np.round(ends,2))
    assert np.median(withheld)<3 and max(withheld)<8 and max(ends)<8
    points=np.array([(*b,h) for h in (0.,130.) for b in LATTICES])
    for name,p in [('B7',np.r_[fit(frame),0.]),('candidate',params)]:
        print(name,'held centres px',error(frame,points,p)[HELD].round(2))
    return params


if __name__=='__main__':
    assert np.max(abs(triangle()-LATTICES))<.00051
    for view in (C56,C60):
        check(view)
