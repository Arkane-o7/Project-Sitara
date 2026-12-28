"""Measure the two Sentinel-2 scenes near the First Launch Pad.

Read only the small, already pinned TCI blocks from tools/site_data.py.
No imagery or operational assumptions are baked into the player.
"""
import hashlib
import json
import math
from pathlib import Path
from statistics import median
import zlib

import numpy as np
from pyproj import Transformer
from site_data import ROOT, SCENES
from stands import surface

def registration():
    env=json.loads((ROOT/'missions/gaganyaan/environment.json').read_bytes())['fields']
    chart=json.loads((ROOT/'assets/earth/shar.json').read_bytes())
    project=Transformer.from_crs(4326,chart['crs'],always_xy=True)
    def at(prefix):
        return project.transform(env[prefix+'longitude']['value'],env[prefix+'latitude']['value'])
    x0,y0=at('')
    x1,y1=at('first_')
    angle=math.radians(-chart['gridNorthDeg'])
    c,s=math.cos(angle)/chart['scale'],math.sin(angle)/chart['scale']
    east,north=x1-x0,y1-y0
    return dict(east=c*east-s*north,north=s*east+c*north,
                u=(x1-399960)/10,v=(1528340-y1)/10,
                grid_north_deg=chart['gridNorthDeg'],scale=chart['scale'])

def ground(folder,tier,ref):
    site=json.loads((Path(folder)/'site.json').read_bytes())
    if site['crs']!=32644 or site['source']!='A08':
        raise ValueError('Different site projection')
    sample=surface(Path(folder)/('shar'+tier+'.bin'))
    def level(grid_e,grid_n):
        return sample((ref['u']+.1*grid_e)/2048,(ref['v']-.1*grid_n)/2048)
    return level

def scene(date,ref,folder=ROOT/'research/local/site',scenes=SCENES):
    # Column one, rows seven and eight of the Sentinel true-colour COG.
    # Keep only the 2000 m area around G19. Deflate + horizontal predictor.
    parts=[]
    for number,rows in [(78,slice(900,1024)),(89,slice(0,76))]:
        blob=(Path(folder)/f'{date}-{number}.raw').read_bytes()
        digest=next(k[-1] for k in scenes[date][1] if k[0]==number)
        if hashlib.sha256(blob).hexdigest()!=digest:
            raise ValueError('Changed FLP scene')
        raw=np.frombuffer(zlib.decompress(blob),dtype=np.uint8).reshape(1024,1024,3)
        parts.append(raw[rows,:810].cumsum(axis=1,dtype=np.uint8)[:,610:810])
    field=np.concatenate(parts).mean(axis=2)
    def light(grid_e,grid_n):
        x=ref['u']-1024-610-.5+grid_e/10
        y=ref['v']-900-.5-grid_n/10
        x0,y0=math.floor(x),math.floor(y)
        if not 0<=x0<199 or not 0<=y0<199:
            raise ValueError('Outside first pad crop')
        a,b=x-x0,y-y0
        v=field[y0:y0+2,x0:x0+2]
        return float((1-b)*((1-a)*v[0,0]+a*v[0,1])+b*((1-a)*v[1,0]+a*v[1,1]))
    return light

def fit(light):
    # The broad SE streak crosses bright apron edges on either side. Sample
    # strips 10 m apart, reject profiles lacking both independent shoulders.
    profiles=[]
    for distance in range(70,211,10):
        def sample(offset):
            return light((distance+offset)/math.sqrt(2),(offset-distance)/math.sqrt(2))
        values=[sample(n) for n in range(-40,41,5)]
        peak=max(range(4,13),key=lambda i:values[i])
        contrast=values[peak]-max(values[peak-4],values[peak+4])
        if contrast<10:
            continue
        l,m,r=values[peak-1:peak+2]
        if m<=min(l,r) or m<max(l,r):
            continue
        shift=2.5*(r-l)/(2*m-l-r)
        profiles.append((distance,(peak-8)*5+shift,contrast))
    if len(profiles)<5:
        raise ValueError('No stable contrast along candidate diagonal')
    pairs=[(n2-n1)/(t2-t1) for t1,n1,_ in profiles for t2,n2,_ in profiles if t2-t1>=50]
    if not pairs:
        raise ValueError('No independent baselines')
    slope=median(pairs)
    offset=median(n-t*slope for t,n,_ in profiles)
    residual=median(abs(n-offset-t*slope) for t,n,_ in profiles)
    return dict(samples=len(profiles),angle_grid_deg=round(-45+math.degrees(math.atan(slope)),2),
                offset_m=round(offset,2),residual_m=round(residual,2),
                contrast=round(median(v for _,_,v in profiles),1))

def dominant(light):
    """Scan through the pad in steps without specifying a route or facade."""
    best=(-math.inf,0,0)
    for angle in range(-180,180,2):
        c,s=math.cos(math.radians(angle)),math.sin(math.radians(angle))
        for offset in range(-60,61,10):
            levels=[]
            contrasts=[]
            for along in range(90,281,20):
                def stripe(n):
                    return light(along*c-n*s,along*s+n*c)
                middle=stripe(offset)
                levels.append(middle)
                contrasts.append(middle-max(stripe(offset-30),stripe(offset+30)))
            # Prefer bright strips with darker ground on both sides.
            score=median(levels)+1.5*median(contrasts)
            best=max(best,(score,angle,offset))
    return {'angle_grid_deg':best[1],'offset_m':best[2],'response':round(best[0],1)}

if __name__=='__main__':
    ref=registration()
    print('FLP',json.dumps(ref))
    for stamp in ('20260519','20251215'):
        light=scene(stamp,ref)
        print(stamp,'coarse scan',dominant(light),'SE strip',fit(light))
