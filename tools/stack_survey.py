"""G05 independent high-bay perspective. Use the actual exported vertices.
The photo is an observation only. No image or derived texture is distributed.
"""
from math import atan, degrees, sin, cos
from pathlib import Path
import argparse
import json
import numpy as np
from scipy.optimize import least_squares
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from profile import read

SIZE=(3840,2160)
# G05, source image in the 2026 programme review. Only use the upper
# silhouette of each nose. A circular cap is occluded at the lower left.
# The photograph shows a core in transit. Its elevation is an unknown.
FIT=np.array([1851,424,2083,258, 1720,1950, 1699,1957,1774,
              1846,2123,339,460],float)
ERROR=np.array([10,7,14,9, 6,6, 10,9,6, 6,6,5,5],float)
# Service pod extremities, near shoulder front edge, far shoulder outside,
# lower cylinder width and a core bell lip are excluded from the fit.
CHECK=np.array([1763,1487,1766,1771, 721,2186, 1734,1918,1543],float)
NAMES=['pod top x','pod top y','pod foot x','pod foot y','near shoulder y',
       'far shoulder x','shell left','shell right','core nozzle y']


def project(points,cam,size):
    # Evaluate the 3 scalar projection equations directly. No BLAS path.
    x,y,z,yaw,tilt,roll,lens=cam[:7]
    a,b,c=(points-(x,y,z)).T
    horizontal=-cos(yaw)*a+sin(yaw)*b
    lateral=sin(yaw)*a+cos(yaw)*b
    depth=cos(tilt)*horizontal+sin(tilt)*c
    vertical=cos(tilt)*c-sin(tilt)*horizontal
    if np.any(depth<=0):raise ValueError('Witness behind the camera')
    u=cos(roll)*lateral+sin(roll)*vertical
    v=sin(roll)*lateral-cos(roll)*vertical
    return np.column_stack((size[0]/2+lens*u/depth,size[1]/2+lens*v/depth))


def tackle(cam):
    # Lower apparent attachments on the yellow cover and upper pendants.
    # Intersect the sightlines with a horizontal cover, then solve height
    # assuming the two suspension lines hang vertically.
    x,y,z,yaw,tilt,roll,lens,rise=cam
    def ray(u,v):
        du,dv=(u-SIZE[0]/2)/lens,(v-SIZE[1]/2)/lens
        right,up=du*cos(roll)+dv*sin(roll),du*sin(roll)-dv*cos(roll)
        along=cos(tilt)-sin(tilt)*up
        return np.array((-cos(yaw)*along+sin(yaw)*right,
                         sin(yaw)*along+cos(yaw)*right,sin(tilt)+cos(tilt)*up))
    base=[]
    heights=[]
    miss=[]
    for pin,tip in [((1883,355),(1888,148)),((2092,428),(2100,223))]:
        lower=ray(*pin)
        point=np.array((x,y,z))+lower*((23.51+rise-z)/lower[2])
        base.append(point)
        upper=ray(*tip)
        planar=point[:2]-cam[:2]
        t=(upper[0]*planar[0]+upper[1]*planar[1])/sum(upper[:2]**2)
        heights.append(z+t*upper[2]-point[2])
        miss.append(float(np.hypot(*(planar-t*upper[:2]))))
    span=float(np.hypot(*(base[0]-base[1])[:2]))
    return dict(separation=span,pins=[b[:2].tolist() for b in base],
                apparentHeights=list(map(float,heights)),offVertical=miss)


def sample(groups):
    def layer(name,surface):
        return np.array(groups[name,surface])
    def ring(name,surface,z):
        p=layer(name,surface)
        return p[np.abs(p[:,2]-z)<.001]
    crowns=[layer(b,'crown') for b in ('HS.1','HS.2')]
    shoulders=[ring(b,'shell',22.55) for b in ('HS.1','HS.2')]
    pod=layer('HS.1','housing')
    all_core=np.array([v for (k,layer),a in groups.items() if k=='LC' for v in a])
    core_lips=all_core[all_core[:,2]<all_core[:,2].min()+.015]
    return (crowns,shoulders,ring('HS.1','skirt',.62),ring('LC','shell',23.51),
            pod[pod[:,2]>7.10],pod[pod[:,2]<.711],ring('HS.1','shell',2.55),core_lips)


