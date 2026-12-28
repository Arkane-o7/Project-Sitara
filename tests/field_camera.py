"""Independent eye and look comparison in the ground tangent, in metres."""
from math import atan2,cos,sin,dist
from pathlib import Path
import json
import sys
from ground_frame import add,as_enu,cross,diff,times,unit
from yard_scene import rot,turn,near

ROOT=Path(__file__).resolve().parents[1]


def observe(d,mast,web):
    state=d['state']
    field=state['field']
    w,x,y,z=state['site']
    origin=rot((w,-x,-y,-z),diff(state['origin'],state['r']))
    angle=state['railYaw']
    start=(0.,0.,0.)
    U,V,N=(1.,0.,0.),(0.,1.,0.),(0.,0.,1.)
    if field['at']>=4:
        start=mast['pivot_enu']
        N=unit(add(start,(0.,0.,6378143.6)))
        V=unit(cross(N,diff(mast['sockets']['Park'],start)))
        U=cross(V,N)
    def vector(p):
        return turn(angle,add(add(times(U,p[0]),times(V,p[1])),times(N,p[2])))
    def point(p):return add(add(origin,turn(angle,start)),vector(p))
    label=d['label']
    position=point(add(field['feet'],(0.,0.,1.64)))
    eye=times(as_enu(d['eye'],web),1. if web else .01)
    near(eye,position,label+' eye',.0002)
    if 'mst' in d:near(times(as_enu(d['mst'],web),.01),add(origin,turn(angle,mast['sockets']['Park'])),label+' tower',.0002)
    gap=dist(eye,position)
    if label in ('field-stride','field-turn'):return gap,0.
    dx,dy,dz=diff(field['target'],add(field['feet'],(0.,0.,1.64)))
    pitch=min(.35,max(-.5,atan2(dz,dist((dx,dy),(0.,0.)))+.14))
    flat=unit(vector((dx,dy,0.)))
    normal=vector((0.,0.,1.))
    aim=add(times(flat,cos(pitch)),times(normal,sin(pitch)))
    up=add(times(normal,cos(pitch)),times(flat,-sin(pitch)))
    axis=as_enu(d['forward'],web)
    near(axis,aim,label+' aim',.000004)
    near(as_enu(d['up'],web),up,label+' pitch',.000004)
    return gap,dist(axis,aim)


def check(rows,web=False):
    parts=json.loads((ROOT/'build/assets/assembly.json').read_text())['parts']
    mast=next(p for p in parts if p['id']=='FLP.MST')
    samples=[]
    seen=set()
    for d in rows:
        if 'field' not in d['state']:continue
        seen.add(d['state']['field']['at'])
        samples.append(observe(d,mast,web))
    assert seen==set(range(1,7)),seen
    print(len(samples),'walking views, max eye error (m), forward error:',*(max(v) for v in zip(*samples)))


if __name__=='__main__':
    for arg in sys.argv[1:]:
        folder=Path(arg)
        desktop=list(folder.glob('ground-*.json'))
        rows=[json.loads(f.read_text()) for f in (desktop or folder.glob('*-point*.json'))]
        check(rows,not desktop)
