"""Reserve the centre of the completed transfer for the open helmets."""
import sys
from pathlib import Path
from PIL import Image

for directory in sys.argv[1:]:
    file=Path(directory)/'title-69.png'
    frame=Image.open(file).convert('RGB')
    w,h=frame.size
    # FGrid normalizes an inset 1152 x 624 area. A continuous white
    # suit occupies the left third here, formerly behind a dark panel.
    k=min(w/1224,h/692)
    x,y=(w-1152*k)*.5,(h-624*k)*.5
    def patch(a,b,c,d):
        bounds=(int(x+a*k),int(y+b*k),int(x+c*k),int(y+d*k))
        return list(frame.crop(bounds).getdata())
    fabric=patch(202,214,306,349)
    exposed=sum(min(p)>120 and max(p)-min(p)<72 for p in fabric)/len(fabric)
    print(file,round(exposed,3),'bright uniform fraction')
    assert exposed>.10, 'Left seat obscured'
    for i in range(6):
        text=patch(20+186*i,490,178+186*i,562)
        assert sum(min(p)>118 for p in text)>35, ('Meter hidden',i)
        assert sum(max(p)<95 for p in text)>.60*len(text), ('Meter contrast',i)
