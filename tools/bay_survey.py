"""Estimate one perspective per registered site view and check independent details.

Optional local evidence only. Geometry always comes from exported vertex data.
See research/pad.md R01 and R12. Image axes are right and down.
"""
import json
from math import cos, sin
from pathlib import Path
from subprocess import run
import sys
import numpy as np
from scipy.optimize import least_squares
from yard_path import ALIGNMENT, BASE

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests'))
from profile import read, bounds

# Three SVAB roof corners, two VAB corners and original VAB gate foot.
# Midpoint of near edge at grade and at deck controls perspective and scale.
PHOTOS={
 'r01':((7360,4912),
        [[429,1854],[977,1850],[1283,1874],[3532,1975],[3904,1975],[3723,2731],
         [5278,4510],[5274,4010]],
        [[775,2045],[849,2045],[652,2041],[1140,2353],[1136,1999],[1055,2554],[1241,2554]],
        [[3603,2076],[3842,2076],[3722,2184],[3722,2303],[3722,2417],[3722,2517],[3722,2616]]),
 'r12':((820,462),
        [[92,32],[174,30],[229,35],[609,48],[680,48],[639,191],[399,351],[399,311]],
        [[146,66],[157,66],[126,63],[202,118],[201,55],[184,152],[222,152]],
        [[620,68],[667,68],[643,88],[642,111],[642,132],[642,151],[641,169]])
}


def project(points,cam,size):
    x,y,z,yaw,tilt,roll,lens=cam[:7]
    forward=np.array([-cos(yaw)*cos(tilt),sin(yaw)*cos(tilt),sin(tilt)])
    right=np.array([sin(yaw),cos(yaw),0])
    up=np.cross(right,forward)
    axes=[right*cos(roll)+up*sin(roll),right*sin(roll)-up*cos(roll),forward]
    q=(np.array(points)-[x,y,z])@np.array(axes).T
    return np.array(size)*.5+lens*q[:,:2]/q[:,2:]


def landmarks(g):
    x,y,z,a=ALIGNMENT.origin()
    def bay(p,reverse=False):
        u,v,w=p
        if reverse:return cos(a)*(u-x)+sin(a)*(v-y),cos(a)*(v-y)-sin(a)*(u-x),w-z
        return x+cos(a)*u-sin(a)*v,y+sin(a)*u+cos(a)*v,w+z
    def area(key):
        return bounds(bay(p,True) for p in g['SVAB',key])
    (l,r),(f,b),(_,h)=area('cladding')
    (_,u),(m,n),(base,k)=bounds(g['VAB','cladding'])
    foot=bounds(g['VAB','shutter'])[0][1]
    ref=[bay((l,f,h)),bay((r,f,h)),bay((r,b,h)),(u,m,k),(u,n,k),(foot,(m+n)*.5,base)]
    (west,east),(near,far),(_,top)=area('stairs')
    design=[bay((west,near,top)),bay((east,near,top))]
    wash=[bay(v,True) for v in g['SVAB','wash']]
    for start,end in ((69,79),(38,49),(77,89)):
        design.append(bay(max((p for p in wash if start<p[2]<end and (start==69 or p[0]>34)),key=lambda p:p[2])))
    (_,out),(left,right),(_,cap)=area('rear2')
    design.extend([bay((out,left,cap)),bay((out,right,cap))])
    # Top inner corners on outer face of VAB, then five horizontal joins.
    points=[v for v in g['VAB','shutter'] if v[0]>u]
    (_,u),(a1,a2),(_,k)=bounds(v for v in points if v[2]>base+30)
    seams=sorted({round(p[2],3) for p in points},reverse=True)
    older=[(u,a1,k),(u,a2,k)]+[(u,(a1+a2)*.5,w) for w in seams[1:-1]]
    return ref,design,older


def solve(name,points):
    size,image,check,old=PHOTOS[name]
    ref,des,previous=points
    def full(cam):
        return ref+[(cam[-1],0,BASE),(cam[-1],0,0)]
    def error(cam):
        r=project(full(cam),cam,size)-image
        # Allow for off-centre cropping of the transport cabin and grade.
        r[-2:]*=.45
        return np.r_[r.ravel(),cam[5]*size[0]*.08]
    fit=least_squares(error,[-30.,10.,40.,0.,-.03,0.,1.6*size[0],-215.],
                      bounds=([-220.,-300.,5.,-.5,-.25,-.07,.68*size[0],-850.],
                              [240.,300.,120.,.5,.25,.07,4*size[0],-40.]),x_scale='jac')
    cam=fit.x
    print(name,'camera xyz, yaw, tilt, roll, lens(px), pedestal x(m)',cam.round(5))
    print('fit residuals',np.round(project(full(cam),cam,size)-image,1).tolist())
    for hall,pts,data,span in [('svab',des,check,870 if name=='r01' else 151),
                               ('vab',previous,old,756 if name=='r01' else 143)]:
        r=project(pts,cam,size)-data
        norm=np.linalg.norm(r,axis=1)
        print(hall,'check residuals',r.round(1).tolist())
        print(hall,'median %.2f%% peak %.2f%%'%(100*np.median(norm)/span,100*max(norm)/span))
    return dict(camera=cam.tolist(),size=size)


def chart(folder,tier):
    """Overlay the silhouette edges of the actual Cycles render, locally only."""
    for key,asset in [('r01','F14-g2.jpg.webp'),('r12','oneweb/v00508.jpg')]:
        ref=ROOT/'research/local/transfer'/asset
        picture=folder/(key+tier+'.png')
        if not picture.is_file() or not ref.is_file():
            continue
        crop=['-crop','4200x1400+160+1530','+repage','-resize','1260x420'] if key=='r01' else []
        run(['magick',str(ref),*crop,str(picture),'-append',str(folder/(key+tier+'-pair.jpg'))],check=True)
        run(['magick',str(ref),*crop,'(',str(picture),'-alpha','off','-colorspace','gray',
             '-blur','0x0.76','-edge','1','-threshold','31%','-alpha','copy',
             '-colorspace','sRGB','-channel','RGB','-fill','#00ffde',
             '-colorize','100','+channel','-channel','A','-evaluate','multiply','.68','+channel',')',
             '-composite',str(folder/(key+tier+'-edges.jpg'))],check=True)


if __name__=='__main__':
    root=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'build/assets'
    dest=Path(sys.argv[2]) if len(sys.argv)>2 else ROOT/'artifacts/readiness'
    dest.mkdir(parents=True,exist_ok=True)
    for tier in ('','-low'):
        pts=landmarks(read(root/('pad'+tier+'.glb')))
        result={k:solve(k,pts) for k in PHOTOS}
        (dest/('cameras'+tier+'.json')).write_text(json.dumps(result,indent=2)+'\n')
        if '--overlay' in sys.argv:chart(dest,tier)
