"""Drive a night slew, a broken observation and one complete sunlit fix."""
import argparse
import json
import math
from pathlib import Path

from portable import run

START,LOCK,SUN,FIX,END=178100,179095,235369,235768,237200
# Tick, control, observation label and the corresponding simulation command if any.
exercise=[
    (START,'G','guide',None),
    (START,'Gamepad_DPad_Down','trackRow',None),
    (START,'Down','windowRow',None),
    (START,'Gamepad_FaceButton_Bottom','turn',(1,26,4)),
    (START,'Enter','sameTarget',None),
    (START,'SpaceBar','waiting',(4,7,0)),
    (START,'E','refusePower',None),
    (START,'SpaceBar','running',(4,8,0)),
    (START,'Gamepad_FaceButton_Left','armed',(1,21,32)),
    (START+60,'Z','wings',None),
    (LOCK-1,'-','approach',None),
    (LOCK,'Gamepad_FaceButton_Top','locked',None),
    (LOCK+100,'-','night',None),
    (SUN-1,'-','dim',None),
    (SUN,'-','day',None),
    (SUN+198,'-','partial',None),
    (SUN+198,'E','interrupt',(1,21,-32)),
    (SUN+199,'E','restart',(1,21,32)),
    (FIX-1,'-','almost',None),
    (FIX,'-','fix',None),
    (FIX,'F8','reviewGuide',None),
    (FIX,'F8','resumeGuide',None),
    (FIX,'Down','driftRow',None),
    (FIX,'Right','holdRow',None),
    (FIX,'W','refuseTrim',None),
    (FIX,'Enter','capture',(1,26,1)),
    (FIX,'R','selectAxis',None),
    (FIX,'Gamepad_RightShoulder','trim',(1,27,2)),
    (END,'-','settled',None),
    (END,'Gamepad_FaceButton_Right','leaveGuide',None),
    (END,'Gamepad_RightTrigger','returnGuide',None),
    (END,'Gamepad_LeftTrigger','realTime',(4,9,1)),
    (END,'F4','fromGuide',None),
    (END,'F4','systemsClosed',None),
    (END,'G','again',None),
    (END,'G','leaveWindow',None),
    (END,'F5','save',None),
    (END,'U','-',None),
    (END,'F6','report',None)]


def steps(visit):
    assert visit[-4]==(START,'L','orbit')
    rows=visit[:-3]+[(tick,key,name) for tick,key,name,_ in exercise]
    rows.extend((t,'-','-') for t in range(START+2400,END,2400))
    return sorted(rows,key=lambda row:row[0])


def check_slew(s,events,start=START,lock=LOCK,fix=FIX):
    def a(label):
        return s[label]['steering']
    assert a('guide')['mode']=='drift' and a('guide')['active']
    assert s['turn']==s['sameTarget'] and a('turn')['mode']=='window'
    assert s['turn']['q']==s['guide']['q'] and s['turn']['rate']==10
    assert s['waiting']==s['refusePower'] and s['waiting']['paused'] and not s['running']['paused']
    assert s['armed']['habitat']['switches']&32 and not s['running']['habitat']['switches']&32
    assert not a('approach')['locked'] and a('locked')['lockTick']==str(lock)
    assert a('turn')['errorDeg']>a('wings')['errorDeg']>a('locked')['errorDeg']
    assert s['locked']['rate']==1 and s['night']['rate']==1000
    assert a('night')['sight']['steady'] and a('night')['sight']['sunDeg']<0
    assert not a('dim')['sight']['daylight'] and a('day')['sight']['daylight']
    assert a('day')['exposure']==.05 and s['day']['rate']==1
    assert a('partial')['exposure']==9.95 and a('almost')['exposure']==9.95
    assert a('interrupt')['exposure']==a('restart')['exposure']==0
    assert a('almost')['fix'] is None and a('fix')['observed']==str(fix)
    assert a('fix')['sight']==a('fix')['fix']==a('settled')['fix']
    assert s['fix']==s['resumeGuide']==s['refuseTrim']
    assert a('capture')['mode']=='hold' and a('capture')['errorDeg']<1e-7
    assert math.isclose(a('trim')['errorDeg'],5) and s['capture']['q']==s['trim']['q']
    assert s['realTime']['rate']==1 and s['realTime']['requested']==1
    assert a('settled')['locked'] and a('settled')['errorDeg']<.5
    assert a('settled')['spentKg']>a('fix')['spentKg']>a('locked')['spentKg']>0
    for row in s.values():
        if int(row['tick'])>=start:
            assert abs(row['mass']+row['steering']['spentKg']-s['guide']['mass'])<1e-7
    assert [e['kind'] for e in events if e['kind'].startswith(('attitude-','earth-'))]==[
        'attitude-mode','attitude-locked','earth-observed','attitude-mode','attitude-trim','attitude-locked']


