"""Independent camera projection and night-side landmarks across actual clients."""
from pathlib import Path
from math import sin,cos,radians,tan,sqrt
import sys
import json
import statistics
from PIL import Image
# Point labels from Natural Earth populated places simple 5.1.2, A24.
# Pixel coincidence tests broad geographic orientation, not city boundaries.
PLACES={
    'Thiruvananthapuram': (8.501930,76.948075),
    'Kochi': (10.016953,76.221970),
    'Colombo': (6.931966,79.857751),
    'Madurai': (9.921972,78.118081),
    'Hyderabad': (17.401929,78.478008),
    'Pune': (18.531963,73.848058),
    'Nagpur': (21.171906,79.088048),
    'Chennai': (13.091934,80.278053),
    'Bengaluru': (12.971941,77.558064),
    'Mumbai': (19.018936,72.855043)
}


def measure(path, age=0):
    frame=Image.open(path).convert('RGB')
    w,h=frame.size
    portrait=w<h
    focal=h*.5/tan(radians(36 if portrait else 18))
    x,y=(w*.585,h*.23) if portrait else (w*.777,h*.53)
    radius=min(h*.25,w*.592) if portrait else min(w*.354,h*.684)
    distance=sqrt(1+(focal/radius)**2)
    lon=radians(94)+sin(age*.018)*.12
    lat=radians(14)
    roll=.22
    def project(phi,lam):
        d=radians(lam)-lon
        b=radians(phi)
        a=focal/(distance-sin(b)*sin(lat)-cos(b)*cos(lat)*cos(d))
        east=a*cos(b)*sin(d)
        north=a*(sin(b)*cos(lat)-cos(b)*sin(lat)*cos(d))
        return x+cos(roll)*east+sin(roll)*north,y+sin(roll)*east-cos(roll)*north
    # Bright warm pixels. No geographical fitting, registration or warping.
    img=frame.load()
    errors=[]
    for name,(phi,lam) in PLACES.items():
        u,v=project(phi,lam)
        d=round(max(6,.014*h))
        warm=[]
        for row in range(round(v)-d,round(v)+d+1):
            for col in range(round(u)-d,round(u)+d+1):
                r,g,b=img[col,row]
                if r>63 and r>b*1.45 and g>b*1.13:
                    warm.append(((col+.5-u)**2+(row+.5-v)**2)**.5)
        errors.append(min(warm,default=99.))
    count=sum(e<max(3,h*.004) for e in errors)
    print(path.name,w,h,count,'of',len(errors),'median',round(statistics.median(errors),3),
          'px, distances',*[round(e,1) for e in errors])
    assert count>=8,(path,count)
    return errors


def desktop(path):
    title=Image.open(path)
    w,h=title.size
    scale=min(w/1190,h/720)
    # Regression for the initially blank engine font and inherited F1 wireframe.
    box=(.085*w,.49*h-103*scale,.085*w+403*scale,.49*h-23*scale)
    word=title.crop(tuple(round(x) for x in box)).convert('L').histogram()
    assert sum(word[178:])>2400*scale*scale
    after=path.with_name('title-05.png')
    elapsed=json.loads(after.with_suffix('.json').read_text())['elapsed']
    measure(after,elapsed)
    pad=Image.open(path.with_name('title-09.png')).convert('RGB')
    sample=pad.crop((int(w*.66),int(h*.14),int(w*.87),int(h*.40))).resize((1,1)).getpixel((0,0))
    assert sample[2]>55 and sample[2]>sample[0]*1.55,sample
    print('Wordmark, Earth after help and lit pad behind the HUD checked')


if __name__=='__main__':
    for path in sys.argv[1:]:
        file=Path(path)
        native=file.name=='title-00.png'
        age=json.loads(file.with_suffix('.json').read_text())['elapsed'] if native else 0.
        measure(file,age)
        if native:desktop(file)
