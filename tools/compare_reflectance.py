"""Test the A22 display approximation on one co-registered block. Requires NumPy."""
import hashlib
import subprocess
import zlib
import numpy as np
from site_data import BASE, ROOT, SCENES
from storage import check_space

BANDS = [
    ("red","B04",161308987,1497361,"2a7418445925c7ad2ed0c0141361f2f2aea65b2217482f3d180f668417004e71"),
    ("green","B03",161147115,1488029,"ccd1e65a8c8bbb52ec1ec3fc177f0fceb90f7ac09589681a607fa17fe3be2df6"),
    ("blue","B02",160972652,1457469,"397c5477484349168a102f73577177fb3dd4963e3ed11a5d5517432bfe2facf3"),
]
SCENE, BLOCK = "20260519", 78
FOLDER = ROOT/"research/local/atmosphere"


def decode(path, size, sha, dtype, channels):
    data = path.read_bytes()
    if len(data)!=size or hashlib.sha256(data).hexdigest()!=sha:
        raise ValueError(f"Unknown block {path.name}")
    # COG DEFLATE, TIFF predictor 2, pixel interleaved.
    samples = np.frombuffer(zlib.decompress(data),dtype)
    return samples.reshape(1024,1024,channels).cumsum(axis=1,dtype=dtype)


def compare():
    check_space(FOLDER, extra=5_000_000)
    FOLDER.mkdir(exist_ok=True,parents=True)
    scene, tiles = SCENES[SCENE]
    _,_,length,sha = next(row for row in tiles if row[0]==BLOCK)
    rgb = decode(ROOT/f"research/local/site/{SCENE}-{BLOCK}.raw",length,sha,np.uint8,3)
    passes = True
    for i,(name,band,start,size,digest) in enumerate(BANDS):
        dest = FOLDER/(name+".raw")
        path = dest if dest.is_file() else dest.with_suffix(".partial")
        if path!=dest:
            subprocess.run(["curl","-fsSL","--proto","=https","--retry","2","--max-time","120",
                            "--max-filesize",str(size),"--range",f"{start}-{start+size-1}",
                            BASE+scene+"/"+band+".tif","-o",str(path)],check=True)
        values = decode(path,size,digest,"<u2",1)[:,:,0]
        if path!=dest:
            path.replace(dest)
        channel = rgb[:,:,i]
        mask = (channel>1)&(channel<255)
        # These particular Earth Search COGs already have the BOA offset applied.
        direct = values[mask]*1e-4
        residual = direct-channel[mask]*(.25/255)
        p50,p95,p99,worst = np.percentile(np.abs(residual),[50,95,99,100])
        twice = np.median(np.abs(residual-.1))
        print(f"{band} n={len(direct)}, |error| p50 {p50:.5f}, p95 {p95:.5f}, "
              f"p99 {p99:.5f}, max {worst:.5f}, repeated offset p50 {twice:.5f}")
        passes &= len(direct)>850000 and p50<.002 and p95<.01 and twice>.09
    if not passes:
        raise ValueError("Inspect the radiometry and display conversion.")


if __name__=="__main__":
    compare()
