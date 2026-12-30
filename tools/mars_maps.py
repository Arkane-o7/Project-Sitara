"""Bake registered Viking colour and MOLA topography outside Git."""
from pathlib import Path
import argparse
import hashlib
import struct
import subprocess
import zlib

from quiet import defer_heavy_job
from storage import ROOT,check_space

VIKING='https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/image/mars/Mars.tif'
MOLA='https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg016/megt90n000eb.img'
SOURCE={
    'sitara-mars.tif':(VIKING,'fb094158273b465ba4c017be9d13e266a86921f3aa7ac0eb99d6943e0f3e5f47'),
    'megt90n000eb.img':(MOLA,'d18d9b9ab8c5516d02e157dd2cde0f1d0d160c21940e953ba22391269a545e7b')}
SHAPES={'-low':1440,'':5760}
FILES={'mars.jpg','mars-low.bin','mars.bin'}
# (0,0), Olympus Mons, Hellas, Valles Marineris, Utopia region.
SITES=[(0,0),(-133,18),(72,-42),(-78,-8),(91,15)]
EXPECTED={1440:(8490,30120,3398,6891,6330),5760:(8456,29247,3499,6946,6335)}


def sources(cache):
    cache.mkdir(parents=True,exist_ok=True)
    for name,(url,want) in SOURCE.items():
        target=cache/name
        part=target if target.is_file() else target.with_suffix('.partial')
        if part!=target:
            subprocess.run(['curl','--proto','=https','--proto-redir','=https','-fsSL','--retry','2',
                            '--connect-timeout','20','--max-time','960',url,'-o',str(part)],check=True)
        if hashlib.sha256(part.read_bytes()).hexdigest()!=want:
            raise ValueError('Review changed data for '+name)
        if part!=target:
            part.replace(target)
        yield target


def prepare(folder,cache=ROOT/'assets/cache'):
    defer_heavy_job()
    from PIL import Image,ImageChops
    check_space(folder,extra=42000000 if all((cache/f).exists() for f in SOURCE) else 80000000)
    color,dem=sources(cache)
    folder.mkdir(parents=True,exist_ok=True)
    with Image.open(color) as rgb:
        assert rgb.size==(1440,720) and rgb.mode=='RGB'
        rgb.save(folder/'mars.jpg',quality=96,subsampling=0)
    # NASA PDS MGS MEGDR. Big-endian signed metres above the areoid,
    # longitude increasing east from 0. Put longitude zero in the middle.
    raster=Image.frombytes('I',(5760,2880),dem.read_bytes(),'raw','I;16BS')
    assert raster.getextrema()==(-8177,21171)
    full=ImageChops.offset(raster,2880,0).point(lambda i:i+10000)
    for suffix,w in SHAPES.items():
        tier=full if w==5760 else full.resize((w,w//2),Image.Resampling.LANCZOS)
        data=tier.convert('I;16').tobytes()
        header=struct.pack('<4sHH',b'MOLA',w,w//2)
        target=folder/('mars'+suffix+'.bin')
        target.write_bytes(header+zlib.compress(data,5))
        print(target.name,len(data),hashlib.sha256(data).hexdigest())
    check(folder)


def pixels(width):
    for lon,lat in SITES:
        yield (lon+180)*width//360,(90-lat)*width//360


def check(folder):
    from PIL import Image
    with Image.open(folder/'mars.jpg') as im:
        if im.mode!='RGB' or im.size!=(1440,720):
            raise ValueError('Wrong Viking colour map')
        for xy,want in zip(pixels(1440),(112,193,192,130,139)):
            if abs(im.getpixel(xy)[0]-want)>12:
                raise ValueError('Unexpected Viking map registration')
    for suffix,w in SHAPES.items():
        name='mars'+suffix+'.bin'
        raw=(folder/name).read_bytes()
        if raw[:8]!=struct.pack('<4sHH',b'MOLA',w,w//2):
            raise ValueError('Wrong MOLA header in '+name)
        stream=zlib.decompressobj()
        data=stream.decompress(raw[8:],w*w+1)
        if not stream.eof or stream.unused_data or len(data)!=w*w:
            raise ValueError('Unexpected length in '+name)
        for (i,j),want in zip(pixels(w),EXPECTED[w]):
            if abs(struct.unpack_from('<H',data,2*(j*w+i))[0]-want)>2:
                raise ValueError('Wrong MOLA registration in '+name)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--cache',type=Path,default=ROOT/'assets/cache')
    cli.add_argument('--folder',type=Path,default=ROOT/'build/web-data')
    args=cli.parse_args()
    prepare(args.folder,args.cache)
