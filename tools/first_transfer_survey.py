"""Fit two tangents and one circle to the bright First Pad approach.

Local metres east and north of G19, EPSG:32644. Only the centre of the
resolved corridor is observable. See research/first-pad.md for the distinct
campaigns, manual starting windows and orientation. Runs without a player.
"""
import math
from statistics import median

import numpy as np

from first_pad_survey import registration, scene


def unit(deg):
    a=math.radians(deg)
    return np.array([math.cos(a),math.sin(a)])


def peak(light,centre,axis):
    """Resolve one ridge near a candidate centre. Reject either bright shoulder."""
    def at(t):
        return light(*(centre+t*axis))
    steps=range(-30,31,2)
    v=[at(t) for t in steps]
    candidates=[]
    for i in range(7,len(v)-7):
        l,m,r=v[i-1:i+2]
        if m<=l or m<r:
            continue
        contrast=m-max(v[i-7],v[i+7])
        if contrast<8:
            continue
        t=steps[i]+(l-r)/(l+r-2*m)
        candidates.append((abs(t),t,contrast))
    if candidates:
        _,t,contrast=min(candidates)
        return centre+t*axis,contrast


def samples(light,positions):
    rows=[value for centre,axis in positions if (value:=peak(light,centre,axis))]
    if len(rows)<6:
        raise ValueError('Insufficient distinct cross sections')
    return np.array([v[0] for v in rows]),float(median(v[1] for v in rows))


def line(points,forward,baseline):
    # Median of independent long-baseline slopes. Work in a frame that
    # increases along the direction of travel, including on final approach.
    along=unit(forward)
    left=unit(forward+90)
    s=points@along
    t=points@left
    slopes=[(b-a)/(j-i) for i,a in zip(s,t) for j,b in zip(s,t) if j-i>=baseline]
    if not slopes:
        raise ValueError('No separated tangent observations')
    angle=forward+math.degrees(math.atan(median(slopes)))
    axis=unit(angle+90)
    return angle,axis,float(median(points@axis))


def coverage(light,positions,label):
    # Check the entire alignment, including strips that had no peak in
    # the initial fit. Vegetation and ridges can create isolated maxima
    # even in 2017 when the bright corridor is absent.
    values=[]
    for centre,axis in positions:
        outside_l,l,m,r,outside_r=(light(*(centre+k*axis)) for k in (-25,-5,0,5,25))
        values.append((l+m+r)/3-(outside_l+outside_r)/2)
    fraction=sum(v>5 for v in values)/len(values)
    contrast=median(values)
    if fraction<.6 or contrast<10:
        raise ValueError(f'{label} has weak coverage ({fraction:.0%}, {contrast:.1f} DN)')
    return dict(coverage=round(fraction,3),mean_shoulder_dn=round(contrast,1))


def measure(light):
    entry,west=samples(light,((np.array([x,-510-.11*x]),unit(90))
                              for x in range(-700,-180,10)))
    arc,turn=samples(light,((np.array([-110.,-240.])+250*unit(a),unit(a))
                            for a in range(-88,37,3)))
    exit_points,east=samples(light,((s*unit(-45)+10*unit(45),unit(45))
                                   for s in range(65,201,10)))
    a,n1,d1=line(entry,0,130)
    b,n2,d2=line(exit_points,135,50)
    if not 60<b-a<175:
        raise ValueError('No plausible bend')
    # A circle tangent to both lines has a single free radius. Each centre
    # lives along the bisector inside the turn. Fit median radial distance,
    # giving other parallel ridges no extra weight for being brighter.
    normals=np.stack([n1,n2])
    intercept=np.array([d1,d2])
    base=np.linalg.solve(normals,intercept)
    slope=np.linalg.solve(normals,np.ones(2))
    def centre(radius):
        return base+slope*radius
    def errors(radius):
        return np.abs(np.linalg.norm(arc-centre(radius),axis=1)-radius)
    r=min((j/10 for j in range(1500,3501)),key=lambda radius:np.median(errors(radius)))
    c=centre(r)
    approach=coverage(light,((c-r*n1-t*unit(a),n1) for t in range(15,540,10)),'PIF')
    curve=coverage(light,((c+r*unit(t-90),unit(t-90)) for t in np.linspace(a+4,b-4,44)),'Curve')
    final=coverage(light,((c-r*n2+t*unit(b),n2) for t in range(5,101,10)),'Pad')
    def summary(residual,contrast,continuity):
        return dict(count=len(residual),median_m=round(float(np.median(np.abs(residual))),2),
                    contrast=round(contrast,1),**continuity)
    return dict(entry_deg=round(a,2),exit_deg=round(b,2),radius_m=r,
                centre_m=centre(r).round(1).tolist(),
                entry_offset_m=round(d1,2),exit_offset_m=round(d2,2),
                entry=summary(entry@n1-d1,west,approach),bend=summary(errors(r),turn,curve),
                exit=summary(exit_points@n2-d2,east,final))


if __name__=='__main__':
    g19=registration()
    for stamp in ('20260519','20251215'):
        print(stamp,measure(scene(stamp,g19)))
