"""Compare rendered glazing to measured edges on the G120 installation photo.

Coordinates in pixels at the original 618 by 480. Calibrated to the
entrance and frame. The checks are fit residuals on one camera, not a
second survey. The photo stays outside version control.
"""
from pathlib import Path
import statistics
import sys

from PIL import Image

# Three spans at six rows, two heights at three columns. Transitions
# measured at 146/255 luma in the PDF image. Exclude thin chrome glints.
ROWS={
    64:(193,222,243,402,424,458),118:(196,224,246,398,420,453),
    146:(199,226,247,396,419,449),192:(202,228,250,393,415,443),
    226:(205,231,251,391,412,439),251:(207,232,252,389,410,437)
}
COLS={213:(50,160,181,266),320:(52,161,181,268),430:(50,160,182,269)}
SPAN=ROWS[64][-1]-ROWS[64][0]


def edges(line,low,high,scale):
    result=[]
    start=None
    for i,value in enumerate(line+[0]):
        if value>=140:
            if start is None:
                start=i
        elif start is not None:
            if i-start>=13*scale and start>low*scale and i<high*scale:
                result.extend((start/scale,i/scale))
            start=None
    return result


def inspect(path):
    with Image.open(path) as raw:
        picture=raw.convert('L')
    w,h=picture.size
    assert (w,h)==(1236,960)
    pixels=picture.load()
    errors=[]
    for axis,table in [('row',ROWS),('column',COLS)]:
        for coord,expected in table.items():
            if axis=='row':
                found=edges([pixels[x,2*coord] for x in range(w)],168,467,2)
            else:
                found=edges([pixels[2*coord,y] for y in range(h)],39,275,2)
            assert len(found)==len(expected),(path,axis,coord,found)
            errors.extend((abs(a-b),axis,coord,a,b) for a,b in zip(found,expected))
    peak=max(errors)
    mid=statistics.median(e[0] for e in errors)
    print(path.name,len(errors),'edges, median %.2f px (%.2f%%), worst'%(
          mid,100*mid/SPAN),peak,'(%.2f%%)'%(100*peak[0]/SPAN))
    return mid<=.01*SPAN and peak[0]<=.02*SPAN


def native(folder):
    # The real walk looks directly ahead with a different aspect ratio and
    # horizontal angle. Compare the opening topology and the actual import.
    with Image.open(folder/'route-01.png') as raw:
        picture=raw.convert('L')
    w,h=picture.size
    assert (w,h)==(1280,720)
    pixels=picture.load()
    for fraction in (.485,.67):
        row=round(fraction*h)
        spans=edges([pixels[x,row] for x in range(w)],w*.34,w*.66,1)
        assert len(spans)==6,(folder,row,spans)
        l,m,r=(spans[i+1]-spans[i] for i in (0,2,4))
        assert abs(l-r)<=3 and .17<l/m<.23 and .11<m/w<.13
        assert abs(spans[2]+spans[3]-w)<=2
        print(folder.name,row,'visible widths',l,m,r)
    log=(folder/'probe.log').read_text(errors='replace')
    assert 'SITARA car panes 72 faces, opacity 0.1250' in log and 'SITARA route complete' in log


if __name__=='__main__':
    root=Path(sys.argv[1])
    assert all([inspect(root/(tag+'-doorway.png')) for tag in ('gpu','gl')])
    for capture in sys.argv[2:]:
        native(Path(capture))
