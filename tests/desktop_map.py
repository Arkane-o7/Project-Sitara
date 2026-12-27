"""Confirm the game controller, map samples and live targets against the CLI."""
import json
import math
import itertools
import subprocess
from pathlib import Path
import sys
from portable import run, PILOT

def check_render(root,s,i):
    f,p=s['state'],s['forecast']
    lon=math.radians(s['yaw'])+f['rotation']
    lat=math.radians(s['tilt'])
    scale=640/math.tan(math.radians(s['fov'])/2)
    rgb=subprocess.check_output(['magick',root/f'orbit-{i:02}.png','-depth','8','rgb:-'])
    assert len(rgb)==1280*720*3
    def has(x,y,color):
        for j in range(y-3,y+4):
            for k in range(x-3,x+4):
                idx=(j*1280+k)*3
                if all(abs(a-b)<5 for a,b in zip(rgb[idx:idx+3],color)):
                    return True
        return False
    # Reproject from longitude and latitude, independent of the game view matrix.
    for ground,color in ((False,(255,177,93)),(True,(111,237,242))):
        good=total=hidden=leaks=0
        for j in range(0,len(p['path'])-7,7):
            k=j+(4 if ground else 1)
            a,b,c=p['path'][k:k+3]
            r=math.hypot(a,b,c)/f['radius']
            dl=math.atan2(b,a)-lon+(f['rotation'] if ground else 0)
            phi=math.atan2(c,math.hypot(a,b))
            depth=r*(math.sin(phi)*math.sin(lat)+math.cos(phi)*math.cos(dl)*math.cos(lat))
            x=round(640+scale*r*math.cos(phi)*math.sin(dl)/(3.4-depth))
            y=round(360-scale*r*(math.sin(phi)*math.cos(lat)-math.cos(phi)*math.cos(dl)*math.sin(lat))/(3.4-depth))
            if not (270<x<1008 and 83<y<618): continue
            if 3.4*depth+math.sqrt((3.4**2-1)*max(0,r*r-1))>.99999:
                total+=1
                good+=has(x,y,color)
            elif depth<-.15:
                hidden+=1
                leaks+=has(x,y,color)
        print(i,'ground' if ground else 'coast','visible',good,'/',total,'far coincidences',leaks,'/',hidden)
        assert total>=45 and good>=.78*total and hidden>40 and leaks<.14*hidden

def check(root):
    log=(root/'probe.log').read_text(errors='replace')
    assert 'SITARA orbital map complete' in log and ': Error:' not in log
    shots=[json.loads((root/f'orbit-{i:02}.json').read_text()) for i in range(24)]
    for i,s in enumerate(shots):
        f=s['state']
        if i in (1,2,3,4,21):
            assert 'forecast' not in s
            continue
        p=s['forecast']
        print(i,f['tick'],f['phase'],p['target'],p['status'],s['layer'],s['preview'])
        assert p['tick']==f['tick'] and p['events']==f['events']
        assert p['model']==f['model']
        target=next((v for v in f['parts'] if v['id']==p['target']),f)
        assert math.dist(target['r'],p['path'][1:4])<1.e-4
        if i!=15:
            captions=s['labels']
            for a,b in itertools.combinations(captions,2):
                assert (a['x']+a['width']<=b['x'] or b['x']+b['width']<=a['x'] or
                        abs(a['y']-b['y'])>23),(i,a,b)
            if i in (7,8,19,20):
                assert any(a['name']=='Orbital module' for a in captions)
                check_render(root,s,i)
            assert abs(s['fov']-2*math.degrees(math.atan(1280/1440/s['focal'])))<1e-4
    assert shots[0]['forecast']['status']=='restrained'
    assert shots[1]['state']==shots[0]['state']
    assert [s['view'] for s in shots[2:6]]==[7,8,9,9]
    assert shots[5]['forecast']['target']=='HS.1'
    assert 'surface' in shots[6]['lost'] and shots[6]['forecast']['target']=='stack'
    assert not shots[7]['lost'] and shots[7]['state']['phase']=='transfer'
    assert all(s['state']==shots[8]['state'] for s in shots[9:17])
    assert shots[9]['preview']==4 and not shots[10]['follow']
    assert abs(shots[10]['yaw']-shots[9]['yaw'])>2 and shots[11]['zoom']>1
    assert [s['layer'] for s in shots[11:14]]==[0,1,2]
    assert shots[14]['follow'] and shots[14]['zoom']==1 and not shots[14]['preview']
    assert shots[15]['study'] and not shots[16]['study']
    assert shots[8]['forecast']==shots[18]['forecast']
    assert shots[17]['forecast']==shots[20]['forecast']
    assert shots[17]['state']==shots[20]['state']
    assert shots[17]['state']['phase']=='orbit' and shots[17]['state']['turns']>=1
    assert shots[22]['state']['altitude']>400000 and shots[22]['forecast']['status']=='surface'
    assert shots[22]['state']['phase']=='failed'
    commands=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']
    for i in [5,6,7,8,17]:
        commands.extend(['advance '+shots[i]['state']['tick']+' 0','forecast '+('1' if i==5 else '0')])
    cli=run(PILOT,commands)
    for i,ref in zip([5,6,7,8,17],cli[4::2]):
        for key in ('path','history'):
            a,b=ref['forecast'][key],shots[i]['forecast'][key]
            assert len(a)==len(b) and all(abs(x-y)<.0001 for x,y in zip(a,b))
    print('Unreal map tick, selection, forecast, full orbit, disk restore and failed insertion passed.')

if __name__=='__main__':
    check(Path(sys.argv[1]))
