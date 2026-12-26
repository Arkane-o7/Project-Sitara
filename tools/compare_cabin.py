"""Camera and exported-vertex checks for G31, TV-D1 front (1020 x 680).

Use the same whole-body pinhole projection in Blender and the GLB check.
Estimate from the collar, shoulder and bottom outlines. Do not use the
hatch or seam observations in the pose solution. See documentation.
"""
import math
import sys
import statistics
from pathlib import Path

F, RANGE, H, EL, CX, ROLL = 1389.01638, 8.64720904, 1.80111859, -.05179224, 484.59248, -.0104709
AZ=.040
BASE=36.70
W,HPIX=1020,680


def camera(rear=False):
    az,d,h,el,roll,f,cx,w,hpix=(
        (3.06,8.74208810,-.76004965,.137085549,-.00037384,818.896504,278.043659,580,580)
        if rear else (AZ,RANGE,H,EL,ROLL,F,CX,W,HPIX))
    n=(math.sin(az),math.cos(az),0)
    side=(-n[1],n[0],0)
    up=(0,0,1)
    def tilt(x,y,u):
        return tuple(a*math.cos(u)+b*math.sin(u) for a,b in zip(x,y))
    front=tuple(-v for v in n)
    eye=(n[0]*d,n[1]*d,BASE+h)
    ray=tilt(front,up,el)
    vertical=tilt(up,front,-el)
    return (eye,tilt(side,vertical,-roll),tilt(vertical,side,roll),ray),f,cx,w,hpix


def project(pt,setup=camera()):
    cam,f,cx,_,hpix=setup
    delta=[p-x for p,x in zip(pt,cam[0])]
    x,z,y=(sum(a*b for a,b in zip(delta,axis)) for axis in cam[1:])
    return cx+x*f/y,hpix*.5-z*f/y


def compare(path):
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
    from profile import read,bounds
    groups=read(path)
    pts=[v for (p,k),ps in groups.items() if p=='CM' for v in ps]
    frame=bounds(map(project,pts))
    print(path,'envelope',[[round(n,2) for n in axis] for axis in frame])
    if ('CM','liner') not in groups:
        print('No operable hatch or matching seams')
        return
    def middle(points):
        return tuple((a+b)*.5 for a,b in bounds(points))
    marks=[]
    def record(name,actual,ref):
        error=math.dist(actual,ref)
        print(name,tuple(round(n,1) for n in actual),ref,'%.2f px'%error)
        marks.append(error)
    # Four latch centres are visible in the G31 photo independently
    # of the clear opening behind the exterior panel. Use extents of
    # the short latch posts only. No inference of the bore from these.
    for z,row in [(38.193,[(429,328),(563,328)]),(37.978,[(427,368),(566,368)])]:
        for sign,ref in zip((1,-1),row):
            bolts=[]
            for x,y,k in groups['CM','hatch']:
                r=1.742-.278*(k-37.075)
                if (abs(k-z)<.034 and abs(x-sign*.346)<.034 and
                    y-math.sqrt(r*r-x*x)>.033):
                    bolts.append((x,y,k))
            record('latch',project(middle(bolts)),ref)
    for rear in (False,True):
        config=camera(rear)
        az=3.06 if rear else AZ
        span=320 if rear else 555
        if rear:
            marks=[]
        print("G31", "back" if rear else "front")
        checks=([(37.574,[(136,242),(422,241),(278,219)]),
                 (38.618,[(163,148),(394,147),(278,115)])] if rear else
                [(37.574,[(223,426),(740,431),(482,448)]),
                 (38.618,[(274,249),(697,253),(485,245)])])
        for z,refs in checks:
            ring=[v for v in groups['CM','straps'] if abs(abs(v[2]-z)-.044)<.0001 and
                  math.hypot(*v[:2])>(1.742-.278*(v[2]-37.075))]
            poles,left,right=[],[],[]
            # Interpolate a camera-facing point on the physical polygon.
            for edge in (-1,1):
                row=[v for v in ring if (v[2]-z)*edge>0]
                pixels=[project(v,config) for v in row]
                left.append(min(pixels))
                right.append(max(pixels))
                side=[v for v in row if v[1]*math.cos(az)>1]
                def cross(v):
                    return v[0]*math.cos(az)-v[1]*math.sin(az)
                a=max((v for v in side if cross(v)<0),key=cross)
                b=min((v for v in side if cross(v)>=0),key=cross)
                w=cross(a)/(cross(a)-cross(b))
                poles.append(tuple((1-w)*x+w*y for x,y in zip(a,b)))
            record('left',middle(left),refs[0])
            record('right',middle(right),refs[1])
            record('centre',project(middle(poles),config),refs[2])
        print('median %.2f max %.2f px, %.2f%% %.2f%% of %d px'%
              (statistics.median(marks),max(marks),statistics.median(marks)*100/span,max(marks)*100/span,span))


if __name__=='__main__':
    for root in sys.argv[1:]:
        for name in ('vehicle.glb','vehicle-low.glb'):
            compare(Path(root)/name)
