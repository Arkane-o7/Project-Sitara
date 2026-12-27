"""Match left-pane ejection origins without assuming that broadcast time equals mission time."""
from pathlib import Path
from statistics import median
import math
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests'))
import parity
from parity import add,sub,rotate,PACK
from portable import PILOT
from mount import dot,cross
from compare_mount import frames,norm

# In each unscaled crop, foremost middle plume origin and when resolved,
# the aft middle plume origin. Uncertain by at least 4-12 px from glare.
# Matching at the observed y removes one constraint. It cannot verify time.
points={
    'M4':[(47,243,224),(48,234,288,359,188),(49,218,375,352,204),(50,212,458,337,226)],
    'M5':[(12,144,205,226,146),(13,136,286,222,156)],
    'M6':[(30,181,55),(31,169,111,236,101),(32,151,175,224,128),
          (33,138,242,214,150),(34,124,322,206,167),(35,113,387,199,183)],
}


def project(f,w,h):
    part=f['parts'][0]
    s=PACK['CY']['sockets']
    eye=s['westEye']
    forward=norm(sub(s['westLook'],eye))
    right=norm(cross(forward,sub(s['westUp'],eye)))
    up=cross(right,forward)
    k=h*.5/math.tan(math.radians(23))
    def pixel(j):
        local=sub(PACK['HS.1']['sockets']['eject'+str(j)],part['station'])
        delta=add(sub(part['r'],f['r']),rotate(part['q'],local))
        p=sub(add(f['com'],rotate(f['q'],delta,True)),eye)
        return [w*.5+k*dot(p,right)/dot(p,forward),h*.5-k*dot(p,up)/dot(p,forward)]
    return [*pixel(1),*pixel(4)]


def sample(series,y):
    for i,(a,b) in enumerate(zip(series,series[1:])):
        if a[1]<=y<=b[1] and b[1]>a[1]:
            weight=(y-a[1])/(b[1]-a[1])
            return (i+weight)/20,[x+weight*(z-x) for x,z in zip(a,b)]
    return None


def main():
    parity.TICKS=list(range(3920,3971))
    samples=[s for s,_ in parity.reference(PILOT)]
    output=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'artifacts/kick'
    output.mkdir(exist_ok=True,parents=True)
    for label,src,crop,head in frames:
        x,y,w,h=crop
        series=[project(s,w,h) for s in samples]
        span=max(head[1]-head[0],head[3]-head[2])
        errors=[]
        for n,*observed in points[label]:
            found=sample(series,observed[1])
            if not found:
                print(label,n,'missed row',observed[1])
                continue
            age,actual=found
            delta=[a-b for a,b in zip(actual,observed)]
            errors.append(abs(delta[0]))
            if len(delta)==4:
                errors.append(math.hypot(*delta[2:]))
            print(label,n,'crossing s',round(age,3),'error px',*(round(e,1) for e in delta))
            photo=ROOT/'research/local/track'/Path(src).with_name(f't{n:03}.jpg')
            if not photo.is_file():
                continue
            marks=[]
            for colour,pts in [('#45fff5',actual),('#fe5091',observed)]:
                marks.extend(['-stroke',colour,'-fill','none','-strokewidth','1.5'])
                for a,b in zip(pts[::2],pts[1::2]):
                    marks.extend(['-draw',f'circle {a},{b} {a+6},{b}'])
            subprocess.run(['magick',photo,'-crop',f'{w}x{h}+{x}+{y}','+repage',*marks,
                            output/f'{label}-{n}.jpg'],check=True)
        if errors:
            print(label,len(errors),'residuals median/max % crown',round(100*median(errors)/span,2),
                  round(100*max(errors)/span,2))


if __name__=='__main__':
    main()
