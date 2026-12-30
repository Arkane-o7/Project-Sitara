"""Build the two workshop lunar terrain tiers from NASA SVS X10, outside Git."""
from pathlib import Path
import argparse
import hashlib
import shutil
import struct
import subprocess
import zlib

from quiet import defer_heavy_job
from storage import ROOT,check_space

BASE='https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/'
SOURCE={
    'lroc_color_2k.jpg':'f7130a1822681fa7512d7dcfd40db8c10b9ba4f06777910348698260ed7a2170',
    'lroc_color_16bit_srgb_4k.tif':'9731fa8af425b6c2f88f277ecca82bf8c603f3743894f64ed7b25c5bfefa22ff',
    'ldem_64_uint.tif':'0f40bce8b42864deddb6943a38474879e691d5b20647aa5e54c2612b23106499',
    'ldem_16_uint.tif':'45a2b32d56e81ed30db07fead8abc842b249b6511219d9ca2c53f81bc2dc5d62',
}
SHAPES={'-low':2048,'':4096}
# Fixed locations distinguish the highland approach from the global pack.
CHECKS={'moon.bin':(19927,18565,18401,23506,19285),
        'moon-low.bin':(19976,18566,18102,23480,19340),
        'moon-approach.bin':(24168,27340,28207,21693,31205),
        'moon-low-approach.bin':(24229,27315,28062,21710,31256)}
FILES={'moon'+suffix+ext for suffix in SHAPES for ext in ('.jpg','.bin','-approach.bin')}


def sources(cache):
    cache.mkdir(parents=True,exist_ok=True)
    for name,want in SOURCE.items():
        target=cache/name
        part=target if target.is_file() else target.with_suffix('.partial')
        if part!=target:
            check_space(cache,extra=540000000 if name.startswith('ldem_64') else 100000000)
            subprocess.run(['curl','--proto','=https','-fsSL','--retry','3',BASE+name,
                            '-o',str(part)],check=True)
        with part.open('rb') as f:
            sha=hashlib.sha256()
            for block in iter(lambda:f.read(1024**2),b''):
                sha.update(block)
        if sha.hexdigest()!=want:
            raise ValueError('Unexpected Moon data, check X10 before updating '+name)
        if part!=target:
            part.replace(target)
        yield target


def prepare(folder,cache=ROOT/'assets/cache'):
    defer_heavy_job()
    from PIL import Image
    missing=sum(size for name,size in zip(SOURCE,(500000,62000000,531000000,34000000)) if not (cache/name).exists())
    check_space(folder,extra=missing+46000000)
    low,high,local,dem=sources(cache)
    folder.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(low,folder/'moon-low.jpg')
    with Image.open(high) as color:
        assert color.mode=='RGB' and color.size==(4096,2048)
        color.save(folder/'moon.jpg',quality=94,subsampling=0)
    with Image.open(dem) as raster:
        assert raster.mode=='I;16' and raster.size==(5760,2880)
        full=raster.convert('I')
    crop=approach(local)
    for suffix,width in SHAPES.items():
        # Sample centres, north first, 0 E in the middle. Keep the native
        # 0.5 metre units and 1727400 metre offset in two little-endian bytes.
        height=width//2
        tier=full.resize((width,height),Image.Resampling.LANCZOS)
        lo,hi=tier.getextrema()
        assert 0<lo<10000 and 30000<hi<55000
        for name,image in [('',tier),('-approach',crop.resize((width,height),Image.Resampling.LANCZOS))]:
            data=image.convert('I;16').tobytes()
            assert struct.unpack_from('<H',data)[0]==image.getpixel((0,0))
            header=struct.pack('<4sHH',b'LOLA',width,height)
            target=folder/('moon'+suffix+name+'.bin')
            target.write_bytes(header+zlib.compress(data,5))
            lo,hi=image.getextrema()
            print(target.name,lo/2-10000,hi/2-10000,'metres',hashlib.sha256(data).hexdigest())
    check(folder)


def approach(source):
    """Read only the 174 to 238 E, 11 N to 21 S rectangle of the verified TIFF."""
    from PIL import Image
    # X10 uncompressed, one little-endian 23040-pixel strip per row.
    # Cross the antimeridian by joining the last six degrees to the first 58.
    rows=[]
    with source.open('rb') as f:
        if f.read(4)!=b'II*\0':
            raise ValueError('Unexpected elevation byte order')
        f.seek(struct.unpack('<I',f.read(4))[0])
        count=struct.unpack('<H',f.read(2))[0]
        entries=[struct.unpack('<HHII',f.read(12)) for _ in range(count)]
        fields={key:value for key,_,_,value in entries}
        assert [fields[i] for i in (256,257,258,259,274,277,278)]==[23040,11520,16,1,1,1,1]
        f.seek(fields[273])
        offsets=struct.unpack('<11520I',f.read(11520*4))
        for i in range(79*64,111*64):
            f.seek(offsets[i])
            row=f.read(23040*2)
            rows.append(row[-6*128:]+row[:58*128])
    return Image.frombytes('I;16',(4096,2048),b''.join(rows)).convert('I')


def check(folder):
    from PIL import Image
    for suffix,width in SHAPES.items():
        with Image.open(folder/('moon'+suffix+'.jpg')) as im:
            if im.mode!='RGB' or im.size!=(width,width//2):
                raise ValueError('Unexpected LROC texture')
            im.verify()
        for name in ('','-approach'):
            validate_grid(folder/('moon'+suffix+name+'.bin'),width)


def validate_grid(filename,width):
    raw=filename.read_bytes()
    header=struct.pack('<4sHH',b'LOLA',width,width//2)
    if raw[:8]!=header:
        raise ValueError('Unexpected LOLA elevation grid')
    stream=zlib.decompressobj()
    samples=stream.decompress(raw[8:],width*width+1)
    if not stream.eof or stream.unused_data or len(samples)!=width*width:
        raise ValueError('Incorrect LOLA grid length')
    for (i,j),datum in zip([(0,0),(8,4),(11,6),(2,2),(6,6)],CHECKS[filename.name]):
        k=2*((j*width//16)*width+i*width//16)
        if abs(struct.unpack_from('<H',samples,k)[0]-datum)>2:
            raise ValueError('Wrong terrain registration in '+filename.name)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=ROOT/'assets/cache')
    parser.add_argument('--folder',type=Path,default=ROOT/'build/web-data')
    args=parser.parse_args()
    prepare(args.folder,args.cache)
