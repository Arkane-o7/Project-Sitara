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
from first_path import FLP_E, FLP_N, clearance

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
    # Keep every 250 m coastal station and the full SLP approach grid.
    # Reuse rows within 5 m of an existing SLP sample in the north.
    interval=20 if low else 16
    near=5 if low else 3
    rows={n for n in rows if not (-1560<=n<=100 and n%250 and
                                  0<abs(math.remainder(n+1560,interval))<=near)}
    if low:
        for a in (875,1000,1125,1250):
            rows.update((a+42,a+83))
        rows.update((1562,1688))
    else:
        rows.update(range(925,1350,50))
        rows.update((1525,1575,1675))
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


def grade_contacts(rows,grid):
    """Find vertices supporting any triangle that can touch the pavement.

    Proximity at vertices alone misses long triangles crossing a narrow
    road. Both corridor distance and the apron margins are 1-Lipschitz.
    A disc enclosing a triangle is disjoint when its centre margin exceeds
    the radius. Otherwise pin all three corners, including on Low.
    """
    pins=set()
    for i,(north,south) in enumerate(zip(rows,rows[1:])):
        if north<FLP_N-610 or south>FLP_N+316:
            continue
        top,bottom=grid[i][1],grid[i+1][1]
        for j in range(len(top)-1):
            if max(top[j+1],bottom[j+1])<FLP_E-925 or min(top[j],bottom[j])>FLP_E+225:
                continue
            nw,ne,sw,se=(i,j),(i,j+1),(i+1,j),(i+1,j+1)
            for tri in ((nw,ne,sw),(se,sw,ne)):
                pts=[(grid[r][1][k],rows[r]) for r,k in tri]
                e=sum(x for x,_ in pts)/3
                n=sum(y for _,y in pts)/3
                reach=max(math.hypot(x-e,y-n) for x,y in pts)
                if clearance(e,n)<=reach+1.:
                    pins.update(tri)
    return pins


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
        grid=[columns(meta,n,common,east) for n in rows]
        contact=grade_contacts(rows,grid)
        for i,n in enumerate(rows):
            beach,cols=grid[i]
            for j,e in enumerate(cols):
                x,y=cos*e-sin*n,sin*e+cos*n
                h=height(x,y)
                # Local apron on the current estimated working deck datum.
                blend=min(1,max(0,(max(abs(x),abs(y))-85)/145))
                h=foot+(h-foot)*blend*blend*(3-2*blend)
                # The old FLP structures dominate the raw sample. Use the
                # neighbourhood median inside the estimated facility footprint.
                original=(math.hypot(e-FLP_E,n-FLP_N)-65)/85
                # Retain a margin for the triangles adjacent to each
                # foundation. Preserve the regional surface farther out.
                envelope=0. if (i,j) in contact else (clearance(e,n)-32.)/68.
                f=min(1,max(0,min(original,envelope)))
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
