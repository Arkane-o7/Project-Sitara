"""Full flotation spheres must clear the actual retained CM, including fittings.

Distance from the full bank centre to each triangle and its three edges.
No graphics, hull bounding cylinders, capture files or pose fitting.
"""
import json
import math
from pathlib import Path
import sys

import numpy as np
from profile import vertices

ROOT=Path(__file__).resolve().parents[1]/'missions/gaganyaan'


def closest(tri,point):
    a=tri-point
    ab=np.roll(a,-1,axis=1)-a
    dot=lambda x,y:np.einsum('...j,...j->...',x,y)
    # Three segment minima include the endpoints even on degenerate faces.
    t=np.clip(-dot(a,ab)/np.maximum(1e-20,dot(ab,ab)),0,1)
    edge=a+ab*t[...,None]
    d=dot(edge,edge).min(axis=1)
    # Inside all three half-planes, the perpendicular is nearer.
    n=np.cross(ab[:,0],ab[:,1])
    square=dot(n,n)
    valid=(square>1e-20)&np.all(dot(np.cross(a,ab),n[:,None,:])>=0,axis=1)
    h=dot(n,a[:,0])
    d[valid]=h[valid]**2/square[valid]
    return np.sqrt(d)


def check(folder,tag):
    config=lambda f:json.loads((ROOT/(f+'.json')).read_text())['fields']
    water=config('water')
    mount=water['float_mount']['value']
    volume=water['float_volume']['value']
    station=config('vehicle')['stations']['value'][5]
    shapes=[(layer,triangle) for part,layer,triangle in vertices(folder/tag,True) if part=='CM']
    layers,points=zip(*shapes)
    tri=np.asarray(points)
    worst=math.inf
    for i in range(6):
        bank=i//3
        r,h=mount[2*bank:2*bank+2]
        radius=(.75*volume[bank]/math.pi)**(1/3)
        angle=math.tau*(i%3+.5*bank)/3
        point=[r*math.cos(angle),r*math.sin(angle),station+h]
        distances=closest(tri,point)
        index=int(distances.argmin())
        gap=distances[index]-radius
        print(tag,'bag',i,layers[index],round(gap*1000,2),'mm clear')
        worst=min(worst,gap)
    return worst


if __name__=='__main__':
    t=np.array([[[0.,0.,0.],[2.,0.,0.],[0.,2.,0.]]])
    for q,d in (([.5,.5,3],3),([1.,-2.,0.],2),([-3.,-4.,0.],5),([2.,2.,0.],math.sqrt(2))):
        np.testing.assert_allclose(closest(t,q),[d])
        np.testing.assert_allclose(closest(t[:,::-1],q),[d])
    gap=min(check(Path(sys.argv[1]),name) for name in ['vehicle.glb','vehicle-low.glb'])
    if gap<=0:raise SystemExit('Inflated float overlaps the retained crew module')
