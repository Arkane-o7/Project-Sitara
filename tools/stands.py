"""Build common woodland stands from A08, independent of the rehearsal.

A stand represents a patch. The texture and stem placement within it are
original estimates. Never grow trees directly from the flight trajectory.
"""
from array import array
import argparse
import bisect
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import math
from pathlib import Path
import random
import struct
import subprocess
import sys
import zlib

from quiet import defer_heavy_job
from storage import check_space
from yard_path import ALIGNMENT, Reservation
from first_path import clearance

ROOT=Path(__file__).resolve().parents[1]
SPEC=ROOT/'assets/earth/stands.json'
CACHE=ROOT/'research/local/forest'
DATE='20260519'
RECORD=struct.Struct('<6f4B')
ORIGIN=(497.53,1449.35)


def fetch(job):
    name,url,offset,size,digest=job
    file=CACHE/name
    temp=file if file.exists() else file.with_suffix('.part')
    if file!=temp:
        subprocess.run(['curl','-fsSL','--proto','=https','--max-time','180','--retry','2',
                        '--range',f'{offset}-{offset+size-1}','--max-filesize',str(size),
                        '-o',temp,url],check=True)
    if temp.stat().st_size!=size or hashlib.sha256(temp.read_bytes()).hexdigest()!=digest:
        raise ValueError(f'{name} changed. Review source before using.')
    if file!=temp:
        temp.replace(file)


def canopy_url(entry):
    # Resolve the public file collection via the dataset DOI's metadata.
    response=subprocess.check_output(['curl','-fsSL','--proto','=https','--max-time','60',
                                      '--retry','2','--max-filesize','150000',entry['record']])
    metadata=json.loads(response)['metadata']
    def value(key):
        return metadata[key][0]['value']
    if (value('dc.identifier.doi')!=entry['doi'] or
        value('dc.rights.license')!='Creative Commons Attribution 4.0 International'):
        raise ValueError('Review canopy record or licence change')
    prefix='https://libdrive.ethz.ch/'
    share=value('ethz.libdrive.url').rstrip('/')
    slug=share.split('/')[-1]
    if not share.startswith(prefix) or not slug.isalnum():
        raise ValueError('Review new canopy data host')
    return prefix+'public.php/dav/files/'+slug+'/3deg_cogs/ETH_GlobalCanopyHeight_10m_2020_N12E078_Map'


def prepare(compare):
    from site_data import BASE, SCENES
    spec=json.loads(SPEC.read_bytes())
    CACHE.mkdir(parents=True,exist_ok=True)
    jobs=[]
    for date,entries in spec['bands'].items():
        if date!=DATE and not compare:
            continue
        for band,tile,offset,size,sha in entries:
            url=BASE+SCENES[date][0]+'/'+band+'.tif'
            jobs.append((f'{date}-{band}.{tile}.raw',url,offset,size,sha))
    wc=spec['worldcover']
    for tile,offset,size,sha in wc['blocks']:
        jobs.append((f'wc21-{tile}.raw',wc['url'],offset,size,sha))
    height=spec['canopy']
    base=None
    for suffix,tile,offset,size,sha in height['blocks']:
        filename=f'height{suffix}-{tile}.raw'
        if base is None and not (CACHE/filename).is_file():
            base=canopy_url(height)
        jobs.append((filename,(base or '')+suffix+'.tif',offset,size,sha))
    check_space(CACHE,extra=sum(row[3] for row in jobs if not (CACHE/row[0]).exists()))
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(fetch,jobs))


