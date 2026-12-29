"""Independent reference check of PackBits and the RMS reduction of NASA A06."""
from pathlib import Path
import hashlib
import subprocess
import sys
import numpy as np

root=Path(__file__).resolve().parents[1]
cache=Path(sys.argv[1]) if len(sys.argv)>1 else root/'assets/cache'
data=root/'build/web-data'
source=cache/'BlackMarble_2016_3km_gray.jpg'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='3fbc8aae3529dc1ebfcf3aa9361bd3dfc11d19950a6af6d8ed2df61bd8b0134d'


def unpack(name):
    result=bytearray()
    with (data/name).open('rb') as f:
        while record:=f.read(1):
            n=int.from_bytes(record,'big',signed=True)
            assert n!=-128
            result.extend(f.read(n+1) if n>=0 else f.read(1)*(1-n))
    return np.frombuffer(result,dtype=np.uint8)


high=unpack('night-world.bin').reshape(3375,6750)
low=unpack('night-world-low.bin').reshape(1688,3375)
with subprocess.Popen(['djpeg','-grayscale','-dct','int',source],stdout=subprocess.PIPE) as child:
    stream=child.stdout
    assert stream.readline()==b'P5\n' and stream.readline()==b'13500 6750\n'
    assert stream.readline()==b'255\n'
    for y in range(0,6750,32):
        rows=min(32,6750-y)
        chunk=np.frombuffer(stream.read(13500*rows),dtype=np.uint8).reshape(rows,13500)
        for size,grid in ((2,high),(4,low)):
            pixels=chunk
            if rows%size:
                pixels=np.vstack((pixels,pixels[-2:]))
            blocks=pixels.astype(np.float64).reshape(len(pixels)//size,size,13500//size,size)
            rms=np.sqrt(np.mean(blocks**2,axis=(1,3)))
            saved=grid[y//size:y//size+len(rms)]
            assert np.max(np.abs(saved-rms))<=.5
            assert (saved[rms==0]==0).all()
    assert not stream.read() and child.wait()==0
print('Checked every emission sample against full-resolution A06. Both tiers within half a code value.')
