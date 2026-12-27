"""Compare original vehicle optics to local, unshipped film frames and game captures.

Use the saved frame crops from documentation/m1-track.md. The sole lens uses
the Blender carrier sockets. Equal scale in both axes. No per-shot adjustment.
"""
from pathlib import Path
import statistics
import math
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests'))
from profile import read
from mount import sub, dot, cross
from parity import PACK

# Folder, left pane x/y/w/h, visible silhouette L/R/T/B, left edge of core.
# Hand picks on 976 px plates. About 3 to 5 px edge uncertainty.
frames = [
    ('M4','frames4/t023.jpg',(0,0,488,550),(83,389,41,299,401)),
    ('M5','frames5/t008.jpg',(176,68,312,458),(226,426,95,312,435)),
    ('M6','frames6/t029.jpg',(192,76,294,432),(247,438,106,312,440)),
]


def norm(v):
    return tuple(x/math.hypot(*v) for x in v)


def convex(pts):
    def chain(stream):
        buf=[]
        for p in stream:
            while len(buf)>1:
                a,b=buf[-2:]
                if (b[0]-a[0])*(p[1]-a[1]) > (b[1]-a[1])*(p[0]-a[0]):
                    break
                buf.pop()
            buf.append(p)
        return buf[:-1]
    ordered=sorted(set(pts))
    return chain(ordered)+chain(reversed(ordered))


def compare(path, output):
    groups=read(path)
    p=PACK['CY']['sockets']
    eye,look,top=[p['west'+k] for k in ['Eye','Look','Up']]
    aim=norm(sub(look,eye))
    right=norm(cross(aim,sub(top,eye)))
    above=cross(right,aim)
    for label,file,crop,measured in frames:
        x,y,w,h=crop
        focal=.5*h/math.tan(math.radians(23))
        def project(keys):
            for k in keys:
                for v in groups[k]:
                    d=sub(v,eye)
                    z=dot(d,aim)
                    if z>.03:
                        yield w*.5+focal*dot(d,right)/z,h*.5-focal*dot(d,above)/z
        ring=convex(project([('HS.1','crown'),('HS.1','shell')]))
        u,v=zip(*ring)
        wall=min(u for u,v in project([('CY','shell'),('CY','skin'),('LC','shell')]) if 0<v<h)
        found=[min(u),max(u),min(v),max(v),wall]
        delta=[a+shift-b for a,b,shift in zip(found,measured,(x,x,y,y,x))]
        errors=list(map(abs,delta))
        span=max(measured[1]-measured[0],measured[3]-measured[2])
        print(path.name,label,'predicted',*(round(a,1) for a in found),
              'delta',*(round(a,1) for a in delta),
              'median / worst, % span',round(statistics.median(errors)*100/span,2),round(max(errors)*100/span,2))
        if 'low' in path.name:
            continue
        ref=ROOT/'research/local/track'/file
        if not ref.is_file():
            continue
        line='polyline '+' '.join('%.2f,%.2f'%a for a in ring+ring[:1])
        mark=['-stroke','#00ffceb8','-strokewidth','1.5','-fill','none','-draw',line]
        sources=[['(',str(ref),'-crop',f'{w}x{h}+{x}+{y}','+repage',*mark,')']]
        for shot in (ROOT/'artifacts/ue/track/track-07.png',output/'reg-track/gpu-07.png'):
            if shot.is_file():
                sources.append(['(',str(shot),'-resize',f'x{h}','-gravity','center',
                                '-crop',f'{w}x{h}+0+0','+repage',*mark,')'])
        subprocess.run(['magick',*sum(sources,[]),'+append',output/(label+'.jpg')],check=True)


if __name__=='__main__':
    out=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'artifacts/track'
    out.mkdir(exist_ok=True,parents=True)
    for filename in ['vehicle.glb','vehicle-low.glb']:
        compare(ROOT/'build/assets'/filename,out)
