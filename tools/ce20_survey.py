"""Compare installed CY surfaces with two photographs of the engine family.

Public photographs remain local. See documentation/ce20.md. One camera per
frame, unchanged between detail levels or revisions. No per-row warping.
"""
import argparse
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.optimize import least_squares

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests'))
from profile import vertices

# Engineering proxies, not published G1 dimensions. The aperture scale
# comes from the C25 estimate below, the length from the CE20 side view.
EXIT=21.47
LIP=.728
LENGTH=2.80
# Centre at mid-height, lip centre, arc bottom, flange, lateral lean,
# checked vertical span. Omit obscured edges rather than mirroring.
# Left/right positions of the outer skirt. Ignore tubing and stand.
VIEWS={
    'm7':('4-1.webp',(384,234,185,703,736,46,.010,415),[
        (368,155,321),(395,141,334),(425,128,347),(456,115,359),
        (492,102,369),(530,90,383),(566,78,None),(598,73,None),
        (614,69,None),(647,63,None),(666,60,None),(684,56,None)]),
    'flight17':('1-1.webp',(511,325,207,855,914,52,-.010,515),[
        (475,221,426),(510,204,438),(545,195,452),(580,180,461),
        (615,170,476),(655,163,484),(690,156,492),(725,148,500),
        (760,140,509),(795,132,517),(820,133,None)])
}


def family():
    """Rough scale via c25new.png, G22. Several shop fittings cover edges."""
    a=np.arange(512)*2*np.pi/512
    co,si=np.cos(a),np.sin(a)
    def box(p,z,r):
        x,y,d,inc,roll,foc,offset,radius=p
        lateral=z*np.cos(inc)-r*np.sin(inc)*co
        xx=x+lateral*np.cos(roll)-r*si*np.sin(roll)
        yy=y+lateral*np.sin(roll)+r*si*np.cos(roll)
        zz=d+z*np.sin(inc)+r*co*np.cos(inc)
        u,v=np.array([[368.5],[193.5]])+foc*np.array([xx,yy])/zz
        return np.array([u.min(),v.min(),u.max(),v.max()])
    # Skip the invisible left edge of the far ring.
    def errors(p,length):
        return np.r_[(box(p,0,p[7])-[4,104,50,219])/[3,2,3,2],
                     (box(p,p[6],2)-[193,45,357,310])/[3,3,3,7],
                     (box(p,length,2)[1:]-[116,715,287])/[8,3,7]]
    data=[]
    for extent in (12.7,13.5,14.):
        fit=least_squares(errors,[-4,-.5,10,.58,.04,850,3.8,.77],args=(extent,),
                          bounds=([-20,-15,4,.15,-.4,365,2.4,.47],[1,8,40,.98,.4,2211,5.6,1.45]))
        assert fit.success
        data.append(dict(stage=extent,diameter=fit.x[-1]*2,base=fit.x[-2],
                         camera=fit.x.tolist(),normalizedResiduals=fit.fun.tolist()))
    return data


def project(h,x,s,p):
    c,d,inc,f=p
    scale=f/(d+h*np.sin(inc)+s*np.cos(inc))
    return x*scale,(c-h*np.cos(inc)+s*np.sin(inc))*scale


def calibration(view):
    mid,x,r,base,arc,top,roll,span=view
    def residual(p):
        cx,y=project(0,LIP,0,p)
        _,near=project(0,0,-LIP,p)
        _,end=project(LENGTH,0,0,p)
        return np.array([cx-r,y-base+mid,near-arc+mid,end-top+mid])
    cam=least_squares(residual,[1.2,5,0,1290],bounds=([0,2,-.6,350],[3,20,.6,4400]))
    assert cam.success and max(abs(cam.fun))<.1
    return cam.x


