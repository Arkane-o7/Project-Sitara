"""Photographic scale test for the First Pad mobile service tower.

Local axis X toward the parking spur. Front cladding at X=0. Independently
marked corners on F11 images 1 and 2 (D850, 21 Dec 2024). Pixel centres in
resampled portraits, no perspective rectification. No photographs required.
"""
import numpy as np
from scipy.optimize import least_squares
from first_frame import camera

# Face seams from lower cladding to the overhead truss. Surrounding
# outriggers, rails and canopy are separate from this plane.
FRONT=(688,1032)
LEFT=((189,720),(192,639),(194,560),(196,484),(197,410),(199,339),(201,270))
RIGHT=((511,717),(508,636),(506,558),(504,481),(502,409),(499,337),(497,268))
GAP=((308,394),(309,392),(309,391),(309,390),(309,390),(309,389),(309,387))
SIDE=(558,837)
L2=((178,564),(181,499),(183,433),(185,371),(188,312),(191,256),(194,201))
R2=((389,597),(389,537),(388,480),(387,425),(386,369),(385,317),(384,267))
# Independent high resolution checks to come from C59, C61 and C62.
def sight(size,xyz,params):
    x,y,yaw,pitch,roll,f=params
    eye,axes,_=camera([x,y,1.55,yaw,pitch,roll,f])
    points=(np.array(xyz)-eye)@axes.T
    assert (points[:,2]>0).all()
    return np.array(size)/2+f*points[:,:2]/points[:,2:]

def edges(width,first,step):
    return [(0,y,first+i*step) for y in (width/2,-width/2) for i in range(7)]

def frontal(top=76.25,prior=1.):
    # F01/F02 do not say which roof element carries the nominal height.
    # Test its effect by moving the ridge. Keep the EXIF focal as a weak
    # constraint. The published still may have been cropped.
    def residual(params):
        w,z0,dz,g,t,*pose=params
        marks=edges(w,z0,dz)+edges(g,z0,dz)
        marks.extend([(0,0,top),(1.6,t/2,.1),(1.6,-t/2,.1)])
        predicted=sight(FRONT,marks,pose)
        x,y=(predicted[:14]-np.array(LEFT+RIGHT)).T
        u=predicted[14:28,0]-np.array(GAP).T.flatten()
        base=predicted[28:]-[(346,79),(217,973),(488,972)]
        return np.r_[x,y,u,(base/2.5).ravel(),pose[1]/1.5,
                     (pose[-1]-FRONT[1]*38/36)/prior]
    result=least_squares(residual,[26.,18.,6.5,7.,21.,-98.,0.,0.,18.,0.,1350.],
                        x_scale='jac',max_nfev=640)
    assert result.success
    return result.x, np.mean(result.fun[:42]**2)**.5

def profile(shared):
    w,z0,dz,g,t=shared[:5]
    def residual(params):
        length,*pose=params
        front=sight(SIDE,edges(w,z0,dz),pose)-np.array(L2+R2)
        side=sight(SIDE,[(length,w/2,72.9),(length,w/2,3.),
                          (1.6,t/2,.1),(1.6,-t/2,.1),(0,0,76.25)],pose)
        extra=side-[(133,192),(94,740),(231,766),(405,770),(291,99)]
        return np.r_[front.ravel(),(extra/3.).ravel(),(pose[-1]-SIDE[1]*28/36)/110.]
    result=least_squares(residual,[27.,-57.,39.,-34.,23.,0.,664.],x_scale='jac')
    assert result.success
    return result.x,np.mean(result.fun[:28]**2)**.5

if __name__=='__main__':
    for height,prior in ((76.25,.01),(76.25,170.),(74.25,170.),(78.25,170.)):
        shared,rms=frontal(height,prior)
        print('F11/2',height,prior,shared.round(2),'rms',round(rms,2))
        if prior==170 and height==76.25:
            more,cost=profile(shared)
            print('F11/1',more.round(2),'rms',round(cost,2))
