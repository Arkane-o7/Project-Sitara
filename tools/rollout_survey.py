"""Compare the two R03 route variants with independent Sentinel-2 passes.

Project in metres from G19, including grid rotation and scale. Resolve the
principal corridor, the SVAB roof and the original building separately. The
10 m data cannot identify an individual rail centre or the position of jacks.
"""
from pathlib import Path
import json
import math
from statistics import median
from rail_survey import ROOT, band

SAMPLE=(658.33875092,121.34561827)
DATES=('20260519','20251215')


def displacement(chart):
    a=math.radians(chart['gridNorthDeg'])
    c,s=math.cos(a)*chart['scale'],math.sin(a)*chart['scale']
    def image(e,n):
        return SAMPLE[0]+.1*(e*c-n*s),SAMPLE[1]-.1*(e*s+n*c)
    def enu(u,v):
        x,y=(u-SAMPLE[0])*10,(SAMPLE[1]-v)*10
        return (x*c+y*s)/chart['scale']**2,(y*c-x*s)/chart['scale']**2
    return image,enu


def roof(photo,enu,approx):
    # Bright contiguous roof clusters. Exclude nearby roads and do not
    # assume an apparent roof centroid is the true centre of the footprint.
    u,v=approx
    active=[(round(u),round(v))]
    visited=set()
    points=[]
    while active:
        x,y=active.pop()
        if (x,y) in visited or abs(x-u)>8 or abs(y-v)>8:
            continue
        visited.add((x,y))
        if photo(x,y)<245:
            continue
        points.append(enu(x,y))
        active.extend(((x-1,y),(x+1,y),(x,y-1),(x,y+1)))
    if len(points)<16:
        raise ValueError('Roof unresolved')
    return tuple(sum(a)/len(points) for a in zip(*points))


def corridor(photo,image):
    # Seek the long near-north track between the two bends, omitting
    # construction and intersecting roads. Fit the crest to subpixel precision.
    points=[]
    for n in range(-1090,-519,10):
        x0=-285+.076*(n+500)
        offsets=range(-36,37,4)
        values=[photo(*image(x0+x,n)) for x in offsets]
        peaks=[]
        for j in range(2,len(values)-2):
            a,b,c=values[j-1:j+2]
            contrast=2*b-a-c
            if b<max(a,c) or contrast<1 or b-min(values)<24:
                continue
            dx=offsets[j]+2*(c-a)/contrast
            peaks.append((b-abs(dx)*.88,x0+dx))
        if peaks:
            points.append((max(peaks)[1],n))
    if len(points)<30:
        raise ValueError('Unresolved corridor')
    return points


def geometry(out,angle,arc,overlap,straight=139.818):
    # R03 span between ridges 14 m, radii 593 / 607 m. Solve from the
    # constraint at SLP back to the switch and into the SVAB.
    def line(p,a,d):
        return p[0]+d*math.cos(a),p[1]+d*math.sin(a)
    def bend(p,a,b):
        return line(p,(b+a)*.5,1200*math.sin(.5*(b-a)))
    a=math.pi+angle
    b=a+arc/600.
    c=b-math.pi
    d=c+286.836/600.
    start=line((0,0),a,out)
    middle=bend(start,a,b)
    switch=line(middle,b,949.563-overlap)
    approach=bend(switch,c,d)
    building=line(approach,d,straight)
    return middle,switch,building


def check():
    base=ROOT/'missions/gaganyaan'
    angle=math.radians(json.loads((base/'environment.json').read_bytes())['fields']['rail_yaw']['value'])
    image,enu=displacement(json.loads((ROOT/'assets/earth/shar.json').read_bytes()))
    ground=json.loads((base/'ground.json').read_bytes())['fields']
    end,choice,_,common,*_=ground['rail_segments']['value']
    shift=ground['svab_body']['value'][4]
    def residuals(arc,join,points):
        (x,y),(e,n),_=geometry(join,angle,arc,125.506)
        return [(u-x-(v-y)*(e-x)/(n-y)) for u,v in points]
    for date in DATES:
        photo=band(date,ROOT/'research/local/site')
        old=roof(photo,enu,image(-660,-673))
        far=roof(photo,enu,image(-870,-880))
        new=roof(photo,enu,image(-468,-930))
        points=corridor(photo,image)
        slope=median((b-a)/(l-k) for a,k in points for b,l in points if l-k>300)
        print(date,'old VAB',tuple(round(x,1) for x in old),'other roof',tuple(round(x,1) for x in far),
              'SVAB',tuple(round(x,1) for x in new),
              len(points),'profiles at %.3f deg'%(90-math.degrees(math.atan(slope))))
        for arc in (424.343,434.360):
            candidate=min(range(120,211),key=lambda join:median(map(abs,residuals(arc,join,points))))
            for join in (candidate,end):
                error=median(map(abs,residuals(arc,join,points)))
                coords=geometry(join,angle,arc,125.506)
                off=math.dist(new,coords[2])
                alt=math.dist(new,geometry(join,angle,arc,0)[2])
                print('arc',arc,'last straight',join,'lateral med %.2f, roof %.2f (unadjusted %.2f)'%(error,off,alt),
                      tuple(round(x,1) for x in coords[2]))
        # The building is offset to the left of the vehicle when looking
        # into its open door. The top levels of R05 show both axes.
        entrance=angle+(choice+286.836)/600.
        (x,y)=geometry(end,angle,choice,common)[2]
        centre=x-shift*math.sin(entrance),y+shift*math.cos(entrance)
        cross=median(map(abs,residuals(choice,end,points)))
        print('Selected alignment, projected roof',tuple(round(x,1) for x in centre),
              'residual %.2f m, corridor %.2f m'%(math.dist(new,centre),cross))
        if cross>11 or math.dist(new,centre)>23 or not 85.<90-math.degrees(math.atan(slope))<87.:
            raise ValueError('Review registration before using this route')


if __name__=='__main__':
    check()