def measure(cam,points,validate=False):
    crowns,shoulders,flange,rim,pod,foot,lower,bells=points
    def screen(p):return project(p,cam,SIZE)
    def edges(p):return [p[:,0].min(),p[:,0].max()]
    shift=(0.,0.,cam[7])
    if validate:
        return np.array([*screen(pod).mean(axis=0),*screen(foot).mean(axis=0),
            screen(shoulders[0])[:,1].max(),screen(shoulders[1])[:,0].max(),
            *edges(screen(lower)),screen(bells+shift)[:,1].max()])
    tips=[]
    for group in crowns:
        t=screen(group)
        # Smooth maximum over the visible tangent. A discrete vertex index
        # can change during the solve.
        top=t[:,1].min()
        tips.extend([np.average(t[:,0],weights=np.exp((top-t[:,1])/1.8)),top])
    b=screen(flange)
    c=screen(rim+shift)
    return np.array([*tips,*edges(screen(shoulders[0])),*edges(b),b[:,1].max(),
                     *edges(c),c[:,1].min(),c[:,1].max()])


def solve(root,suffix):
    points=sample(read(root/('vehicle'+suffix+'.glb')))
    def residuals(vec):return (measure(vec,points)-FIT)/ERROR
    seed=[-26.,-15.,39.,2.63,-.68,0.,2180.,1.]
    sol=least_squares(residuals,seed,bounds=(
        [-54,-40,28.,2.05,-1.32,-.15,950.,0.],
        [-9,-4,70.,3.09,-.33,.15,6000.,10.]),max_nfev=140,x_scale='jac')
    if not sol.success:raise ValueError(sol.message)
    cam=sol.x
    delta=measure(cam,points,True)-CHECK
    fit=measure(cam,points)-FIT
    distances=np.r_[np.hypot(delta[::2][:2],delta[1::2][:2]),np.abs(delta[4:])]
    if not np.isfinite(np.r_[cam,fit,delta]).all():raise ValueError('Non-finite calibration')
    print(suffix or 'high','eye, yaw, tilt, roll, lens, rise',cam.round(4))
    print('seven withheld distances median %.3f px, max %.3f px'%(np.median(distances),max(distances)))
    print('fit RMS %.3f px, check RMS %.3f px'%(np.mean(fit**2)**.5,np.mean(delta**2)**.5))
    print('withheld errors',dict(zip(NAMES,map(float,delta.round(1)))))
    print('cover and suspension',tackle(cam))
    return dict(camera=cam.tolist(),tackle=tackle(cam),vertical=degrees(2*atan(SIZE[1]*.5/cam[6])),
                residual=fit.tolist(),distances=distances.tolist(),withheld=dict(zip(NAMES,delta.tolist())))


def compare_rig(result,fixture):
    # Pins read from G05 are calibration marks, not withheld measurements.
    # The upper and lower hardware silhouettes above still determine camera.
    pins=np.array(json.loads(fixture.read_text())['pins'],float)
    if pins.shape!=(4,3):raise ValueError('Expected four lifting-eye centres')
    # Map the positive-Y end to the upper-left pendant in the image.
    pins=pins[np.lexsort((pins[:,2],-pins[:,1]))]
    photo=np.array([[1883,355],[1888,148],[2092,428],[2100,223]])
    for tier,entry in result.items():
        cam=entry['camera']
        before=pins.copy()
        before[:,0]=0.
        before[:,1]=np.sign(before[:,1])*np.hypot(*pins[:,:2].T)
        def error(p):
            uv=project(p+(0.,0.,cam[7]),cam,SIZE)
            return np.hypot(*(uv-photo).T)
        old,new=error(before),error(pins)
        print(tier,'G05 pin errors in px',old.round(2),'to',new.round(2))
        if not np.isfinite(new).all() or max(new)>8 or not np.all(new<old):
            raise ValueError('Check pendant geometry against G05')
        entry['pinErrors']={'axis':old.tolist(),'fitted':new.tolist()}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('assets',type=Path)
    p.add_argument('--output',type=Path)
    p.add_argument('--fixture',type=Path,help='Dimension check from tests/yard_tackle.py')
    args=p.parse_args()
    np.seterr(all='raise',under='ignore')
    result={suffix or 'high':solve(args.assets,suffix) for suffix in ['-low','']}
    if args.fixture:compare_rig(result,args.fixture)
    if args.output:args.output.write_text(json.dumps(result,indent=2)+'\n')
