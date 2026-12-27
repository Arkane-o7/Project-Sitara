"""Validate M1 controller proofs across viewing choices, quality and input cadence."""
import argparse
import json
from pathlib import Path
import shutil
import tempfile
from demonstration import digest,load_rows,plan

ROUTES={'visit':30,'manual':60,'hold':60,'arc':30}
SUSTAINED={'watch':60}
PRESETS={'high':'1920x1080','low':'1280x720'}


def destination(root,route,preset,pass_id=0,cadence=None):
    rate=cadence or (SUSTAINED[route] if route in SUSTAINED else ROUTES[route])
    shot='run'+str(pass_id) if pass_id else 'proof'
    return root/f'{route}-{rate}-{preset}-{PRESETS[preset]}-{shot}'


def proof(path,route):
    log=(path/'probe.log').read_text(errors='replace')
    assert 'SITARA demonstration complete' in log and ': Error:' not in log,path
    index=json.loads((path/'index.json').read_text())
    assert index['route']==route
    entries=load_rows(path/'views.jsonl')
    assert [(int(e['state']['tick']),e['display']['label']) for e in entries]==[
        (tick,label) for tick,_,label in plan(route)]
    assert index['states']=={e['display']['label']:digest(e['state']) for e in entries
                             if e['display']['label']!='-'},path
    for field in ('commands','events'):
        assert index[field]==digest(json.loads((path/(field+'.json')).read_text())),path
    tape=(path/'final.sitara').read_bytes()
    assert tape and any(p.read_bytes()==tape for p in path.glob('*__*.sitara')),path
    return index


def negative_cases(path):
    # Change syntactically valid records one at a time, leaving all the real
    # controller evidence untouched. Reject a failed transfer as well.
    with tempfile.TemporaryDirectory() as name:
        trial=Path(name)
        for file in ('events.json','commands.json','views.jsonl','index.json','probe.log','final.sitara'):
            shutil.copyfile(path/file,trial/file)
        for f in path.glob('*__*.sitara'):
            shutil.copyfile(f,trial/f.name)
        proof(trial,'hold')
        for file in ('events.json','commands.json','views.jsonl','index.json','final.sitara'):
            target=trial/file
            before=target.read_text()
            if file=='views.jsonl':
                rows=load_rows(target)
                rows[0]['state']['seed']+=1
                target.write_text(''.join(json.dumps(r)+'\n' for r in rows))
            elif file=='final.sitara':
                target.write_bytes(before.encode()[:-4])
            else:
                doc=json.loads(before)
                if file=='index.json':doc['states'].pop('title')
                else:doc[0]['tick']=str(int(doc[0]['tick'])+1)
                target.write_text(json.dumps(doc))
            try:proof(trial,'hold')
            except AssertionError:pass
            else:raise ValueError('Accepted damaged '+file)
            target.write_text(before)
        proof(trial,'hold')
    print('Rejected four altered JSON documents and a truncated recording')


def compare(a,b,different_camera=False):
    assert a['commands']==b['commands'] and a['events']==b['events']
    common=set(a['states']).intersection(b['states'])
    if different_camera:
        assert len(common)>=40
    else:
        assert a['states'].keys()==b['states'].keys()
    for sample in sorted(common):
        assert a['states'][sample]==b['states'][sample],sample
    return len(common)


def matrix(root,measurements=False,sustained=False):
    observed={}
    for route,hz in (SUSTAINED if sustained else ROUTES).items():
        base=destination(root,route,'high')
        observed[route]=proof(base,route)
        for preset in PRESETS:
            for number in range(4 if measurements else 1):
                current=destination(root,route,preset,number)
                if base==current:continue
                n=compare(observed[route],proof(current,route))
                assert (current/'final.sitara').read_bytes()==(base/'final.sitara').read_bytes(),current
                print(route,hz,preset,number,n,'identical hashes and byte-identical tape')
    if sustained:return observed
    shared=compare(observed['visit'],observed['manual'],True)
    print('Cinematic 30 / Manual 60',shared,'identical checkpoints and ordered events')
    first=destination(root,'visit','high')/'final.sitara'
    assert first.read_bytes()==(destination(root,'manual','low')/'final.sitara').read_bytes()
    fast=destination(root,'visit','low',cadence=144)
    n=compare(observed['visit'],proof(fast,'visit'))
    assert first.read_bytes()==(fast/'final.sitara').read_bytes()
    print('144 Hz input clock',n,'identical checkpoints')
    return observed


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--measurements',action='store_true')
    args=parser.parse_args()
    negative_cases(destination(args.folder,'hold','high'))
    matrix(args.folder,args.measurements)
