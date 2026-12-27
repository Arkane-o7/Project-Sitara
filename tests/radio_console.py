"""A radio exercise for the two players. --native validates the input trace only."""
import argparse
import json
from pathlib import Path

from portable import run

START,AOS,LOS,RETURN=178100,196728,207085,240825
# Expected simulation inputs are independent of the controller adapters.
# Columns are world tick, key, view label and optional (target, action, value).
exercise=[
    (START,'K','local',(3,11,2)),
    (START,'T','links',(3,11,6)),
    (START,'Gamepad_DPad_Left','kourou',None),
    (START,'Enter','booking',(3,23,2)),
    (START,'Right','lockedRoute',None),
    (START,'Enter','cancelled',(3,25,0)),
    (START,'Gamepad_FaceButton_Bottom','queued',(3,23,2)),
    (START,'SpaceBar','waiting',(4,7,0)),
    (START,'K','refuseRole',None),
    (START,'Escape','refuseExit',None),
    (START,'Enter','refuseCancel',None),
    (START,'SpaceBar','running',(4,8,0)),
    (START,'F5','radioSave',None),
    (START,'F9','-',None),
    (START,'Enter','radioLoad',None),
    (START,'F8','reviewRadio',None),
    (START,'F8','backRadio',None),
    (AOS-1,'-','beforeLink',None),
    (AOS,'-','carrier',None),
    (AOS+4,'-','propagating',None),
    (AOS+5,'-','asked',None),
    (AOS+6,'Enter','wrongEnd',None),
    (AOS+7,'-','firstData',None),
    (AOS+9,'Gamepad_LeftShoulder','crew',(3,11,1)),
    (LOS-2,'Enter','readback',(1,24,0)),
    (LOS,'-','stored',None),
    (LOS+1,'K','quiet',(3,11,6)),
    (RETURN,'-','retry',None),
    (RETURN+4,'-','stillPending',None),
    (RETURN+5,'-','delivered',None),
    (RETURN+10,'-','freshLink',None),
    (RETURN+12,'Gamepad_FaceButton_Right','leaveRadio',(3,11,1)),
    (RETURN+12,'Gamepad_LeftTrigger','reopen',(3,11,6)),
    (RETURN+12,'T','backSeat',(3,11,1)),
    (RETURN+12,'F5','save',None),
    (RETURN+12,'U','-',None),
    (RETURN+12,'F6','report',None)]


def steps(visit):
    assert visit[-4]==(START,'L','orbit')
    rows=visit[:-3]+[(tick,key,name) for tick,key,name,_ in exercise]
    rows.extend((t,'-','-') for t in range(START+4800,RETURN,4800))
    return sorted(rows,key=lambda row:row[0])


def check_packets(s,events):
    def net(label):
        return s[label]['network']
    assert s['links']['role']==6 and s['local']['role']==2
    assert net('links')['stations'][1]['edge']==str(AOS)
    assert net('booking')['stage']=='queued' and net('booking')['route']==2
    assert s['booking']==s['lockedRoute'] and net('cancelled')['stage']=='idle'
    assert s['waiting']['paused'] and s['waiting']==s['refuseRole']==s['refuseExit']==s['refuseCancel']
    assert s['running']==s['radioSave']==s['radioLoad']==s['reviewRadio']==s['backRadio']
    assert net('beforeLink')['stage']=='queued' and not net('beforeLink')['station']
    assert net('carrier')['stage']=='uplink' and net('carrier')['station']==2
    assert net('propagating')['due']==str(AOS+5) and net('asked')['stage']=='readback'
    assert s['carrier']['rate']==s['asked']['rate']==1 and s['beforeLink']['rate']==1000
    assert net('asked')['latest']==net('links')['latest'] and not net('asked')['fresh']
    assert net('wrongEnd')['stored'] is None and net('wrongEnd')['stage']=='readback'
    assert net('firstData')['fresh'] and net('firstData')['latest']['tick']==str(AOS+2)
    assert not s['firstData']['range']['contact']
    assert s['firstData']['range']['packet']==s['links']['range']['packet']
    assert s['crew']['role']==1 and net('readback')['stage']=='downlink'
    assert net('stored')['stored']['tick']==str(LOS-2) and net('stored')['stage']=='stored'
    assert net('quiet')['interruptions']==1 and not net('quiet')['fresh']
    assert net('retry')['stage']=='downlink' and net('retry')['station']==1
    assert net('stillPending')['report'] is None and net('delivered')['completed']==1
    report=net('delivered')['report']
    assert report['tick']==str(LOS-2) and report['received']==str(RETURN+5) and report['station']==1
    for field in ('charge','airPa','co2Pa','kelvin','drawnW','alarms'):
        assert report[field]==s['readback']['habitat'][field],field
    assert report['charge']!=s['delivered']['habitat']['charge']
    assert net('freshLink')['latest']['tick']==str(RETURN+5) and net('freshLink')['fresh']
    assert s['leaveRadio']['role']==s['backSeat']['role']==1 and s['reopen']['role']==6
    assert [e['kind'] for e in events if int(e['tick'])>=START and
            e['kind'].startswith(('call-','readback-','radio-','uplink-'))]==[
        'call-queued','call-cancelled','call-queued','uplink-sent','call-received',
        'readback-recorded','readback-sent','radio-interrupted','readback-sent','readback-received']


def verify(ui,s,events):
    check_packets(s,events)
    assert ui['local']['desk'] and not ui['links']['desk']
    for k in ('links','crew','stored','delivered','reopen','radioLoad','backRadio'):
        assert ui[k]['radio'] and not ui[k]['menu'],(k,ui[k])
    assert ui['reviewRadio']['replay'] and not ui['reviewRadio']['radio']
    assert ui['radioSave']['menu']
    assert not ui['leaveRadio']['radio'] and not ui['backSeat']['radio']
    for k in ('kourou','lockedRoute','radioLoad','crew','quiet'):
        assert ui[k]['radioRoute']==2
    for k in ('refuseRole','refuseExit','refuseCancel'):
        assert 'resume' in ui[k]['notice'].lower()
    assert 'crew' in ui['wrongEnd']['notice'].lower()
    print('Ground and crew controls checked through one interrupted and one received reply')


def reference(exe):
    # Match the visit's launch epoch without exercising the walk in the pilot.
    lines=['advance 1200 0','cmd 1200 1 1 1 1 0','cmd 1200 2 1 1 2 0',
           'cmd 1200 3 1 3 3 0','cmd 1200 4 1 4 9 1000']
    seq,role,now=4,1,1200
    labels={}
    for tick,_,label,command in exercise:
        if tick>now:
            lines.append(f'advance {tick} 0')
            now=tick
        if command:
            target,action,value=command
            seq+=1
            lines.append(f'cmd {tick} {seq} {role} {target} {action} {value}')
            if action==11:
                role=value
        if label=='radioSave':
            lines.append('save')
        if label!='-':
            labels[label]=len(lines)-1
    rows=run(exe,lines)
    states={name:rows[i]['state'] for name,i in labels.items()}
    restored=run(exe,['restore '+rows[labels['radioSave']]['save']])[0]
    assert restored['state']==states['radioLoad']
    check_packets(states,[e for row in rows for e in row['events']])
    return states


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native',type=Path,required=True)
    parser.add_argument('--frames',action='store_true')
    args=parser.parse_args()
    data=reference(args.native)
    print(json.dumps(data) if args.frames else f'{len(data)} reference states, queued restore and interrupted reply verified')
