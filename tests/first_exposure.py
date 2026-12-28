"""First Pad night inspection. Independently sampled F09 and F20 windows."""
from statistics import median
from pathlib import Path
import sys


def inspect(folder,frame):
    night=frame(folder,28)
    day=frame(folder,29)
    def area(x0,y0,x1,y1):
        pixels=[night(int(x*1280/723),int(y*720/407))
                for x in range(x0,x1) for y in range(y0,y1)]
        return tuple(round(median(ch)) for ch in zip(*pixels))
    table=area(379,318,434,335)
    concrete=area(379,360,449,386)
    perimeter=area(682,295,722,327)
    lit=[]
    for start,end in ((23,58),(658,694)):
        count=sum(min(night(int(x*1280/723),int(y*720/407)))>177
                  for x in range(start,end) for y in range(154,227))
        lit.append(count)
    # Compare the C61 lamp head on the daylight pass. It must not
    # retain its bright night output while the rest of the site is sunlit.
    flash=sum(min(day(round(640+(x-354)*720/464),round(y*720/464)))>=235
              for x in range(535,575) for y in range(219,265))
    print(folder.name,'front',table,'floor',concrete,'edge',perimeter,'banks',lit,'day',flash,flush=True)
    assert 117<table[1]<217 and table[0]>table[2]+17,'Check work lights at pedestal'
    assert table[1]>concrete[1]+15 and concrete[1]>perimeter[1]+25
    assert min(lit)>12,'Lamp arrays missing'
    assert flash<25,'Array still glows in daylight'


if __name__=='__main__':
    from survey import frame
    for name in sys.argv[1:]:
        inspect(Path(name),frame)