def scene(band):
    # Deflate, horizontal predictor, 1024-square B04/B08 or 512-square SCL.
    size=512 if band=='SCL' else 1024
    data=array('B' if band=='SCL' else 'H')
    for tile in (78,89):
        data.frombytes(zlib.decompress((CACHE/f'{DATE}-{band}.{tile}.raw').read_bytes()))
    if len(data)!=size*size*2:
        raise ValueError('Incompatible Sentinel block')
    if sys.byteorder=='big' and size==1024:
        data.byteswap()
    # Only decode the rows that cover the site. Predictor starts at column zero.
    mask=255 if size==512 else 65535
    for y in range(size*3//4,size*11//8):
        running=0
        for i in range(y*size,y*size+size):
            running=(running+data[i])&mask
            data[i]=running
    return data


def lzw_tile(path):
    # Supply libtiff with one independent strip. TIFF 6.0 horizontal differences.
    from io import BytesIO
    from PIL import Image
    raw=path.read_bytes()
    fields=[(256,4,1024),(257,4,1024),(258,3,8),(259,3,5),(262,3,1),
            (273,4,146),(277,3,1),(278,4,1024),(279,4,len(raw)),(284,3,1),(317,3,2)]
    data=bytearray(struct.pack('<2sHIH',b'II',42,8,len(fields)))
    for tag,kind,value in fields:
        data.extend(struct.pack('<HHII',tag,kind,1,value))
    data.extend(bytes(4))
    assert len(data)==fields[5][2]
    with Image.open(BytesIO(data+raw)) as tile:
        return tile.tobytes()


def land():
    # ESA 2021 v200, N12E078, geographic grid, 12000 pixels per degree.
    tiles={k:zlib.decompress((CACHE/f'wc21-{k}.raw').read_bytes()) for k in (529,530,565,566)}
    if any(len(b)!=1024**2 for b in tiles.values()):
        raise ValueError('Incompatible WorldCover block')
    canopy={k:lzw_tile(CACHE/f'height-{k}.raw') for k in tiles}
    sd={k:lzw_tile(CACHE/f'height_SD-{k}.raw') for k in tiles}
    lat=math.radians(13.7199)
    e2=.00669437999014
    c=1-e2*math.sin(lat)**2
    radius=6378137/math.sqrt(c)
    meridian=radius*(1-e2)/c
    along=radius*math.cos(lat)
    tan=math.tan(lat)

    def classify(x,y):
        b=(y-.5*tan*x*x/radius)/meridian
        a=x/along*(1+tan*b)
        col=math.floor(12000*(2.2304+math.degrees(a)))
        row=math.floor(12000*(1.2801-math.degrees(b)))
        block=36*(row//1024)+col//1024
        pos=1024*(row%1024)+col%1024
        return tiles[block][pos],canopy[block][pos],sd[block][pos]
    return classify


def surface(path):
    data=path.read_bytes()
    magic,version,w,h=struct.unpack_from('<4sIII',data)
    if magic!=b'SDEM' or version!=1 or len(data)!=16+20*w*h:
        raise ValueError('Missing terrain under vegetation')
    rows=list(struct.iter_unpack('<5f',data[16:]))
    south=[cell[4] for cell in rows[::w]]
    east=[cell[3] for cell in rows]
    def level(u,v):
        i=bisect.bisect_right(south,v)-1
        if not 0<=i<h-1:
            raise ValueError('Planting off terrain')
        # Both clients divide the nonuniform quadrilateral NE to SW.
        t=(v-south[i])/(south[i+1]-south[i])
        a=i*w
        lo=max(a,min(a+w-2,bisect.bisect_right(east,u,a,a+w)-1))
        while lo>a and u<east[lo]*(1-t)+east[lo+w]*t:
            lo-=1
        while lo+2<a+w and u>east[lo+1]*(1-t)+east[lo+w+1]*t:
            lo+=1
        ne,sw=lo+1,lo+w
        seam=east[ne]*(1-t)+east[sw]*t
        z=rows[ne][2]*(1-t)+rows[sw][2]*t
        l=lo if u<=seam else sw
        return z+(u-seam)*(rows[l+1][2]-rows[l][2])/(east[l+1]-east[l])
    return level


def placements(meta):
    red,nir,classes=map(scene,('B04','B08','SCL'))
    category=land()
    a=math.radians(-meta['gridNorthDeg'])
    c,s=math.cos(a)/meta['scale'],math.sin(a)/meta['scale']
    u0,v0=meta['pixel']
    edge=meta['edge']
    installed=json.loads((ROOT/'missions/gaganyaan/environment.json').read_text())['fields']
    angle=math.radians(installed['rail_yaw']['value'])
    ca,sa=math.cos(angle),math.sin(angle)
    reservation=Reservation()
    # G19 and the approach to both assembly buildings. Do not depend on a
    # camera position, capsule location, wind, pad clock or mission outcomes.
    # The newer branch and the reversing tail extend south of row 1269.
    # Increase sampling near these two surveyed tracks as on the older
    # straight. Use the fine reservation below for actual clearances.
    main,branch,_=ALIGNMENT.lines(30.)
    route=[(a,b) for a,b,_,_ in main+branch if b<-120.]
    for i in range(878,1360):
        for j in range(486,792):
            if classes[(i//2)*512+j//2]!=4:
                continue
            index=i*1024+j
            r,n=red[index],nir[index]
            if not n or not r:
                continue
            vigour=(n-r)/(n+r)
            if vigour<=.48:
                continue
            rng=random.Random(index+44130000)
            u=j+.5+rng.uniform(-.34,.34)
            v=i+.5+rng.uniform(-.34,.34)
            e=(u-u0)*10
            north=(v0-v)*10
            x,y=c*e-s*north,s*e+c*north
            along=ca*x+sa*y
            side=ca*y-sa*x
            pad=math.hypot(x-ORIGIN[0],y-ORIGIN[1])
            l=math.hypot(x,y)
            corridor=math.hypot(along+max(0,min(-along,1070)),side)
            if side<-120.:
                gap=min((along-a)**2+(side-b)**2 for a,b in route)**.5
                # Keep dense patches at the tracks. Thin the additional
                # samples over a shorter distance than the pad surrounds.
                corridor=min(corridor,gap*2.8)
            near=min(l,pad,corridor+135)
            if near>1100:
                continue
            kind,top,sd=category(x,y)
            if kind not in (10,20,30):
                continue
            scrub=kind!=10 or vigour<.58
            # One nested sample for both tiers. Patches are a little wider
            # in the distance. Keep the same physical maxima in both tiers.
            density=max(.15,1.-near/1260)
            # Preserve contiguous groves near the working areas. The view
            # scales faster than the number of pixels away from the pads.
            local=max(0.,min(1.,(690.-near)/350.))
            chance=density*(.58 if scrub else 1.06)*min(1.,.5+2*(vigour-.48))
            chance=min(1.,max(chance,local*(.80 if scrub else .98)))
            rank=rng.random()
            if rank>=chance:
                continue
            tier=rank<chance*(.34+.26*local)
            shape=3 if scrub else rng.choices((0,1,2),weights=(.38,.40,.22))[0]
            height=(1.7+3.1*rng.random() if scrub else
                    (7.3+8.*rng.random()+(vigour-.6)*6.)*(1.12 if shape==1 else 1.))
            width=(rng.uniform(2.9,6.4) if scrub else rng.uniform(8.4,13.4))*(1.+.48*(1-density))
            # A45 is a separate 2020 top-of-canopy model. Its standard
            # deviation tempers the adjustment. Use a bounded art prior on
            # ambiguous scrub or missing height, never a 255 m spire.
            if top<255 and sd<255:
                if scrub and kind==10 and top>=10:
                    shape=index%3
                    height+=8
                    width*=2
                weight=max(.36,min(.84,1.-sd/20.))
                if kind!=10:
                    weight*=.25
                height=max(1.25,height+(top-height)*weight)
            # The coverage channel leaves openings within the footprint.
            # Let neighbouring stands in the same grove interlock on both
            # presets. Protect clearances using the larger Low footprint.
            width*=1.12+.24*local
            low_width=min(28.,1.21*width)
            margin=low_width*.55
            if abs(along)<83+margin and abs(side)<84+margin or pad<65+margin:
                continue
            if clearance(e,north)<margin+1.:
                continue
            if reservation.nearest(along,side)[0]<12+margin:
                continue
            # Keep the installed educational telescope's view through
            # the transport reserve clear. One fixed corridor in both
            # tiers, independent of player cameras and launch state.
            # See GroundCamera::pier and research/control.md. The 6 m
            # radius encloses both motors at the vehicle end.
            baseline=math.hypot(1630,715)
            along_optic=baseline+(1630*along+715*side)/baseline
            off_optic=abs(715*along-1630*side)/baseline
            if 0<along_optic<baseline and off_optic<margin+6*along_optic/baseline:
                continue
            # Entry road and cable service access.
            if -800<side<210 and abs(along)<7+margin:
                continue
            fj=(north-meta['firstNorth'])/meta['spacing']
            k=int(fj)
            shore=edge[k]+(edge[k+1]-edge[k])*(fj-k)
            if e>shore-55-margin:
                continue
            heading=rng.random()*math.tau
            # Linear reflectance envelope, not a conversion of index to colour.
            shade=rng.uniform(.84,1.27)
            tint=(15,23,9) if scrub else [(11,19,9),(8,16,9),(10,18,12)][shape]
            rgb=tuple(round(v*shade) for v in tint)
            yield tier,(u+1024)/2048,v/2048,(x,y,width,height,heading,*rgb,shape)


def build(folder,compare=False):
    prepare(compare)
    meta=json.loads((folder/'site.json').read_text())
    plants=list(placements(meta))
    for level in ('','-low'):
        h=surface(folder/f'shar{level}.bin')
        out=bytearray()
        for low,u,v,row in plants:
            if level and not low:
                continue
            x,y,width,*p=row
            if level:
                width=min(28.,1.21*width)
            out.extend(RECORD.pack(x,y,h(u,v)-.16,width,*p))
        count=len(out)//RECORD.size
        name=folder/f'stands{level}.bin'
        name.write_bytes(struct.pack('<4sIII',b'SFOR',1,count,RECORD.size)+out)
        print(name.name,count,'stands',len(out)+16,'bytes')


if __name__=='__main__':
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('--output',default=ROOT/'build/web-data',type=Path)
    arg.add_argument('--compare',action='store_true')
    opts=arg.parse_args()
    defer_heavy_job()
    build(opts.output,opts.compare)
