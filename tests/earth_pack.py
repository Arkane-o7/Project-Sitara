"""Check the actual non-colour data handed to both rendering engines."""
from pathlib import Path
from statistics import mean
import subprocess

root=Path(__file__).resolve().parents[1]
a,b=root/'build/web-data',root/'build/ue-maps'
for name in ('T_Mist.png','T_Weather.png','region.jpg','shar.jpg'):
    assert (a/name).read_bytes()==(b/name).read_bytes(),name

def pixels(*args):
    return subprocess.check_output(['magick',*args,'-depth','8','rgb:-'])

mist=pixels(a/'T_Mist.png')[::3]
assert len(mist)==512*512
# Cell 14 is emission falloff. Even 2% alpha in the corners is visible
# against unlit ground when multiple incandescent cards overlap.
for y in range(128):
    for x in range(128):
        r2=((x-63.5)**2+(y-63.5)**2)/4096
        v=mist[(384+y)*512+256+x]
        if r2>=1:
            assert v==0,('Outside glow',x,y,v)
        elif r2<.01:
            assert v>225
print('Glow has a bright centre and transparent perimeter')
weather=pixels(a/'T_Weather.png')
assert len(weather)==2048*1024*3
source=pixels(root/'assets/cache/cloud_combined_2048.jpg')
assert weather[1::3]==source[::3]
noise=(b/'clouds.bin').read_bytes()
assert weather[2::3]==b''.join(noise[j*2048:(j+1)*2048] for j in reversed(range(1024)))
cities=pixels(root/'assets/cache/BlackMarble_2016_01deg_gray.jpg','-resize','2048x1024!','-colorspace','Gray')
assert weather[::3]==cities[::3]
print('Cities, historical cloud and north-up detail means',*(round(mean(weather[c::3]),3) for c in range(3)))
assert len(pixels(a/'region.jpg'))==1500*1500*3
assert not (a/'clouds.bin').exists() and not (a/'BlackMarble_2016_01deg_gray.jpg').exists()
