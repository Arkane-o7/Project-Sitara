"""Prepare the checked ground-height pack. See research/earth.md for credits.

Embedding and verification use only the Python standard library. Fresh generation
requires numpy and scipy, and downloads only the reviewed input footprints.
"""
import argparse
import gzip
import hashlib
from pathlib import Path
import struct
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "assets/cache/elevation"
OUTPUT = ROOT / "assets/earth/relief.sit"
MAGIC = b"SIgrade1"
HASH = "3d71b8c789844a2f2b3fbe5a05af7d71408ef55686d85344644e741408be6465"
GRID = "https://cwcgom.aoml.noaa.gov/erddap/griddap/etopo180.nc?altitude%5B0:15:10800%5D%5B0:15:21600%5D"
TILES = {
    "N18E016": "765dbd5f4d44893d63db689732d3fe696149d2af3b8e32b085192ffbfb760cb7",
    "N18E017": "ae1b1a02cd04978c8d6349d794de6471482606be7b695e531ae7695e8d5bcbfa",
    "N13E080": "a4bcd91eeb70a4f8cf7fcec0a469e7197a5cccc9b796cf4f63ca2e5e6a737bda",
}


def fetch(url, path, limit):
    with urlopen(url, timeout=180) as f:
        data = f.read(limit+1)
    if len(data)>limit:
        raise ValueError("unexpectedly large terrain source")
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(path.suffix+'.part')
    part.write_bytes(data)
    part.replace(path)


def global_grid(download):
    import numpy as np
    from scipy.io import netcdf_file
    path = CACHE / "ice.nc"
    if download:
        fetch(GRID, path, 2400000)
    with netcdf_file(path, 'r', mmap=False) as nc:
        y = nc.variables["latitude"][:]
        x = nc.variables["longitude"][:]
        height = nc.variables["altitude"][:].astype(">i2", copy=True)
        if not (np.allclose(y, np.arange(-360,361)/4, rtol=0., atol=1.e-9) and
                np.allclose(x, np.arange(-720,721)/4, rtol=0., atol=1.e-9)):
            raise ValueError("unexpected grid registration")
    # ERDDAP rewrites NetCDF history on each download. Pin the ordered samples.
    if height.shape!=(721,1441) or hashlib.sha256(height.tobytes()).hexdigest()!=(
            "cb7a933a1e90fd92d10695f5308660a2b991f1df343cd11ca66022c63d05467a"):
        raise ValueError("review changed ETOPO1 samples")
    # Map depths to zero. Keep only the western endpoint of the cyclic grid.
    blocks = np.zeros((728,1440), dtype="<u2")
    blocks[:721,:] = np.maximum(0,height[:,:1440])
    blocks = blocks.reshape(91,8,180,8).transpose((0,2,1,3)).reshape(-1,64)
    # A small two-byte directory gives constant time access without expanding
    # all the ocean cells in memory. All-zero tiles share the same record.
    used = (blocks.max(axis=1)>0)
    index = np.where(used, np.cumsum(used), 0).astype("<u2")
    return index.tobytes() + bytes(128) + blocks[used].tobytes()


def local_grid(download, shar):
    import numpy as np

    def region(name, y0, y1, x0, x1):
        url = "https://elevation-tiles-prod.s3.amazonaws.com/skadi/"+name[:3]+"/"+name+".hgt.gz"
        path = CACHE / (name+".hgt.gz")
        if download:
            fetch(url, path, 12000000)
        if hashlib.sha256(path.read_bytes()).hexdigest()!=TILES[name]:
            raise ValueError("review changed terrain source "+name)
        with gzip.open(path,'rb') as f:
            a = np.frombuffer(f.read(2*3601**2+2), dtype=">i2").reshape(3601,3601)
        # HGT starts at the north-west corner. Return rows south to north.
        z = a[::-1][y0:y1+1,x0:x1+1].copy()
        if z.min()==-32768:
            raise ValueError("void in "+name)
        return z

    if shar:
        a = region("N13E080",2159,2881,359,1081)
        # Same low-quartile estimate and quarter metres as tools/terrain.py.
        layers = np.stack([a[j:j+721,i:i+721] for j in range(3) for i in range(3)])
        layers.sort(axis=0)
        return np.clip(layers[1]+2*layers[2]+layers[3],0,96).astype("u1").tobytes()
    w = region("N18E016",355,1085,3235,3600)
    e = region("N18E017",355,1085,0,365)
    a = np.concatenate((w,e[:,1:]),axis=1)
    # The earlier median retained high-biased noise in this low-relief desert.
    # Use a lower quartile over 11 x 11 nodes and retain two-arcsecond samples.
    layers = np.stack([a[j:j+721:2,i:i+721:2] for j in range(11) for i in range(11)])
    layers.partition(30,axis=0)
    return layers[30].astype("<u2").tobytes()


def pack(download):
    global_data = global_grid(download)
    local = local_grid(download,False)
    site = local_grid(download,True)
    start = 16+len(global_data)
    return MAGIC + struct.pack("<II",start,start+len(local)) + global_data + local + site


def checked(blob):
    if hashlib.sha256(blob).hexdigest()!=HASH or not blob.startswith(MAGIC):
        raise ValueError("unverified elevation pack")
    return blob


if __name__=="__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--rebuild", action="store_true")
    mode.add_argument("--cached", action="store_true")
    mode.add_argument("--embed", type=Path)
    args = parser.parse_args()
    if args.embed:
        from shore import embed_blocks
        embed_blocks(args.embed, checked(OUTPUT.read_bytes()))
    else:
        data = pack(args.rebuild)
        print(len(data),hashlib.sha256(data).hexdigest())
        OUTPUT.parent.mkdir(exist_ok=True, parents=True)
        OUTPUT.write_bytes(checked(data))
