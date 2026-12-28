"""G49 display-space medians. This is a look comparison, not a light meter."""
from pathlib import Path
from statistics import median
import sys
from PIL import Image
import numpy as np


# Rectangles chosen in the 631x420 reference before changing the lighting.
# Ignore individual workstations, plate content and people inside the room.
BANDS={
    'ceiling':((95,10,518,136),101),
    'left':((89,157,166,216),85),
    'right':((472,167,529,221),102),
    'projector surround':((225,205,397,225),90),
    'aisle':((178,233,422,240),81),
}
# Ceiling x and y centres on the G49 source image.
LIGHTS=[(260,59),(360,62),(272,94),(349,97),(280,111),(342,112),
        (285,127),(339,127),(289,138),(331,139)]


def inspect(file,check=True):
    with Image.open(file) as image:
        assert abs(image.width/image.height-631/420)<.01, image.size
        rgb=np.array(image.convert('RGB').resize((631,420))).astype(float)
    luma=rgb[:,:,0]*.2126+rgb[:,:,1]*.7152+rgb[:,:,2]*.0722
    errs=[]
    for band,(region,expected) in BANDS.items():
        x,y,r,b=region
        area=luma[y:b,x:r]
        meas=float(np.median(area))
        errs.append(abs(meas-expected))
        print(band,round(meas,1),'reference',expected,'P90-P10',round(float(np.percentile(area,90)-np.percentile(area,10)),1))
    roof=np.median(rgb[10:136,95:518],axis=(0,1))
    yy,xx=np.nonzero(luma[:151,:]>200)
    gaps=[float(np.min(np.hypot(xx-x,yy-y))) for x,y in LIGHTS]
    print('Median and largest luminance error',round(median(errs),1),round(max(errs),1),
          'lamp miss px',round(max(gaps),2),'ceiling RGB',np.round(roof).astype(int))
    if check:
        assert median(errs)<=12 and max(errs)<=19,errs
        assert np.ptp(roof)<15,roof
        assert max(gaps)<6.0,gaps
        assert all(np.percentile(luma[167:221,x:r],90)-np.percentile(luma[167:221,x:r],10)>16
                   for x,r in [(89,166),(472,529)]),'Flat wall return'


if __name__=='__main__':
    for arg in sys.argv[1:]:
        print(arg)
        inspect(Path(arg))
