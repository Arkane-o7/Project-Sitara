"""Optional independent checks of the compiled relief. Needs numpy and scipy.

Use tools/elevation.py --rebuild to fill the input cache first. --copernicus
reads two public reference blocks in memory. No reference pixels enter the game.
"""
import argparse
import hashlib
from pathlib import Path
import subprocess
from urllib.request import Request, urlopen
import zlib

import numpy as np
from scipy.io import netcdf_file
from scipy.interpolate import RegularGridInterpolator

ROOT = Path(__file__).resolve().parents[1]
TILE = 'Copernicus_DSM_COG_10_N18_00_E016_00_DEM'
URL = f'https://copernicus-dem-30m.s3.amazonaws.com/{TILE}/{TILE}.tif'
BLOCK = '3874700623a0136b9bd018926ebf82b82a4de064a8d2ed797794d68de05cfe8e'


def sample(program, points):
    lines = ''.join(f'{lat:.14f} {lon:.14f}\n' for lat, lon in points)
    out = subprocess.check_output([program, '--sample'], input=lines, text=True, timeout=20)
    return np.array([float(v) for v in out.splitlines()])


def global_check(program):
    with netcdf_file(ROOT/'assets/cache/elevation/ice.nc', 'r', mmap=False) as dataset:
        data = dataset.variables
        z = np.maximum(data['altitude'][:],0)
        z[:,-1] = z[:,0]
        interpolator = RegularGridInterpolator((data['latitude'][:],data['longitude'][:]),z)
    rng = np.random.default_rng(1957)
    points = rng.uniform([-90.,-180.],[90.,180.],size=(5000,2))
    lat, lon = points.T
    local = ((abs(lat-13.7)<.101)&(abs(lon-80.2)<.101))|((abs(lat-18.2)<.101)&(abs(lon-17.)<.101))
    points = points[~local]
    err = abs(sample(program, points)-interpolator(points))
    print(f'{len(err)} grid probes. Maximum difference from NetCDF / SciPy {err.max():.8f} m.')
    assert err.max()<1.e-6


def local_check(program, cache=None, east=False):
    # COG blocks (3,2) and (0,2), 1024 square, IEEE float predictor, deflate.
    start,size = (26591947,2251661) if east else (32715129,1226934)
    url = URL.replace('E016','E017') if east else URL
    digest = 'c8964d3bb7b8dd56e53d5c52dfeb746142e3089a0d6bfff3c19d580feb92bde5' if east else BLOCK
    if cache:
        source = cache.read_bytes()
    else:
        request = Request(url, headers={'Range':f'bytes={start}-{start+size-1}'})
        with urlopen(request, timeout=45) as response:
            assert response.status==206
            source = response.read(size+1)
    if hashlib.sha256(source).hexdigest()!=digest:
        raise ValueError('review changed Copernicus COG block')
    rows = np.frombuffer(zlib.decompress(source),dtype='u1').reshape(1024,-1)
    lanes = rows.cumsum(axis=1,dtype='u1').reshape(1024,4,1024)
    ref = lanes.transpose(0,2,1).copy().view('>f4').reshape(1024,1024)
    # PixelIsPoint. The first sample is on 19 N at 16 or 17 E.
    row, col = np.mgrid[2912:3025:2,3488:3599:2]
    y,x = row.ravel(),(col-3486 if east else col).ravel()
    points = np.stack([19-y/3600.,(17 if east else 16)+x/3600.],axis=1)
    dz = sample(program,points)-ref[y-2048,x if east else x-3072]
    p50,p95,worst = np.percentile(abs(dz),[50,95,100])
    print('East (validation)' if east else 'West (filter comparison)',
          f'{len(dz)} GLO-30 samples. Bias {dz.mean():+.2f}, median absolute {p50:.2f}, '
          f'p95 {p95:.2f}, maximum {worst:.2f} m.')
    assert p50<5. and p95<12. and worst<20.
    if east:
        return
    for lat,lon in ((18.1765482,16.9872784),(18.1733335,16.99238)):
        i,j = round((19-lat)*3600)-2048,round((lon-16)*3600)-3072
        h = sample(program,[(lat,lon)])[0]
        print(f'{lat:.6f} {lon:.6f}. Model {h:.2f}, nearest GLO-30 {ref[i,j]:.2f} m.')
        assert abs(h-ref[i,j])<20.


if __name__=='__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('program', type=Path)
    args.add_argument('--copernicus', action='store_true')
    args.add_argument('--blocks', type=Path, nargs=2)
    config = args.parse_args()
    global_check(config.program)
    if config.copernicus or config.blocks:
        for east in [False,True]:
            local_check(config.program,config.blocks[east] if config.blocks else None,east)
