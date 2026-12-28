"""First Pad lighting study. F09 on 27 July 2023.

Fit the two night photographs and three lamp banks. All horizontal
observations are relative to the assumed pad. Do not use EXIF altitude as
the site datum. See research/first-pad.md.
"""
from typing import NamedTuple
from math import sin,cos
import numpy as np
from scipy.optimize import least_squares
from first_frame import camera,project
from first_path import LATTICES,PAD,at
from first_support import BUILT,stations,Observation,fit


class Photo(NamedTuple):
    name: str
    centre: np.ndarray
    camera: tuple
    marks: dict
    rows: tuple


# 25 is full width 723. 04 is 1150 wide, crop +248+249, resize to 85%.
# The latter had already been cropped in the public file.
NEAR=Photo('N25',np.array([361.5,203.5]),(-69.270,5.396,24.8,7.52,0.,0.,484.47),
    dict(D=(376,316),A=(437,317),d=(376,336),a=(437,339),foot0=(378,350.5),
         foot1=(436,351.5),tip=(407,50),ring=(407,309)),
    ((41,165),(45,218),(677,167),(673,210)))
FAR=Photo('N04',np.array([327.,124.5])*.85,(180.679,-189.773,116.3,123.32,-19.30,0.,779.17),
    dict(tip=(256,48),ring=(259,166),rail=(274,47),A=(240,165),
         C=(264,173),foot2=(264,186),foot1=(241,177)),
    ((448,44),(445,76),(46,66),(48,100)))


# F20/19. Only the table and parked blue enclosure orient this camera.
# The far-side lighting lattice to the right remains independent.
HELD=Observation('N19',(708,464),(-136,48,29,-18,-2,0,948),
    dict(D=(341,397),E=(324,385),A=(408,393),d=(341,420),a=(408,418),
         foot0=(343,437),foot1=(405,432),foot3=(327,425),ring=(360,390),
         tip=(364,90),eave0=(215,145),eave1=(279,149),ridge=(245,139),
         sill0=(215,287),sill1=(279,289),belt0=(215,187),belt1=(279,189),
         wheel0=(223,336),wheel1=(273,335)),())


def poses(q):
    x,y,z,u,v,a,b,c,f,g,h,i,j,k=q[:14]
    # The two positions moved by the measured flight displacement,
    # with limited allowance for relative GNSS and local pressure drift.
    near=np.array([*NEAR.camera[:3]])+[x,y,z]
    far=np.array([*FAR.camera[:3]])+[x+u,y+v,z+a]
    return (np.r_[near,NEAR.camera[3]+b,c,f,NEAR.camera[6]*g],
            np.r_[far,FAR.camera[3]+h,FAR.camera[4]+i,j,FAR.camera[6]*k])


def lights(q):
    x0,y0,x1,y1,x2,y2,base,top=q[14:]
    return np.array([(x0,y0,top),(x0,y0,base),(x1,y1,top),(x1,y1,base),
                     (x2,y2,top),(x2,y2,base)])


def discrepancies(q):
    for view,pose in zip((NEAR,FAR),poses(q)):
        pts=stations(view,BUILT)
        pts['tip']=(0.,0.,BUILT[2]+44.4)
        locations=np.array([pts[k] for k in view.marks])
        yield (project(locations,pose,view)-np.array(list(view.marks.values())),
               project(lights(q)[[0,1,2,3] if view is NEAR else [0,1,4,5]],pose,view)-np.asarray(view.rows))


def cost(q):
    near,far=discrepancies(q)
    # EXIF calibrated focal length is for the 5472-pixel sensor. The
    # second derivative file has an unknown crop and possible rescale.
    return np.r_[near[0].ravel()/1.65,far[0].ravel()/2.8,
                 near[1].ravel()/3.,far[1].ravel()/3.,
                 q[2]/1.5,q[3:6]/3.,q[6]/5.,q[7]/1.,q[8]/.75,(q[9]-1)/.04,
                 q[10]/6.,q[11]/2.,q[12],(q[13]-1)/.11,
                 (q[14:20]-[12.,96.,36.,-82.,-98.,-19.])/[12,6,7,12,13,6]]


def solve():
    return least_squares(cost,[-12,0,0,0,0,0,0,0,0,1,0,0,0,1,12,96,36,-82,-98,-19,21,34],
                         bounds=([-45,-24,-10,-12,-12,-8,-20,-6,-4,.75,-22,-8,-5,.58,-15,35,-15,-117,-146,-55,10,25],
                                 [10,21,10,12,12,8,18,6,4,1.31,22,8,5,1.32,84,126,75,-25,-50,20,28,55]),
                         loss='soft_l1',f_scale=1.5).x


def night_views():
    result={}
    # N04 has an uncertain crop. Keep it as a consistency check only.
    for frame,params,height in ((NEAR,poses(solve())[0],407),(HELD,fit(HELD,BUILT),464)):
        eye,axes,f=camera(params)
        eye[0]+=9.8
        result[frame.name]=dict(eye=eye.tolist(),axes=axes.tolist(),size=[1920,1080],
                                focal=float(f*1080/height))
    return result


def report():
    q=solve()
    print('Fit',q.round(3))
    e,n,a=at(PAD)
    mast=np.array([((x-e)*cos(a)+(y-n)*sin(a),(y-n)*cos(a)-(x-e)*sin(a),z)
                   for z in (0.,130.) for x,y in LATTICES])
    for photo,pose,(body,lamps) in zip((NEAR,FAR),poses(q),discrepancies(q)):
        print(photo.name,'camera',pose.round(2))
        print('Contact marks',body.round(1).tolist())
        print('Lamp ends',lamps.round(1).tolist())
        print('Masts',project(mast if photo is FAR else mast[::3],pose,photo).round(1).tolist())
    print('Lamp aim constraints',lights(q).round(1).tolist())
    pose=fit(HELD,BUILT)
    print('N19',pose.round(2))
    x,y=lights(q)[2,:2]
    print('Held head and foot',project(np.array([[x,y,35.5],[x,y,0.]]),pose,HELD).round(2))
    print('Camera only residual',(project(np.array([stations(HELD,BUILT)[k] for k in HELD.marks]),pose,HELD)-list(HELD.marks.values())).round(1).tolist())


if __name__=='__main__':
    report()
