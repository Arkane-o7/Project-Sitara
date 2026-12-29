"""Flight-space visual checks at measured screen patches on the recorded mount sequence."""
from pathlib import Path
from statistics import mean
import subprocess
import sys


def sample(path,index,x,y,w,h):
    name=f"{index:02}" if isinstance(index,int) else index
    out=subprocess.check_output(["magick",path/f"gpu-{name}.png","-crop",
         f"{w}x{h}+{x}+{y}","+repage","-depth","8","rgb:-"])
    assert len(out)==3*w*h
    return mean(out)


def check(path):
    # The old 42 km flat plane cut through the sky near (480,625).
    step=abs(sample(path,2,446,600,20,52)-sample(path,2,508,600,20,52))
    # Away from the Sun and Earth the view used to include an opaque magenta shell.
    space=sample(path,23,940,400,190,145)
    # At T+135.95 the registered pedestal places the west crown in direct
    # Sun. Preserve the original shadow check with the same camera, pose
    # and bounds but a light rotated back through the rail angle.
    lit=sample(path,7,570,180,120,80)
    shade=sample(path,'07-reference',570,180,120,80)
    restored=sample(path,'07-restored',570,180,120,80)
    print('Plane discontinuity, empty sky, registered, shaded and restored crown means',
          *(round(n,2) for n in (step,space,lit,shade,restored)))
    assert step<8 and space<5 and 12<shade<92
    assert 140<lit<235 and lit-shade>90 and abs(lit-restored)<1
    for backend in ('gpu','gl'):
        survey=path.parent/'reg-survey'/backend/'survey-02.png'
        rgb=subprocess.check_output(["magick",survey,"-depth","8","rgb:-"])
        flecks=0
        for y in range(398,670):
            for x in range(307,783):
                rr=(x-545)**2+(y-637)**2
                if not 44**2<rr<238**2:
                    continue
                i=3*(y*1280+x)
                if rgb[i+1]>max(55,rgb[i]+11):
                    flecks+=1
        print(backend,'bright green pixels beyond the floodlights',flecks)
        assert flecks<350
    for index in (4,15,17):
        # Smooth sunward patch of the Low/GL shoulder. Sparse near-black
        # triangles came from the nearest-depth comparison at oblique angles.
        filename="gl-15-clear.png" if index==15 else f"gl-{index:02}.png"
        rgb=subprocess.check_output(["magick",path/filename,"-crop",
            "640x108+342+38","+repage","-depth","8","rgb:-"])
        dark=sum(a+b+c<114 for a,b,c in zip(rgb[::3],rgb[1::3],rgb[2::3]))
        # The detached stage now rolls out of sunlight. Retain the
        # original absolute test in sunlight. Also test both lit and
        # dark skin for abrupt shadow jumps. The extra clean capture lets us
        # test beneath the time and Systems controls too.
        values=[a+b+c for a,b,c in zip(rgb[::3],rgb[1::3],rgb[2::3])]
        edges=sum(abs(values[y*640+x]-values[y*640+x-3])>65
                  for y in range(108) for x in range(3,640))
        print('Low, shell patch',index,'dark pixels',dark,'abrupt changes',edges)
        if index==4:
            assert dark<80
        assert edges<80


if __name__=='__main__':
    for path in sys.argv[1:]:
        check(Path(path))
