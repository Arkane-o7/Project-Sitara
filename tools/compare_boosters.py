"""Compare projected GLB contours to a local non-shipping ISRO reference.

One approximate pinhole camera is used for the entire booster pair, every revision
and both detail levels. Fitting uses cylinder sides away from the crowns. No local
warp is allowed. The reference is LVM3-M6, so this tests family resemblance only.
"""
from pathlib import Path
import math
import statistics
import sys
import subprocess

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tests"))
from profile import vertices

# Reference coordinates in the 612 x 1018 crop (+1390+1940) of G15 Img13.
# Approx. ±2 px read precision at a blurred edge. Clear contours, not umbilicals.
rows={
    62: (162,221,412,470),
    80: (150,227,404,481),
    103:(139,227,403,493),
    125:(128,228,404,504),
    147:(117,228,404,515),
    390:(104,230,407,532),
    552:(104,230,409,535),
    700:(104,230,410,537),
}
# Fit at the main shoulder and lower cylindrical wall. The image looks up slightly.
# Distance and focal length are coupled. Do not interpret these as lens metadata.
def project(v):
    x,n,z=v
    d=22.55-z
    scale=38.35/(1+.00229*n-.00246*d)
    return (316.5+scale*(x+.005*d),164+scale*(.954*d-.30*n)+.003*x*scale)

def contours(source):
    # Intersect every projected triangle with image scan lines. This includes
    # foreshortening around the curved part of the nose near the silhouette.
    edges={"HS.1":{}, "HS.2":{}}
    for part,layer,points in vertices(source,triangles=True):
        if part not in edges: continue
        if layer not in ("shell","crown") and not (layer=="skin" and min(v[2] for v in points)>22.24):
            continue
        xy=list(map(project,points))
        for a,b in zip(xy,xy[1:]+xy[:1]):
            (x0,y0),(x1,y1)=sorted((a,b),key=lambda v:v[1])
            for v in range(math.ceil(y0),math.ceil(y1)):
                u=x0+(x1-x0)*(v-y0)/(y1-y0)
                left,right=edges[part].get(v,(float("inf"),-float("inf")))
                edges[part][v]=min(left,u),max(right,u)
    return [dict((k,pair[i]) for k,pair in values.items())
            for values in edges.values() for i in (0,1)]

def compare(source,name,out):
    curves=contours(source)
    errors=[]
    draw=[]
    for curve in curves:
        draw.append("polyline "+" ".join("%.2f,%.2f"%xy for xy in [(curve[y],y) for y in sorted(curve)]))
    for y,targets in rows.items():
        for target,curve in zip(targets,curves):
            actual=curve.get(y)
            if actual is None:
                raise ValueError(f"missing contour {y}")
            errors.append(abs(actual-target))
    for label,values,span in [('booster sides',errors,900),('crown alone',errors[:20],120)]:
        med=statistics.median(values)
        worst=max(values)
        print(f"{name} {label} n={len(values)} median {med:.2f}px ({med/span:.2%}) "
              f"max {worst:.2f}px ({worst/span:.2%})")
    ref=out/"holdout.png"
    if ref.is_file():
        subprocess.run(["magick",str(ref),"-stroke","#00eac3c8","-strokewidth","2","-fill","none",
            "-draw"," ".join(draw),str(out/(name+"-edges.png"))],check=True)

if __name__=="__main__":
    folder=Path(sys.argv[1])
    output=Path(sys.argv[2])
    for file in ("vehicle","vehicle-low"):
        compare(folder/(file+".glb"),sys.argv[3]+"-"+file,output)
