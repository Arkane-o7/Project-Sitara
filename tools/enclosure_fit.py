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

# Revised oblique corners sampled at larger scale. Only the near bogie
# is reliably visible in F11/1. Treat its contact and eaves as lower weight.
OB_LEFT=((178,565),(181,498),(184,433),(186,372),(190,312),(193,256),(195,204))
OB_RIGHT=((390,594),(389,536),(388,480),(387,426),(386,374),(385,323),(383,270))


def combined(ridge=76.25):
    def residual(v):
        w,z0,dz,g,t,x,deep,h=v[:8]
        front,side=v[8:14],v[14:]
        p=edges(w,z0,dz)
        c=edges(g,z0,dz)
        gear=[(x,t/2,.1),(x,-t/2,.1)]
        roof=[(0,w/2,h),(0,0,ridge),(0,-w/2,h)]
        rear=[(deep,w/2,h),(deep,w/2,3.)]
        left=sight(FRONT,p,front)-np.array(LEFT+RIGHT)
        right=sight(SIDE,p,side)-np.array(OB_LEFT+OB_RIGHT)
        gap=sight(FRONT,c,front)[:,0]-np.array(GAP).T.flatten()
        feet=sight(FRONT,gear,front)-[(217,973),(488,972)]
        foot=sight(SIDE,gear[:1],side)-[(231,772)]
        crown=sight(FRONT,roof,front)-[(207,109),(346,79),(486,108)]
        top=sight(SIDE,roof+rear,side)-[(195,86),(291,99),(381,158),(133,192),(94,740)]
        return np.r_[left.ravel(),right.ravel(),gap,feet.ravel()/2.5,foot.ravel()/3.,
                     crown.ravel()/2.,top.ravel()/4.,front[1]/1.8,
                     (front[-1]-1100)/170.,(side[-1]-665)/150.]
    v=np.r_[25.,19.,6.4,6.7,20.,-5.,20.,73.,-110.,0.,0.,17.,0.,1450.,
            -75.,51.,-33.,19.,1.,945.]
    fit=least_squares(residual,v,x_scale='jac')
    assert fit.success
    return fit.x,[np.mean(s**2)**.5 for s in np.split(fit.fun[:56],2)]


def check_camera(dims):
    # F11/14 was not used for dimensions. Fit only its camera to the
    # ridge and four corners. Hold the intermediate levels, gap and gear.
    w,z0,dz=dims[:3]
    pts=edges(w,z0,dz)
    ref=[(0,0,76.25),pts[0],pts[6],pts[7],pts[13]]
    def residual(p):
        d=sight(FRONT,ref,p)-[(350,134),(200,766),(211,325),(503,766),(491,325)]
        return np.r_[d.ravel(),p[1]/2.,(p[-1]-55*1032/36)/300.]
    result=least_squares(residual,[-140.,0.,0.,13.,0.,1860.],x_scale='jac')
    assert result.success
    return result.x


def mobile_views():
    # Frame the full height in the 16:9 review viewport. Compare the
    # original portrait through the centre of the exported sensor.
    p,_=combined()
    for shot,size,pose in [('M2',FRONT,p[8:14]),('M1',SIDE,p[14:]),('M14',FRONT,check_camera(p))]:
        x,y,yaw,tilt,roll,f=pose
        eye,axes,_=camera([x,y,1.55,yaw,tilt,roll,f])
        yield shot,dict(eye=eye.tolist(),axes=axes.tolist(),focal=f*1080./size[1],size=(1920,1080))


if __name__=='__main__':
    for height,prior in ((76.25,.01),(76.25,170.),(74.25,170.),(78.25,170.)):
        shared,rms=frontal(height,prior)
        print('F11/2',height,prior,shared.round(2),'rms',round(rms,2))
        if prior==170 and height==76.25:
            more,cost=profile(shared)
            print('F11/1',more.round(2),'rms',round(cost,2))
    p,r=combined()
    print('Common dimensions',p[:8].round(2),'RMS px',np.round(r,2))
    print('F11/14 held camera',check_camera(p).round(2))
