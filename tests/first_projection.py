"""Reproject both FLP campaigns and withhold the roof and cross-sections."""
from pathlib import Path
import sys

import numpy as np
from scipy.optimize import least_squares
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from first_frame import C56,C60,LIMITS,TRACK,fit,project,distances,on_ground,route


def seam_heights():
    # F15 table p.88, cross-checked against F03 p.58. P8 reduced to
    # h=886, P9 to w=2400 then cropped at 831,140. Read across the face.
    z=np.cumsum([0.,8.,7.5,9.6,7.9,8.2,7.8,6.6])
    use=[0,1,5,7]
    other=[2,3,4,6]
    for name,y,roof,stair in (('P8',[798,709,625,518,433,340,255,185],67,44),
                              ('P9',[750,678,609,518,441,365,289,227],121,97)):
        def line(p):
            a,b,c=p
            return (a+b*z)/(1+c*z)
        result=least_squares(lambda v:(line(v)-y)[use],[y[0],-10.,0.],x_scale='jac')
        assert result.success
        a,b,c=result.x
        held=abs((line(result.x)-y)[other])
        levels=np.array([roof,stair])
        heights=(a-levels)/(c*levels-b)
        print(name,'four held seam errors',held.round(2),'masonry and stair heights',heights.round(2))
        assert max(held)<4 and abs(heights[0]-66.5)<1 and abs(heights[1]-68.75)<1


def alignment(frame):
    cam=fit(frame)
    path=project(TRACK,cam,frame)
    residual=distances(path,frame.withheld)
    err=np.linalg.norm(path[[0,-1]]-frame.doors,axis=-1)
    print(frame.name,'ground checks',len(residual),'median and peak px',
          round(float(np.median(residual)),2),round(float(max(residual)),2),
          'fit endpoints px',err.round(2))
    assert np.median(residual)<3 and max(residual)<8 and max(err)<8
    for station,height,observed in zip(LIMITS,(66.5,76.),
                                       ((150,136),(1194,142)) if frame is C56 else ((125,78),(1369,66))):
        pixel=project([*route.at(station)[:2],height],cam,frame)
        print('Roof',height,'m, delta px',np.round(pixel-observed,2))
    # Never mistake these fitted door centres for independent checks.
    floor=on_ground(path,cam,frame)
    assert np.abs(TRACK-floor).max()<1.e-8
    try:
        on_ground([(10,-100)],cam,frame)
    except ValueError:
        return
    raise AssertionError('Projected a line above the horizon into the ground')


if __name__=='__main__':
    seam_heights()
    for photo in (C56,C60):
        alignment(photo)
