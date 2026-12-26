"""Conservative axis-aligned sweep of a suited player and lift against actual triangles."""
import sys
from pathlib import Path
from collections import Counter
from profile import vertices

# Body half-width 0.30 m, 1.92 m height, stepping over treads up to 35 mm.
# Union of the legal centre ranges from access.cpp, inflated by the body half-width.
def expanded(x,X,y,Y,z=0):
    return (x-.30,y-.30,z+.035,X+.30,Y+.30,z+1.92)
def boxes(a):
    return [expanded(-9.12,9.12,3.35,7.68),
            expanded(-9.12,9.12,-9.05,-3.35),
            expanded(-9.12,-6.8,-3.35,3.35),expanded(6.8,9.12,-3.35,3.35),
            expanded(-9.12,-1.57,7.68,9.06),expanded(1.57,9.12,7.68,9.06),
            expanded(-.74,.74,-12.68,-9.05),expanded(-6.28,6.28,-15.63,-12.68),
            expanded(-.72,.72,7.68,10.09),
            expanded(-.49,.49,10.09,13.015),
            expanded(-.49,.49,10.09,13.015,a),
            expanded(-.72,.72,8.30,10.09,a),expanded(-.455,.455,3.96,8.30,a),
            expanded(-.27,.27,2.97,3.96,a),
            (-.79,11.71,.035,.79,13.315,a+1.92)]
def overlaps(a,b):
    return all(a[i+3]>b[i]+1e-5 and b[i+3]>a[i]+1e-5 for i in range(3))
def inspect(folder,suffix):
    hits=Counter()
    volumes=boxes(37.53)
    fixed=[]
    lift=[]
    for file in ['pad','vehicle']:
        for part,layer,tri in vertices(folder/(file+suffix+'.glb'),True):
            box=tuple(min(axis) for axis in zip(*tri))+tuple(max(axis) for axis in zip(*tri))
            if part in ('LIFT','GATE'):
                if part=='GATE':
                    box=tuple(v+(1.15 if i%3==2 else 0) for i,v in enumerate(box))
                for i in [9]:
                    if overlaps(box,volumes[i]):
                        hits[(i,part,layer)]+=1
                lift.append(box)
                continue
            if box[1]<13.7 and box[4]>11.45 and box[3]>-1.15 and box[0]<1.15:
                fixed.append((part,layer,box))
            if box[0]>10 or box[3]<-10 or box[1]>14 or box[4]<-16:
                continue
            for index,body in enumerate(volumes):
                if overlaps(body,box):
                    hits[(index,part,layer)]+=1
    swept=tuple(min(x[i] for x in lift) for i in range(3))+tuple(
        max(x[i] for x in lift)+(37.53 if i==5 else 0) for i in range(3,6))
    for part,layer,box in fixed:
        if overlaps(box,swept):
            hits[('lift',part,layer)]+=1
    if hits:print('Potential intersections',suffix,hits)
    else:print(suffix or 'high','body corridors',len(volumes),'and swept lift clear',swept)
    return not hits

if __name__=='__main__':
    assert all([inspect(Path(sys.argv[1]),lod) for lod in ('','-low')])