def verify(ui,s,events):
    check_slew(s,events)
    for label in ('guide','turn','locked','fix','resumeGuide','capture','settled','returnGuide'):
        assert ui[label]['guide'] and ui[label]['seat'] and ui[label]['port']==1
        assert not ui[label]['directed'] and not ui[label]['menu']
    assert not ui['wings']['seat'] and ui['wings']['guide'] and ui['wings']['view']==0
    assert not ui['reviewGuide']['guide'] and ui['reviewGuide']['replay']
    assert not ui['leaveGuide']['guide'] and not ui['leaveWindow']['guide']
    for label,index in [('trackRow',2),('windowRow',4),('driftRow',0),('holdRow',1),('returnGuide',1)]:
        assert ui[label]['guideRow']==index
    assert ui['selectAxis']['guideAxis']==2
    assert ui['fromGuide']['systems'] and not ui['fromGuide']['guide']
    assert not ui['systemsClosed']['systems'] and ui['again']['guide']
    assert 'resume' in ui['refusePower']['notice'].lower()
    assert 'hold' in ui['refuseTrim']['notice'].lower()
    print('Window sight checked at both light levels, interruption, recovery, trim and menu')


def reference(exe,quick=False):
    # Starting the count a minute earlier changes the Sun relative to the
    # orbital plane. The quick-start sunlight edge is 70 ticks later in MET.
    now=0 if quick else 1200
    end=END-1200 if quick else END
    lines=[f'advance {now} 0',f'cmd {now} 1 1 1 1 0',f'cmd {now} 2 1 1 2 0',
           f'cmd {now} 3 1 3 3 0',f'cmd {now} 4 1 4 9 1000']
    seq=4
    labels={}
    for tick,_,name,command in exercise:
        if quick:
            tick-=1130 if SUN-1<=tick<=FIX else 1200
        if tick>now:
            lines.append(f'advance {tick} 0')
            now=tick
        if command:
            target,action,value=command
            seq+=1
            lines.append(f'cmd {tick} {seq} 1 {target} {action} {value}')
        if name=='save':
            lines.append('save')
        if name!='-':
            labels[name]=len(lines)-1
    # Extra power, role and empty-sky cases for the pure presentation test.
    labels['unpowered']=len(lines)+1
    labels['restored']=len(lines)+2
    labels['noIntercept']=len(lines)+4
    labels['ground']=len(lines)+5
    lines.extend([f'cmd {end} {seq+1} 1 1 21 -64',f'advance {end+1} 0',
                  f'cmd {end+1} {seq+2} 1 1 21 64',f'cmd {end+1} {seq+3} 1 1 26 2',
                  f'advance {end+4000} 0',f'cmd {end+4000} {seq+4} 1 3 11 6'])
    rows=run(exe,lines)
    states={name:rows[i]['state'] for name,i in labels.items()}
    assert run(exe,['restore '+rows[labels['save']]['save']])[0]['state']==states['report']
    epochs=(176900,177895,234638) if quick else (START,LOCK,FIX)
    check_slew(states,[e for row in rows[:labels['save']+1] for e in row['events']],*epochs)
    p=states['fix']['steering']['fix']
    assert (round(p['latitude'],2),round(p['longitude'],2))==((7.27,50.74) if quick else (7.35,50.54))
    assert not states['unpowered']['habitat']['powered'] and states['restored']['habitat']['powered']
    assert not states['noIntercept']['steering']['sight']['hit'] and states['ground']['role']==6
    return states


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native',type=Path,required=True)
    parser.add_argument('--frames',action='store_true')
    parser.add_argument('--quick',action='store_true',help='Start the count immediately as in the browser test')
    args=parser.parse_args()
    data=reference(args.native,args.quick)
    print(json.dumps(data) if args.frames else f'{len(data)} pointing states, interrupted exposure and restored fix verified')
