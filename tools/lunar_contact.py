"""Prepare the workshop landing altimetry. X10 NASA GSFC LOLA, see research/lunar-flight.md."""
import argparse
from pathlib import Path
import hashlib
import struct
import subprocess

ROOT=Path(__file__).resolve().parents[1]
OUTPUT=ROOT/'assets/moon/landing.sit'
HEADER=b'SILUNA02'
SOURCE='https://imbrium.mit.edu/DATA/SLDEM2015/TILES/FLOAT_IMG/SLDEM2015_512_30S_00S_270_315_FLOAT.IMG'
STRIP_SHA='0c7557f60b933d916316e039d97db6dbeabe1fa67f6b77f5c4d4d578e254d25d'
PIN='2e95060593db62d72bd524b6bfc2946d07b403477a07c28ab26b04dce933e6ed'
COUNT=360*180+960*384+1024*256+512*384

def landing_area(cache):
    # X46, 6.1875 to 7.1875 S. Each of the 512 north-first scanlines is
    # 23,040 little endian IEEE samples, each a kilometre offset.
    from storage import check_space
    path=cache/'SLDEM2015_512_30S_00S_270_315_rows3168-3679.img'
    dest=path if path.is_file() else path.with_suffix('.partial')
    if dest!=path:
        check_space(cache,extra=48000000)
        subprocess.run(['curl','--proto','=https','--proto-redir','=https','-fsSL',
                        '--connect-timeout','15','--max-time','480','--retry','1',
                        '--range',f'{3168*92160}-{3680*92160-1}','--max-filesize','47185920',
                        SOURCE,'-o',str(dest)],check=True)
    data=dest.read_bytes()
    if hashlib.sha256(data).hexdigest()!=STRIP_SHA:
        raise ValueError('Unexpected SLDEM2015 section')
    if dest!=path:
        dest.rename(path)
    regional=bytearray()
    detailed=bytearray()
    for row in range(0,512,2):
        def heights(j):
            return struct.unpack_from('<2048f',data,92160*j+30*512*4)
        a,b=heights(row),heights(row+1)
        # Use unsigned decimetres above -3000 m, avoiding quantisation of
        # the entire site to the coarser map's 50 cm interval.
        def encode(seq):
            return struct.pack('<'+str(len(seq))+'H',*(round(30000+x*10000) for x in seq))
        regional.extend(encode([.25*(a[i]+b[i]+a[i+1]+b[i+1]) for i in range(0,2048,2)]))
        if 32<=row<416:
            detailed.extend(encode(a[1024:1536]))
            detailed.extend(encode(b[1024:1536]))
    return regional+detailed


def bake(cache):
    from PIL import Image
    from lunar_maps import SOURCE
    source=cache/'ldem_16_uint.tif'
    if hashlib.sha256(source.read_bytes()).hexdigest()!=SOURCE[source.name]:
        raise ValueError('Wrong LOLA 16 ppd data')
    with Image.open(source) as dem:
        if dem.mode!='I;16' or dem.size!=(5760,2880):
            raise ValueError('Unexpected Moon image')
        # 1 degree fallback, plus a 1/16 degree western nearside strip
        # centred on 30 W and 4 S. North first, half metre units, +10 km.
        tile=dem.crop((120*16,82*16,180*16,106*16))
        globe=dem.convert('I').resize((360,180),Image.Resampling.BOX).convert('I;16')
        return HEADER+globe.tobytes()+tile.tobytes()+landing_area(cache)


def verify(data):
    stamp=hashlib.sha256(data).hexdigest()
    if stamp!=PIN or len(data)!=len(HEADER)+COUNT*2 or not data.startswith(HEADER):
        raise ValueError('Review changed altimetry '+stamp)
    return data[len(HEADER):]


def embed(samples,path):
    data=struct.unpack('<'+str(COUNT)+'H',samples)
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open('w',encoding='ascii') as f:
        for i in range(0,len(data),20):
            f.write(','.join(map(str,data[i:i+20]))+',\n')


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--embed',type=Path)
    cli.add_argument('--prepare',action='store_true')
    cli.add_argument('--cache',type=Path,default=ROOT/'assets/cache')
    args=cli.parse_args()
    if args.prepare:
        from quiet import defer_heavy_job
        defer_heavy_job()
        data=bake(args.cache)
        verify(data)
        OUTPUT.parent.mkdir(exist_ok=True)
        if OUTPUT.exists():
            if OUTPUT.read_bytes()!=data:
                raise ValueError('Existing altimetry differs from the pinned version')
        else:
            OUTPUT.write_bytes(data)
    samples=verify(OUTPUT.read_bytes())
    if args.embed:
        embed(samples,args.embed)
    print(COUNT,'lunar cells',PIN)
