"""Exercise flight-linked resources and switch authority through the public pilot."""
from pathlib import Path
import json
import zlib
import math
import subprocess
import sys

exe=Path(sys.argv[1])
args=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
process=subprocess.Popen(args,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
tick=seq=0
events=[]
def read(line,code=0):
    global tick,seq
    process.stdin.write(line+'\n')
    process.stdin.flush()
    reply=json.loads(process.stdout.readline())
    assert reply['result']==code,(line,reply['message'])
    events.extend(reply['events'])
    s=reply['state']
    tick=int(s['tick'])
    seq=s['sequence']
    return reply
def step(to,stop=0):
    return read(f'advance {to} {stop}')['state']
def act(action,value=0,target=1,who=1,code=0):
    return read(f'cmd {tick} {seq+1} {who} {target} {action} {value}',code)['state']
def check(h):
    assert 0<=h['charge']<=1 and h['oxygenKg']>=0 and h['waterKg']>=0
    assert h['airPa']>h['o2Pa']+h['co2Pa']>0
    assert h['powered'] and h['deployed']==1
    assert h['radio'] and not h['alarms']
    assert abs(h['energyResidualJ'])<.01 and abs(h['massResidualKg'])<1.e-7
try:
    initial=read('read')['state']['habitat']
    assert initial['external'] and initial['charge']==1 and initial['deployed']==0
    act(21,-4,code=5)
    act(1)
    act(2)
    act(3,target=3)
    count=step(800)
    assert count['habitat']['external'] and count['habitat']['waterKg']==26
    start=step(1200)
    assert not start['habitat']['external']
    sep=step(17568)
    assert sep['phase']=='transfer' and sep['habitat']['deployed']==0
    half=step(tick+420)
    assert math.isclose(half['habitat']['deployed'],.5)
    deployed=step(tick+420)
    check(deployed['habitat'])
    assert deployed['habitat']['charge']<1
    certified=step(178000)
    assert certified['phase']=='orbit'
    check(certified['habitat'])
    names=[e['kind'] for e in events]
    for key in ('array-deploy','array-online','orbit-certified','eclipse-entry','eclipse-exit'):
        assert names.count(key)>=1,(key,names)
    assert names.count('array-deploy')==names.count('array-online')==1
    saved=read('save')['save']
    # Intact prior-model tapes must never be silently reinterpreted or
    # overwrite live progress, even when their commands would still parse.
    prior='9c0182d9f84e6889f8748b033f7c8783c8674ec050bc54eb017d44dc2b34e4ee'
    old=saved.split('#')[0].replace(certified['model'],prior)
    foreign=old+'#'+str(zlib.crc32(old.encode()))
    rejected=read('restore '+foreign,8)
    assert 'revision' in rejected['message'] and rejected['state']==certified
    assert read('save')['save']==saved
    # No authority, malformed selection, duplicate and paused commands.
    act(21,-4,who=4,code=6)
    act(21,-4,target=3,code=6)
    for v in (0,3,1.5,-512,1.e10):act(21,v,code=1)
    act(22,code=5)
    act(7,target=4)
    hold=read('read')['state']
    act(21,-4,code=5)
    assert step(tick+1000)==hold
    act(8,target=4)
    low=act(21,-4)
    assert not (low['habitat']['switches']&4)
    act(21,-4,code=5)
    # A caution interrupts acceleration. Eclipse and other edges may occur first.
    act(9,1000,target=4)
    until=tick+40000
    while tick<until:
        was=tick
        s=step(until,1)
        assert tick>was
        if s['habitat']['alarms']&8:break
    high=s['habitat']
    assert high['alarms']&8 and s['rate']==1 and high['co2Pa']>550
    assert not high['ack'] and events[-1]['kind']=='cabin-alarm'
    acknowledged=act(22)
    assert acknowledged['habitat']['ack']&8 and acknowledged['habitat']['alarms']&8
    assert step(tick+200)['habitat']['co2Pa']>high['co2Pa']
    act(21,4)
    clean=step(tick+25000)
    check(clean['habitat'])
    assert not clean['habitat']['ack']
    off=act(21,-64)
    assert not off['habitat']['powered'] and not off['habitat']['radio']
    dark=step(tick+40)
    assert dark['habitat']['alarms']&1 and not dark['range']['contact']
    act(21,64)
    act(21,32)
    busy=step(tick+20)['habitat']
    act(21,-32)
    ready=step(tick+20)['habitat']
    assert busy['demandW']-ready['demandW']==520
    assert busy['powered'] and ready['radio']
    act(21,-16)
    quiet=step(tick+20)['habitat']
    assert quiet['powered'] and not quiet['radio']
    act(21,16)
    assert read('restore '+saved)['state']==certified
    print('Flight deployment, eclipse, circuit authority, pause, alarm, retry, radio and restore passed.')
    print('Certified nominal orbit',certified['tick'],'charge',round(certified['habitat']['charge'],4),
          'oxygen kg',round(certified['habitat']['oxygenKg'],4),'CO2 Pa',round(certified['habitat']['co2Pa'],2))
finally:
    process.stdin.close()
    assert process.wait(timeout=10)==0
