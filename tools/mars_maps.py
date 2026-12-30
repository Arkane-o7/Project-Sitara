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
RADII='https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg016/megr90n000eb.img'
MOSAIC='https://planetarymaps.usgs.gov/mosaic/Mars_Viking_ClrMosaic_global_925m.tif'
MOSAIC_FILE='Mars_Viking_ClrMosaic_global_925m.tif'
SOURCE={
    'megr90n000eb.img':(RADII,'976cb28c7a6561d1c3f7b4281e035e0c1dd02d387375e4a4aba5010b7064a8d0'),
    'sitara-mars.tif':(VIKING,'fb094158273b465ba4c017be9d13e266a86921f3aa7ac0eb99d6943e0f3e5f47'),
    'megt90n000eb.img':(MOLA,'d18d9b9ab8c5516d02e157dd2cde0f1d0d160c21940e953ba22391269a545e7b'),
    MOSAIC_FILE:(MOSAIC,'5b3c6bea36cec0ec65b9ce5927db6b1c555c5fae60a227c774f9fcaecdf5bb33')}
SHAPES={'-low':1440,'':5760}
FILES={'mars-high.jpg','mars.jpg','mars-low.bin','mars.bin','mars-datum.bin'}
# (0,0), Olympus Mons, Hellas, Valles Marineris, Utopia region.
SITES=[(0,0),(-133,18),(72,-42),(-78,-8),(91,15)]
EXPECTED={1440:(8490,30120,3398,6891,6330),5760:(8456,29247,3499,6946,6335)}


def sources(cache):
    cache.mkdir(parents=True,exist_ok=True)
    for name,(url,want) in SOURCE.items():
        target=cache/name
        part=target if target.is_file() else target.with_suffix('.partial')
        if part!=target:
            options=[]
            if name==MOSAIC_FILE:
                check_space(cache,extra=800000000)
                options=['--continue-at','-','--max-filesize','797888177']
            subprocess.run(['curl','--proto','=https','--proto-redir','=https','-fsSL','--retry','2',
                            '--connect-timeout','20','--max-time','4500' if options else '960',
                            *options,url,'-o',str(part)],check=True)
        sha=hashlib.sha256()
        with part.open('rb') as f:
            for block in iter(lambda:f.read(1024**2),b''):
                sha.update(block)
        if sha.hexdigest()!=want:
            raise ValueError('Review changed data for '+name)
        if part!=target:
            part.replace(target)
        yield target


