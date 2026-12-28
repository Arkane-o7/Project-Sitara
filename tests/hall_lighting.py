"""Witness the location of each effective bank against real authored faces."""
import argparse
import json
import math
from pathlib import Path
import subprocess
import sys
from profile import vertices
from yard_scene import ALIGNMENT, add, near, rot, turn
from ground_frame import as_enu, diff, times, unit
from portable import ROOT
sys.path.insert(0,str(ROOT/'blender'))
from approach import LEVELS, east_gallery, Forms


def load_table(probe,folder):
    out=folder/'beam-table.txt'
    subprocess.run([str(probe),str(out)],check=True)
    tables=[[],[]]
    for line in out.read_text().splitlines():
        tier,*values=line.split()
        assert len(values)==10
        tables[int(tier)].append(list(map(float,values)))
    assert list(map(len,tables))==[9,4]
    return tables


def corners(path,recipe,detail):
    x,y,z,a=ALIGNMENT.at(0.)
    pts=[]
    for part,group,v in vertices(path):
        if part=='SVAB' and group in ('lamps','gallery-light'):
            pts.append(turn(-a,diff(v,(x,y,z))))
    if recipe:
        p=Forms(detail)
        east_gallery(p)
        pts.extend(p.layers[('gallery-light','flood')][0])
    return pts


def hardware(assets,tables,recipe):
    x,y,z,yaw=ALIGNMENT.at(0.)
    def local(v):return turn(-yaw,diff(turn(-ALIGNMENT.install,v),(x,y,z)))
    for low,table in enumerate(tables):
        glb=assets/('pad-low.glb' if low else 'pad.glb')
        seen=corners(glb,recipe,not low)
        for row in table:
            u,v,h=local(row[:3])
            p,q,t=local(row[3:6])
            near((p,q),(0,0),'aim')
            assert t<h
            if h>90:
                centre=(u,v,h+.22)
                radii=(.585,.665,.16)
            elif v<0:
                centre=(u,v-.215,h)
                radii=(.185,.158,.16)
            else:
                centre=(u,v+.2,h)
                radii=(.705,.11,.1085)
            for i in range(8):
                vertex=add(centre,[r if i&(1<<j) else -r for j,r in enumerate(radii)])
                error=min(math.dist(vertex,w) for w in seen)
                assert error<.0001,(glb.name,centre,vertex,error)
        print(glb.name,len(table)*8,'fixture corners verified','with east recipe' if recipe else 'from GLB')


def distribution(table):
    # Interleaved azimuths, two other platform radii and independently
    # reconstructed work elevations. Includes the same diffuse allowance.
    x,y,z,a=ALIGNMENT.at(0.)
    means=[]
    samples=[]
    for height in LEVELS:
        layer=[]
        for i in range(24):
            theta=math.tau*(i+.5)/24
            for r in (4.7,6.5):
                pos=turn(ALIGNMENT.install,add((x,y,z),turn(a,(r*math.cos(theta),r*math.sin(theta),height+.8))))
                total=110.
                for bank in table:
                    source=bank[:3]
                    aim=diff(bank[3:6],source)
                    v=diff(pos,source)
                    cd,range_,inside,outside=bank[6:]
                    d=math.hypot(*v)
                    if d>=range_ or v[2]>=0:continue
                    c=sum(i*j for i,j in zip(aim,v))/(d*math.hypot(*aim))
                    lo,hi=map(lambda a:math.cos(math.radians(a)),(outside,inside))
                    s=min(1,max(0,(c-lo)/(hi-lo)))
                    total+=cd*s*s*(3-2*s)*(1-(d/range_)**4)**2*(-v[2])/d**3
                layer.append(total)
        means.append(sum(layer)/len(layer))
        samples.extend(layer)
    print(len(table),'groups, held-out lux means',list(map(round,means)),'extrema',round(min(samples)),round(max(samples)))
    assert 300<=min(means)<=max(means)<=350 and min(samples)>=200 and max(samples)<=500


def field(probe,observations):
    lines=[' '.join(str(v) for v in (*f['eye'],f['gate'],f['range'])) for f in observations]
    out=subprocess.run([str(probe),'--field'],check=True,text=True,
                       input='\n'.join(lines)+'\n',capture_output=True)
    assert len(out.stdout.splitlines())==len(observations)
    for frame,answer in zip(observations,out.stdout.splitlines()):
        fade,cover,fill=map(float,answer.split())
        assert all(0<=v<=1 for v in (fade,cover,fill))
        frame.update(fade=fade,cover=cover,fill=fill)


def frames(probe,path):
    samples=[]
    for label,f in json.loads(path.read_text()).items():
        y=f['yard']
        if not y['live']:continue
        w,x,z,t=f['site']
        origin=rot((w,-x,-z,-t),diff(f['origin'],f['r']))
        for j,lens in enumerate(y['views']):
            eye=add(y['offset'],turn(y['yaw'],lens['eye']))
            samples.append(dict(label=label,step=y['step'],lens=j,eye=eye,gate=y['gate'],
                                origin=origin,range=math.hypot(*origin)))
    field(probe,samples)
    for d in samples:
        if d['step']<6:assert d['fade']==1 and d['cover']>.99 and d['fill']==0,d
        if d['step']>=13:assert d['fade']==0 and d['cover']==0 and d['fill']==1,d
    print(len(samples),'camera states,',sum(d['fade']>0 for d in samples),'within the hall light range.')
    return samples


def desktop_banks(actual,folder):
    executable=ROOT/'build/native'/('Release/hall_lighting.exe' if sys.platform=='win32' else 'hall_lighting')
    tables=load_table(executable,folder)
    samples=[]
    for label,d in actual.items():
        if not d['state'].get('yard',{}).get('live') or d['title'] or d['inspect']:
            assert not d['lamps'],label
            continue
        f=d['state']
        w,x,y,z=f['site']
        origin=rot((w,-x,-y,-z),diff(f['origin'],f['r']))
        eye=diff(times(as_enu(d['eye'],False),.01),origin)
        samples.append(dict(label=label,origin=origin,eye=eye,range=math.hypot(*origin),gate=f['yard']['gate']))
    field(executable,samples)
    lit=dark=0
    for sample in samples:
        name=sample['label']
        d=actual[name]
        lamps=d['lamps']
        table=tables[int(d['low'])]
        if sample['fade']==0:
            assert not lamps,name
            dark+=1
            continue
        assert len(lamps)==len(table),name
        for light,bank in zip(lamps,table):
            at=times(as_enu(light['source'],False),.01)
            near(at,add(sample['origin'],bank[:3]),name+' light',1.e-4)
            near(as_enu(light['beam'],False),unit(diff(bank[3:6],bank[:3])),name+' direction',1.e-6)
            assert abs(light['power']-bank[6]*sample['fade']/125)<.001
            near([light['radius']*.01,light['inner'],light['outer']],bank[7:],name+' optics',1.e-5)
            lit+=1
    assert lit>0 and dark>0
    print(lit,'UE applied lamp transforms and',dark,'culled observations.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('probe',type=Path)
    p.add_argument('scene',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--assets',type=Path,default=ROOT/'build/assets')
    p.add_argument('--recipe',action='store_true',help='supplement older GLBs with east gallery lamp geometry')
    args=p.parse_args()
    tables=load_table(args.probe,args.output.parent)
    for table in tables:distribution(table)
    hardware(args.assets,tables,args.recipe)
    args.output.write_text(json.dumps(dict(tables=tables,frames=frames(args.probe,args.scene)))+'\n')
