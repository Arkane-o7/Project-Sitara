"""Surface clearance of tapered joint bands, including polygon flats."""
import math
from pathlib import Path
import sys
from profile import read


def minimum(points,z):
    # Only the outer two rims. Rivet posts sit on different stations.
    margin=math.inf
    for h in (z-.044,z+.044):
        r=1.742-.278*(h-37.075)
        points2d={(x,y) for x,y,k in points if abs(k-h)<.00001 and math.hypot(x,y)>r}
        assert len(points2d)>=32
        angular=sorted(points2d,key=lambda p:math.atan2(p[1],p[0]))
        for (x,y),(u,v) in zip(angular,angular[1:]+angular[:1]):
            a,b=u-x,v-y
            t=min(1,max(0,-(a*x+b*y)/(a*a+b*b)))
            margin=min(margin,math.hypot(x+a*t,y+b*t)-r)
    return margin


def audit(root):
    for file in ('vehicle.glb','vehicle-low.glb'):
        points=read(root/file)['CM','straps']
        gap=[minimum(points,z) for z in (37.123,37.574,38.618)]
        print(file,'joint clearance (mm)',[round(x*1000,3) for x in gap])
        if min(gap)<.002:raise SystemExit('Joint face can disappear into the outer cone')


if __name__=='__main__':audit(Path(sys.argv[1]))
