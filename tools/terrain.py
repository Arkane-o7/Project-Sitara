"""Bake two registered grids from Mapzen Skadi and Sentinel. See research/earth.md."""
import array
import gzip
import hashlib
import json
import math
from pathlib import Path
import subprocess
import struct
import sys
from storage import check_space
from yard_path import BASE, inputs, Reservation

ROOT=Path(__file__).resolve().parents[1]
URL="https://elevation-tiles-prod.s3.amazonaws.com/skadi/N13/N13E080.hgt.gz"
SHA="a4bcd91eeb70a4f8cf7fcec0a469e7197a5cccc9b796cf4f63ca2e5e6a737bda"
R=6378136.6


def source():
    path=ROOT/"research/local/terrain/N13E080.hgt.gz"
    path.parent.mkdir(exist_ok=True,parents=True)
    tmp=path if path.is_file() else path.with_suffix(".partial")
    if tmp!=path:
        check_space(path.parent,extra=8_000_000)
        subprocess.run(["curl","-fsSL","--proto","=https","--max-filesize","6000000",
                        "--max-time","500","--retry","2",URL,"-o",tmp],check=True)
    if hashlib.sha256(tmp.read_bytes()).hexdigest()!=SHA:
        raise ValueError("Skadi tile changed. Review it before reuse.")
    if tmp!=path:
        tmp.replace(path)
    grid=array.array("h")
    with gzip.open(path,'rb') as f:
        grid.frombytes(f.read(2*3601**2+2))
    if grid.itemsize!=2 or len(grid)!=3601**2:
        raise ValueError("Expected 3601 square HGT")
    if sys.byteorder=="little":
        grid.byteswap()
    return grid


def sample(grid):
    # WGS84 EN tangent offsets -> latitude and longitude. Include the leading
    # cross terms in latitude and longitude over the 20 km footprint.
    lat=math.radians(13.7199)
    e2=6.69437999014e-3
    c=1-e2*math.sin(lat)**2
    N=6378137/math.sqrt(c)
    M=N*(1-e2)/c
    tan=math.tan(lat)
    def height(x,y):
        b=(y-.5*tan*x*x/N)/M
        a=x/(N*math.cos(lat))*(1+tan*b)
        j=round(3600*(.2304+math.degrees(a)))
        i=round(3600*(.2801-math.degrees(b)))
        if not (2<=j<3599 and 2<=i<3599):
            raise ValueError("Outside tile")
        # A low quartile over ~90 m damps built structures and canopy.
        # This remains a filtered surface estimate, not surveyed bare earth.
        z=sorted(grid[(i+k)*3601+j+l] for k in (-1,0,1) for l in (-1,0,1))
        if z[0]==-32768:
            raise ValueError("Missing terrain in filter kernel")
        return max(0.,min(24.,.25*z[1]+.5*z[2]+.25*z[3]))
    return height


# G19, metres in EPSG:32644 relative to the published SLP position.
FLP_E,FLP_N=501.983802216,1447.29808457
HALF=40.


def layout(meta,low):
    west=-(meta["pixel"][0]+1024)*10
    top=meta["pixel"][1]*10
    # Fixed dimensions per row. Converge on the sand, never bridge over
    # the east coast. Retain every shore station even on low.
    rows={top,top-20480,FLP_N-HALF,FLP_N,FLP_N+HALF}
    rows.update(range(-9000,11251,250 if low else 125))
    rows.update(range(-2000,2001,125 if low else 50))
    rows.update(range(-150,151,25))
    # The far reversing rail ends south of -1450 m in ENU. Retain a
    # full graded shoulder before reverting to the regional row spacing.
    rows.update(range(-1560,101,20 if low else 16))
    rows=sorted(rows,reverse=True)
    far=80 if low else 144
    inner=32 if low else 64
    east=22 if low else 38
    common=[west+(-2000-west)*i/far for i in range(far)]
    common.extend(-2000+(1800*i/inner) for i in range(inner))
    common.extend(range(-200,201,25))
    common=sorted(set(common).union(range(-1300,121,20 if low else 16)))
    return rows,common,east


def columns(meta,n,common,east):
    t=min(80,max(0,(n+9000)/250))
    a=min(79,int(t))
    beach=meta['edge'][a]*(1-t+a)+meta['edge'][a+1]*(t-a)
    cols=common+[200+(beach-250)*i/east for i in range(1,east+1)]+[beach-22,beach]
    if abs(n-FLP_N)<=HALF:
        # Bracket the whole square on every intervening row. Its corners
        # fall inside the 65 m flat grade. Pinning only the centre lets a
        # long triangle bridge the transition at one level of detail.
        for e in (FLP_E-HALF,FLP_E,FLP_E+HALF):
            k=min(range(len(common),len(common)+east),key=lambda i:abs(cols[i]-e))
            cols[k]=e
        if not all(a<b for a,b in zip(cols,cols[1:])):
            raise ValueError('Crossed First Pad terrain columns')
    return beach,cols


def generate(folder):
    meta=json.loads((folder/"site.json").read_bytes())
    west=-(meta["pixel"][0]+1024)*10
    top=meta["pixel"][1]*10
    scale=meta["scale"]
    theta=math.radians(-meta['gridNorthDeg'])
    cos=math.cos(theta)/scale
    sin=math.sin(theta)/scale
    height=sample(source())
    graded=Reservation()
    foot=inputs('environment')['deck']+BASE-.16
    for low in (False,True):
        rows,common,east=layout(meta,low)
        nx=len(common)+east+2
        data=bytearray(struct.pack("<4sIII",b"SDEM",1,nx,len(rows)))
        for n in rows:
            beach,cols=columns(meta,n,common,east)
            for e in cols:
                x,y=cos*e-sin*n,sin*e+cos*n
                h=height(x,y)
                # Local apron on the current estimated working deck datum.
                blend=min(1,max(0,(max(abs(x),abs(y))-85)/145))
                h=foot+(h-foot)*blend*blend*(3-2*blend)
                # The old FLP structures dominate the raw sample. Use the
                # neighbourhood median inside the estimated facility footprint.
                f=min(1,max(0,(math.hypot(e-FLP_E,n-FLP_N)-65)/85))
                h=7+(h-7)*f*f*(3-2*f)
                if e==beach:
                    h=-.20
                elif e>=beach-22:
                    h=min(2.4,max(.6,h))
                z=graded.elevation(x,y,h-14-(x*x+y*y)/(2*R))
                data.extend(struct.pack("<5f",x,y,z,(e-west)/20480,(top-n)/20480))
        file=folder/("shar-low.bin" if low else "shar.bin")
        file.write_bytes(data)
        print(file.name,nx,len(rows),'nodes ·',len(data),'bytes')
    subprocess.run([sys.executable,ROOT/'tests/landscape.py',folder],check=True)


if __name__=="__main__":
    generate(Path(sys.argv[1]))
