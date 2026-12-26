"""Read actual GLB vertices and compare to G15. See research/pad.md."""
import math
import statistics
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tests"))
from profile import read,bounds

# Fit m625 and a second lens on m631 using the vehicle, mast tips and rear feet.
# Hold back intermediate landings and tower framing. Image is 1100 x 733.
CAMERAS={
  25:(758.310646,177.872673,-6.40549798,.078878104,.384999336,.0129685885,-8.70351773),
  31:(746.493275,175.710477,-6.10494782,.0879139965,.396681533,.0157943221,-8.13779110)
}
SHELVES={
  25:[(263,431),(297,198),(821,438),(776,217),(370,544),(378,400),(669,544),(658,405)],
  31:[(253,438),(290,206),(800,446),(768,226),(362,550),(372,407),(655,550),(653,412)]
}


def project(v,i):
    f,d,eye,az,el,roll,xeye=CAMERAS[i]
    x,y,z=v
    x-=xeye
    y+=d
    z-=eye
    x,y=x*math.cos(az)-y*math.sin(az),y*math.cos(az)+x*math.sin(az)
    z,y=z*math.cos(el)-y*math.sin(el),y*math.cos(el)+z*math.sin(el)
    x,z=x*math.cos(roll)-z*math.sin(roll),z*math.cos(roll)+x*math.sin(roll)
    return 550+x*f/y,366.5-z*f/y


def compare(glb):
    groups=read(glb)
    def centre(cloud):
        return tuple((lo+hi)*.5 for lo,hi in bounds(cloud))
    shelves=groups['LPS','catwalks']
    levels=[centre(p for p in shelves if abs(p[0]-x)<13 and abs(p[1]-y)<13 and abs(p[2]-z)<2.6)
            for y in (-65,36) for x in (-42,42) for z in (28.4,70.4)]
    for image in [25,31]:
        errors=[]
        for i,(v,t) in enumerate(zip(levels,SHELVES[image])):
            estimate=project(v,image)
            error=math.dist(estimate,t)
            errors.append(error)
            print(i,tuple(round(a,1) for a in estimate),'vs',t,'%.1f px'%error)
        print(glb.name,image,'8 platform centres','median %.2f max %.2f px'%(statistics.median(errors),max(errors)))
        for name,indices,scale in [('near pair',slice(4),670),('far pair',slice(4,8),405)]:
            print(name,'median %.2f%% max %.2f%%'%(statistics.median(errors[indices])*100/scale,max(errors[indices])*100/scale))
    checks=[]
    for letter,height in zip("lmu",[620,476,444]):
        arm=groups['SLP','platform-'+letter]
        xs=bounds(arm)[0]
        for x in xs:
            tip=centre(v for v in arm if abs(v[0]-x)<.3)
            coords=project(tip,25)
            expected=((413 if x<0 else 639) if letter=='l' else (420 if x<0 else 635),height)
            checks.append(math.dist(coords,expected))
            print('Leaf',letter,tuple(round(a,1) for a in coords),'vs',expected)
    print('six service leaf ends median %.2f max %.2f px'%(statistics.median(checks),max(checks)))
    x0=bounds(groups['SLP','crane'])[0][0]
    head=centre(p for p in groups['SLP','crane'] if p[0]<x0+1)
    for i,expected in [(25,(464,404)),(31,(456,410))]:
        print('Crane toe',i,'projected',project(head,i),'error %.2f px'%math.dist(expected,project(head,i)))


if __name__=='__main__':
    for file in ('pad.glb','pad-low.glb'):
        compare(Path(sys.argv[1])/file)
