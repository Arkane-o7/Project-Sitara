"""Exercise store and forward, local link isolation and a real missed contact."""
from pathlib import Path
import json
import math
import subprocess
import sys

exe=Path(sys.argv[1])
cmd=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
process=subprocess.Popen(cmd,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
tick=sequence=0
log=[]
def read(line,code=0):
    global tick,sequence
    process.stdin.write(line+'\n')
    process.stdin.flush()
    data=json.loads(process.stdout.readline())
    assert data['result']==code,(line,data['message'])
    tick=int(data['state']['tick'])
    sequence=data['state']['sequence']
    log.extend(data['events'])
    return data
def step(end,stop=0):
    return read(f'advance {end} {stop}')['state']
def issue(action,value=0,actor=1,target=1,code=0):
    return read(f'cmd {tick} {sequence+1} {actor} {target} {action} {value}',code)['state']
def role(value,who=1):
    return issue(11,value,who,3)
def call(via=0,code=0):
    return issue(23,via,6,3,code)['network']
def check_packet(packet,state):
    assert packet['tick']==state['tick']
    h=state['habitat']
    for key in ['airPa','co2Pa','charge','kelvin','drawnW','alarms']:
        assert h[key]==packet[key],(key,h[key],packet[key])

try:
    initial=read('read')['state']
    assert 'network' in initial, 'missing network and pass state'
    assert not initial['network']['active']
    issue(23,0,6,3,6)
    issue(1)
    issue(2)
    issue(3,target=3)
    issue(9,1000,target=4)
    step(17569)
    assert read('read')['state']['network']['active']
    base=step(178000)
    assert base['phase']=='orbit'
    assert not base['network']['station']
    start=read('save')['save']
    local=base['range']['packet']
    plan=read('forecast 0')['forecast']
    first,second=plan['windows'][:2]
    assert first[0]==1 and second[0]==0
    aos,los,shar=[178000+math.ceil(20*d) for d in [first[1],first[2],second[1]]]
    print('Forecast edges',aos,los,shar)
    s1,s2=base['network']['stations']
    assert 0<=s2['azimuth']<360 and 0<=s1['azimuth']<360
    assert abs(int(s1['edge'])-shar)<=1 and abs(int(s2['edge'])-aos)<=1
    issue(23,0,1,3,6)
    issue(24,code=5)
    role(6)
    call(1.5,1)
    issue(4,0,6,3,6)
    issue(21,-16,6,1,6)
    assert call(1)['stage']=='queued'
    call(0,5)
    assert issue(25,0,6,3)['network']['stage']=='idle'
    assert call(2)['stage']=='queued'
    assert not step(aos-1)['network']['station']
    hit=step(los,3)
    n=hit['network']
    assert tick==aos and n['station']==2 and n['stage']=='uplink' and hit['rate']==1
    assert not n['fresh'] and not hit['range']['contact'] and hit['range']['packet']==local
    assert n['stations'][1]['elevation']>0 and n['stations'][0]['elevation']<0
    assert n['stations'][1]['visible'] and not n['stations'][0]['visible']
    delay=math.ceil(20*(.2+n['stations'][1]['range']/299792458))
    assert int(n['due'])==aos+delay and delay==5
    assert int(n['stations'][1]['edge'])==los and n['passes']==base['network']['passes']+1
    assert n['asked'] is None and n['report'] is None
    issue(7,0,6,4)
    assert int(step(los)['tick'])==aos
    issue(8,0,6,4)
    role(1,6)
    # Cutting the receiver part way through an uplink loses that attempt.
    step(aos+2)
    off=issue(21,-16)
    assert off['network']['stage']=='queued' and not off['network']['station']
    assert off['network']['interruptions']==1
    assert step(aos+30)['network']['asked'] is None
    resumed=issue(21,16)
    assert resumed['network']['stage']=='uplink' and resumed['network']['station']==2
    assert resumed['network']['passes']==n['passes']
    pending=read('save')['save']
    arrived=step(aos+35)
    assert arrived['network']['stage']=='readback' and arrived['network']['asked']==str(tick)
    issue(7,0,target=4)
    issue(24,code=5)
    issue(8,0,target=4)
    issue(24,actor=6,code=6)
    sample=step(aos+100-(aos%10))
    assert not sample['range']['fresh']
    packet=step(tick+5)['network']
    assert packet['fresh'] and packet['latest']['station']==2
    check_packet(packet['latest'],sample)
    assert int(packet['latest']['received'])==tick
    # The answer straddles actual loss of visibility. Never invent a delivery.
    before=step(los-2)
    reply=issue(24)
    assert reply['network']['stage']=='downlink' and reply['network']['report'] is None
    check_packet(reply['network']['stored'],before)
    missed=step(los)
    assert missed['network']['stage']=='stored' and missed['network']['interruptions']==2
    assert not missed['network']['fresh'] and not missed['network']['station']
    assert missed['network']['report'] is None
    tape=read('save')['save']
    stale=step(shar-1)
    assert stale['network']['latest']==missed['network']['latest']
    # A crew report may return through the other station.
    assert step(shar)['network']['station']==1
    assert step(shar+4)['network']['report'] is None
    done=step(shar+5)
    report=done['network']['report']
    check_packet(report,before)
    assert report['station']==1 and report['received']==str(shar+5)
    assert done['network']['completed']==1 and done['network']['stage']=='received'
    assert not done['network']['stored']
    assert done['habitat']['co2Pa']!=report['co2Pa']
    events=[e['kind'] for e in log]
    for name in ['signal-acquired','signal-lost','call-queued','call-cancelled',
                 'uplink-sent','call-received','readback-recorded','readback-sent','readback-received']:
        assert name in events,name
    assert events.count('radio-interrupted')==2
    for saved,expected,target in [(pending,arrived,aos+35),(tape,done,shar+5)]:
        read('restore '+saved)
        assert step(target)==expected
    # A future input at the horizon sees exactly the same link as an
    # immediate one at that tick. Compare responses and event order.
    read('restore '+start)
    role(6)
    def queue_now():
        return read(f'cmd {aos} {sequence+1} 6 3 23 2')
    queue_now()
    future=step(aos+5)
    expected=log[-3:]
    read('restore '+start)
    role(6)
    step(aos)
    queue_now()
    assert step(aos+5)==future and log[-3:]==expected
    # A pinned route must not send through a different station.
    read('restore '+start)
    role(6)
    call(1)
    assert step(aos+200)['network']['stage']=='queued'
    assert step(shar)['network']['stage']=='uplink'
    assert step(shar+5)['network']['asked']==str(shar+5)
    # An entire silent pass is counted only when relevant to this route.
    read('restore '+start)
    issue(21,-16)
    role(6)
    call(2)
    shut=step(los+1)['network']
    assert shut['stage']=='queued' and shut['missed']==1 and shut['station']==0
    assert 'call-missed' in [e['kind'] for e in log]
    assert step(shar+14000)['network']['missed']==1
    print('Queued call, power interruptions, delayed telemetry, missed reply, live retry and two restores passed')
finally:
    process.stdin.close()
    process.wait(timeout=10)
