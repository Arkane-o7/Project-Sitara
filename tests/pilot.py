"""Drive a renderer-free client with exactly the bridge protocol used by the worker."""
import json
from pathlib import Path
import subprocess
import sys

p = subprocess.Popen([sys.argv[1]], text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE)
records = []


def send(line, status=0):
    p.stdin.write(line+'\n')
    p.stdin.flush()
    response = json.loads(p.stdout.readline())
    assert response['result']==status, (line,status,response['message'])
    records.append((line,response))
    return response


try:
    snap=send('read')
    assert snap['state']['phase']=='pad' and snap['state']['tick']=='0'
    assert len(snap['state']['parts'])==7
    send('cmd 0 1 1 1 2 0',5)
    send('cmd 0 1 1 1 1 0')
    send('cmd 0 2 1 1 2 0')
    send('cmd 0 3 1 1 3 0')
    send('cmd 0 4 1 4 9 500')
    at=send('advance 1500 2')
    assert at['state']['tick']=='1000' and at['state']['rate']==1
    launched=send('advance 1500 1')
    assert [e['kind'] for e in launched['events']]==['ignition','release']
    assert launched['state']['met']==0 and launched['state']['firing']==3
    save=send('save')['save']
    send('advance 10000 0')
    snap=send('restore '+save)
    assert snap['state']==launched['state']
    assert len(snap['events'])==snap['state']['events']
    assert not send('read')['events']
    split=send('advance 4000 0')
    assert not split['state']['parts'][0]['attached']
    assert split['state']['parts'][0]['r']!=split['state']['r']
    send('restore '+save[:-1],7)
    assert send('read')['state']==split['state']
    fork=send('branch 1200 2')
    assert fork['state']['branch']==2 and fork['state']['met']==0
    end=send('advance 177000 0')
    assert end['state']['phase']=='orbit' and end['state']['turns']>=1
    send('cmd nonsense',1)
    assert send('reset')['state']['phase']=='pad'
finally:
    p.stdin.close()
    assert p.wait(timeout=5)==0
if len(sys.argv)>2:
    Path(sys.argv[2]).write_text(json.dumps(records,indent=1))
print(f'{len(records)} bridge transactions passed. Inertial snapshots and replay parsed as JSON.')
