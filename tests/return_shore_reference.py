"""Compare west-coast survey lines with two held-out NASA GIBS MODIS images.

Pass an evidence directory and use --fetch once for the published 1.1.1
requests. Keep both unmodified JPEGs out of the client and out of Git.
"""
import argparse
from hashlib import sha256
import math
from pathlib import Path
from statistics import median
from subprocess import check_output
from urllib.parse import urlencode
from urllib.request import urlopen

from PIL import Image

IMAGES = [
    ('Terra', '2023-12-12', '017b352a47dc081e753b5b6a8d66b50bcb1af5ae446d54e51e32f498194b58b2'),
    ('Aqua', '2024-02-04', 'a56b8be9432aa7f672eeac02864263146e55ff091ab39b044087006868d1ddcb'),
]
ROWS = (51,101,163,212,244,312,364,401,428,502,543,592,621,685,735,819,875,940)


def image(folder, key, day, expected, fetch):
    path = folder/(key+'-'+day+'.jpg')
    if fetch and not path.exists():
        params = dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap',
                      LAYERS='MODIS_'+key+'_CorrectedReflectance_TrueColor',
                      STYLES='', SRS='EPSG:4326', BBOX='71,12,76,17',
                      WIDTH=1050, HEIGHT=1050, FORMAT='image/jpeg', TIME=day)
        url = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?'+urlencode(params)
        with urlopen(url, timeout=25) as r:
            content = r.read(3000000)
        if sha256(content).hexdigest()!=expected:
            raise ValueError('Review new MODIS bytes for '+day)
        folder.mkdir(parents=True,exist_ok=True)
        with path.open('xb') as out:
            out.write(content)
    assert sha256(path.read_bytes()).hexdigest()==expected, path
    with Image.open(path) as src:
        assert src.size==(1050,1050)
        return src.convert('RGB')


def transition(img,y):
    # Search a 128-pixel swath along the approximate visible regional
    # slope. Calculate the strongest sustained blue-to-red change
    # independently of the flight model. Keep cloud and river outliers.
    center = int(460+.4*y)
    def pixel(x,c):
        return median(img.getpixel((x,j))[c] for j in range(y-1,y+2))
    signal = {x:pixel(x,0)-pixel(x,2) for x in range(center-69,center+69)}
    def step(x):
        return median(signal[i] for i in range(x,x+5))-median(signal[i] for i in range(x-5,x))
    return max(range(center-64,center+64),key=step)


def survey(exe,folder,fetch):
    images=[image(folder,*spec,fetch) for spec in IMAGES]
    queries = [f'{17-(y+.5)/210} {71+(x+.5)/210}' for y in ROWS for x in range(420,908)]
    output=check_output([exe,'--survey'],input='\n'.join(queries)+'\n',text=True)
    lines=output.splitlines()
    assert len(lines)==len(queries)
    samples=iter(lines)
    errors=[[],[]]
    for y in ROWS:
        values=[int(next(samples).split()[0]) for _ in range(420,908)]
        assert values[0]==2 and values[-1]==1
        x=420+values.index(1)
        scale=111.195*math.cos(math.radians(17-(y+.5)/210))/210
        for readings,img in zip(errors,images):
            readings.append((transition(img,y)-x)*scale)
        print(y,x,*(round(row[-1],2) for row in errors))
    for (name,day,_),row in zip(IMAGES,errors):
        ds=list(map(abs,row))
        print(name,day,'median max n_under_3km',round(median(ds),2),round(max(ds),2),sum(d<=3 for d in ds))
        assert median(ds)<1.1 and max(ds)<3.2 and sum(d<=3 for d in ds)>=17


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--native',type=Path,default=Path('build/native/shore_test'))
    parser.add_argument('--fetch',action='store_true')
    args=parser.parse_args()
    survey(args.native.resolve(),args.folder,args.fetch)
