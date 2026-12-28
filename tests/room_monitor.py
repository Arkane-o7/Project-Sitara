"""Look for display atlas spill in actual Unreal crew-seat renders at 16:9."""
from pathlib import Path
import sys
from PIL import Image
import numpy as np


def check(path):
    frame=np.asarray(Image.open(path).convert("RGB")).mean(axis=2)
    h,w=frame.shape
    assert w*9==h*16 and w>=960
    def bright(x1,x2):
        b=frame[round(409*h/765):round(439*h/765),round(x1*w/1360):round(x2*w/1360)]
        return round(float((b>140).mean()),3)
    # Header on the left monitor, between frame and first glyph and
    # between the RX indicator and the bezel. Neither can be solid white.
    edges=bright(329,342),bright(664,675)
    lettering=bright(347,532)
    print(path,w,h,'edge fractions',edges,'lettering',lettering)
    return max(edges)<.48 and .10<lettering<.70


if __name__=='__main__':
    results=[check(Path(name)) for name in sys.argv[1:]]
    assert results and all(results),'lost monitor lettering or colour from adjacent atlas cell'
