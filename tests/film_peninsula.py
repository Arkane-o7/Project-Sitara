"""Check registration south of the fine C1 crop after atmospheric rendering."""
from pathlib import Path
import sys
import numpy as np
from film_india import Projection


def projected(view):
    # Compare 1 in 9 pixels including both sides of the old 10 N seam.
    y,x=np.mgrid[1:view.H:3,1:view.W:3]
    ray=(view.axis*view.focal+(x[...,None]+.5-view.W/2)*view.right
         -(y[...,None]+.5-view.H/2)*view.up)
    ray/=np.linalg.norm(ray,axis=-1)[...,None]
    assert np.isfinite(ray).all()
    b=-(ray*view.eye).sum(axis=-1)
    assert np.isfinite(b).all()
    d=b*b-(view.eye@view.eye-view.R**2)
    point=view.eye+ray*(b-np.sqrt(d.clip(0)))[...,None]
    longitude=(np.degrees(np.arctan2(point[...,1],point[...,0])-view.spin)+180)%360-180
    latitude=np.degrees(np.arcsin((point[...,2]/view.R).clip(-1,1)))
    valid=(d>0)&(b>0)&(longitude>71)&(longitude<85)&(latitude>5)&(latitude<19)
    return latitude[valid],longitude[valid],view.img[y,x][valid]


def contrast(file):
    grid=Path(__file__).resolve().parents[1]/'build/web-data/peninsula-night.bin'
    lights=np.fromfile(grid,np.uint8).reshape(1920,1920)
    view=Projection(file)
    lat,lon,rgb=projected(view)
    sample=lights[((20-lat)*120).astype(int),((lon-70)*120).astype(int)]
    red=rgb[:,0]
    checks=[]
    for region in [lat<10,lat>=10]:
        dark=red[(sample<12)&region]
        bright=red[(sample>=165)&region]
        coefficient=np.corrcoef(red[region],sample[region])[0,1]
        print(file.name,'pixels',len(dark),len(bright),'dark',round(dark.mean(),2),
              'bright',round(bright.mean(),2),'correlation',round(coefficient,3))
        checks.append(len(dark)>300 and len(bright)>60 and dark.mean()<12
                      and bright.mean()>90 and coefficient>.7)
    return all(checks)


if __name__=='__main__':
    results=[contrast(Path(sys.argv[1])/(tier+'-pass-3441273.png'))
             for tier in sys.argv[2:] or ['gl','gpu']]
    assert all(results)