def surface(path):
    patches={}
    for part,layer,face in vertices(path,triangles=True):
        if part=='CY' and layer in ('bell','engine'):
            patches.setdefault(layer,[]).append(face)
    # 'engine' only on the older assembly. Ignore the inherited chamber.
    faces=np.asarray(patches.get('bell',patches.get('engine')))
    assert len(faces)>0
    return faces[faces[:,:,2].min(axis=1)<EXIT+1.70]


def flank(faces,key):
    file,view,samples=VIEWS[key]
    mid,x,r,base,arc,top,roll,span=view
    pose=calibration(view)
    u,s,z=faces.reshape((-1,3)).T
    a,b=project(z-EXIT,u,s,pose)
    v=mid+b
    xy=np.c_[x+a*np.cos(roll)+(base-v)*np.sin(roll),
             base+a*np.sin(roll)+(v-base)*np.cos(roll)]
    # Project and intersect edges of every indexed triangle. A convex
    # hull can bridge raised lips and miss gaps in the nozzle wall.
    x0,y0=xy.T
    x1,y1=np.roll(xy.reshape((-1,3,2)),1,axis=1).reshape((-1,2)).T
    def extents(y):
        selected=(y0>y)!=(y1>y)
        t=(y-y0[selected])/(y1[selected]-y0[selected])
        xx=x0[selected]+t*(x1[selected]-x0[selected])
        assert len(xx)>1,(key,y)
        return float(xx.min()),float(xx.max())
    scan=[(y,*extents(y)) for y in range(int(np.floor(min(y0)))+1,int(np.ceil(max(y0))))]
    contour=[(l,y) for y,l,r in scan]+[(r,y) for y,l,r in reversed(scan)]
    rows=[]
    for y,left,right in samples:
        rows.extend([y,m,p,p-m] for m,p in zip((left,right),extents(y)) if m is not None)
    gap=np.abs(np.array(rows)[:,-1])*100/span
    return contour,dict(camera=pose.tolist(),framing=list(view),points=rows,span=span,
                        median=np.median(gap),worst=max(gap))


def plate(directory,dest,key,outlines,rows):
    path=directory/VIEWS[key][0]
    with Image.open(path) as frame:
        size=frame.size
        panel=Image.new('RGB',(size[0]*2,size[1]))
        for offset in (0,size[0]):
            panel.paste(frame,(offset,0))
    offset=size[0]
    annotated=panel.crop((offset,0,2*offset,size[1]))
    draw=ImageDraw.Draw(annotated)
    for label,contour in outlines:
        line=[(round(u),round(v)) for u,v in contour]
        draw.line(line+[line[0]],fill='#f67846' if label=='old' else '#00eeeb',width=2)
    for y,m,p,_ in rows:
        draw.line((m,y,p,y),fill='#ffda36',width=2)
        draw.ellipse((m-2,y-2,m+2,y+2),fill='white')
    panel.paste(annotated,(offset,0))
    panel.save(dest/(key+'.png'))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--compare',type=Path,help='older export directory, same camera')
    parser.add_argument('--photos',type=Path,help='ignored local agency observations')
    parser.add_argument('--check',action='store_true',help='enforce the model accuracy contour targets')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=False)
    result={'scale':family()}
    print('Conventional C25 estimate at nominal length',round(result['scale'][1]['diameter'],4),'m')
    for name in ('vehicle.glb','vehicle-low.glb'):
        groups=surface(args.assets/name)
        old=surface(args.compare/name) if args.compare else None
        result[name]={}
        for key in VIEWS:
            contour,data=flank(groups,key)
            print(name,key,len(data['points']),'median / maximum % of visible bell span',
                  round(data['median'],3),round(data['worst'],3))
            result[name][key]=data
            if args.check:
                assert data['median']<=1 and data['worst']<=2,(name,key,data)
            if args.photos and name=='vehicle.glb':
                lines=[('old',flank(old,key)[0])] if old is not None else []
                plate(args.photos,args.out,key,lines+[('new',contour)],data['points'])
    (args.out/'residuals.json').write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':
    main()