def viking_photo(path,width):
    """Read the checksum-pinned USGS TIFF in small overlapping latitude bands."""
    from PIL import Image
    w,h=23059,11530
    # Little-endian, planar RGB, uncompressed with one row per strip.
    # Validate fixed strip positions without changing PIL's size limits.
    with path.open('rb') as f:
        prefix=f.read(277367)
        if prefix[:4]!=b'II*\x00' or path.stat().st_size!=len(prefix)+3*w*h:
            raise ValueError('Wrong Viking file layout')
        starts=struct.unpack_from('<34590I',prefix,138584)
        if any(p!=len(prefix)+i*w for i,p in enumerate(starts)):
            raise ValueError('Unexpected Viking scanline offset')
        size=(width,width//2)
        scale=h/size[1]
        margin=int(3*scale)+2
        channels=[]
        for plane in range(3):
            out=Image.new('L',size)
            for row in range(0,size[1],64):
                end=min(row+64,size[1])
                begin=max(0,int(row*scale)-margin)
                finish=min(h,int(end*scale)+margin)
                f.seek(starts[plane*h+begin])
                band=Image.frombytes('L',(w,finish-begin),f.read(w*(finish-begin)))
                rect=(0,row*scale-begin,w,min(end*scale,finish)-begin)
                out.paste(band.resize((width,end-row),Image.Resampling.LANCZOS,box=rect),(0,row))
            channels.append(out)
    return Image.merge('RGB',channels)


def prepare(folder,cache=ROOT/'assets/cache'):
    defer_heavy_job()
    from PIL import Image,ImageChops
    size=(34000000,3200000,34000000,800000000)
    missing=sum(n for f,n in zip(SOURCE,size) if not (cache/f).exists())
    check_space(folder,extra=missing+51000000)
    radii,color,dem,large=sources(cache)
    folder.mkdir(parents=True,exist_ok=True)
    with Image.open(color) as rgb:
        assert rgb.size==(1440,720) and rgb.mode=='RGB'
        rgb.save(folder/'mars.jpg',quality=96,subsampling=0)
    # Colour matching only, no shading here. Robustness was checked
    # against X37 at 720 x 360. These are sRGB appearance coefficients.
    hi=viking_photo(large,5760)
    fitted=hi.convert('RGB',(
        .7481, .3600,-.1593,43.10,
        .3438, .4599, .1347,24.92,
       -.2060, .5465, .7920,-3.38))
    fitted.save(folder/'mars-high.jpg',quality=94,subsampling=0)
    del hi,fitted
    # NASA PDS MGS MEGDR. Big-endian signed metres above the areoid,
    # longitude increasing east from 0. Put longitude zero in the middle.
    # The smooth areoid is total radius minus topography, averaged in
    # the same sample bins. Keep this extra map small at one degree per cell.
    measured=Image.frombytes('I',(5760,2880),radii.read_bytes(),'raw','I;16BS')
    assert measured.getextrema()==(-23170,21280)
    cell_average=ImageChops.offset(measured,2880,0).resize((360,180),Image.Resampling.BOX)
    del measured
    raster=Image.frombytes('I',(5760,2880),dem.read_bytes(),'raw','I;16BS')
    assert raster.getextrema()==(-8177,21171)
    field=ImageChops.offset(raster,2880,0)
    height=field.resize((360,180),Image.Resampling.BOX)
    # R = 3,396,000 + megr = 3,389,500 + datum + megt. Bias datum by 20 km.
    datum=[r-t+26500 for r,t in zip(cell_average.getdata(),height.getdata())]
    data=struct.pack('<64800H',*datum)
    (folder/'mars-datum.bin').write_bytes(struct.pack('<4sHH',b'AREO',360,180)+zlib.compress(data,5))
    print('Areoid offsets',min(datum)-20000,max(datum)-20000,'metres')
    full=field.point(lambda i:i+10000)
    del field,raster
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
    with Image.open(folder/'mars-high.jpg') as im:
        if im.mode!='RGB' or im.size!=(5760,2880):
            raise ValueError('Wrong USGS Viking colour map')
        for xy,want in zip(pixels(5760),(118,195,195,137,140)):
            if abs(im.getpixel(xy)[0]-want)>13:
                raise ValueError('Unexpected USGS colour map registration')
    grids=[('mars'+key+'.bin',w,b'MOLA',EXPECTED[w]) for key,w in SHAPES.items()]
    grids.append(('mars-datum.bin',360,b'AREO',(26132,26561,18507,26284,25725)))
    for name,w,signature,expected in grids:
        raw=(folder/name).read_bytes()
        if raw[:8]!=struct.pack('<4sHH',signature,w,w//2):
            raise ValueError('Wrong MOLA header in '+name)
        stream=zlib.decompressobj()
        data=stream.decompress(raw[8:],w*w+1)
        if not stream.eof or stream.unused_data or len(data)!=w*w:
            raise ValueError('Unexpected length in '+name)
        for (i,j),want in zip(pixels(w),expected):
            if abs(struct.unpack_from('<H',data,2*(j*w+i))[0]-want)>2:
                raise ValueError('Wrong MOLA registration in '+name)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--cache',type=Path,default=ROOT/'assets/cache')
    cli.add_argument('--folder',type=Path,default=ROOT/'build/web-data')
    args=cli.parse_args()
    prepare(args.folder,args.cache)
