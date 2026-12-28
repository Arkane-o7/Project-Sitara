"""Cross-check real UE room widgets, rendered poses and live link transitions."""
from datetime import datetime,timezone
from pathlib import Path
import json
import math
import sys

out=Path(sys.argv[2])
log=(out/'probe.log').read_text(errors='replace')
assert 'SITARA room complete' in log and ': Error:' not in log
assert 'SITARA room desks=38 chairs=76 operators=41 tracker=' in log
shots=[json.loads((out/f'room-{i:02}.json').read_text()) for i in range(202)]
by={r['label']:r for r in shots}
assert len(by)==len(shots)
for row in shots:
    if not row['room']:continue
    s=row['state']
    r=s['range']
    assert row['sample']==(r['packet']['tick'] if r['packet'] else '-'),row['label']
    assert row['optical']==r['optical']['visible'] and row['lost']!=row['optical']
    if row['optical']:assert row['lens']>=math.degrees(2*math.atan(.0016))-1e-6
    assert row['fresh']==r['fresh']
    assert row['utc']==datetime.fromtimestamp(int(s['epoch']+s['world']),timezone.utc).strftime('%H:%M:%S')
    t=abs(math.floor(s['met']))
    assert row['met']=='T'+('-' if s['met']<0 else '+')+f'{t//3600:02d}:{t//60%60:02d}:{t%60:02d}',row['label']
    assert row['feed']>0 and row['atlas']>0
    assert abs(math.hypot(*row['direction'])-1)<1e-5

def state(key):return by[key]['state']
assert by['gallery']['room']=='Gallery' and by['gallery']['hud'] and not by['clear']['hud']
assert state('poll')['range']['approved']==30
assert by['reference']['room']=='Reference'
assert math.dist(by['reference']['eye'],(-2259.059,-8.982,855.705))<.02
for name in ('aisle','director','vehicle','wall','front'):
    assert by[name]['room'].lower()==name and not by[name]['hud']
assert by['back']['room']=='Wall'
assert math.dist(by['director']['direction'],by['look']['direction'])>.06
assert by['zoom']['fov']<by['look']['fov']
assert by['director']['direction']==by['reset']['direction'] and by['reset']['fov']==by['director']['fov']
assert not by['chart']['room'] and state('chart')['role']==2
assert state('belts')['range']['packet']['belts']==7
assert state('go')['range']['cleared'] and state('count')['phase']=='countdown'
assert by['engineer']['room']=='Vehicle' and state('engineer')['role']==3
assert state('veto')['range']['veto'] and state('veto')['hold']
assert by['systems']['room']=='Crew systems' and state('systems')['role']==8
assert state('case')['range']['veto'] and state('case')['range']['crewVeto']
assert state('case')['range']['packet']['checks']==31 and by['case']['channel']==8
assert by['request']['inSeat'] and state('request')['range']['needsReply']
assert not state('reply')['range']['needsReply']
assert state('incoming')['range']['packet']['reply'] is None
assert state('oxygen')['range']['packet']['reply']=='648'
assert state('oxygen')['range']['canReviewCrew'] and by['oxygen']['channel']==9
assert by['lock']['frozen'] and not by['vehicle-return']['frozen']
assert state('accepted')['range']['veto'] and not state('accepted')['range']['crewVeto']
assert state('accepted')['met']==state('case')['met'] and state('accepted')['hold']
assert state('systems-out')['role']==8 and not by['systems-out']['fresh']
assert state('systems-out')['range']['packet']==state('expired')['range']['packet']
assert not state('review')['range']['veto'] and state('review')['hold']
assert by['take']['room']=='Director' and state('repoll')['range']['cleared']
assert state('pause')['paused'] and state('pause')['tick']==state('repoll')['tick']
assert by['held']['inSeat'] and not by['held']['room'] and state('held')['hold']
assert state('wx-station')['role']==9 and by['wx-station']['room']=='Weather'
assert state('wx-alert')['range']['weatherVeto'] and not state('wx-alert')['range']['cleared']
assert state('wx-alert')['range']['packet']['cellRange'] is None
assert state('wx-cell')['range']['packet']['cellRange']>4500
assert state('wx-plot')['range']['packet']['eastWind']<-12 and by['wx-plot']['channel']==8
assert by['wx-trend']['channel']==9 and by['wx-lock']['frozen']
assert by['wx-gust']['room']=='Weather' and not by['wx-gust']['frozen']
assert state('wx-gust')['range']['packet']['flashes']>=2
assert by['wx-board']['inSeat'] and not by['wx-tower']['inSeat']
assert not by['wx-cloud']['room'] and state('wx-cloud')['storm']['overcast']>.8
assert state('wx-veil')['role']==9 and not by['wx-veil']['room']
assert state('wx-veil')['storm']['lensExtinction']>.0007 and by['wx-screen']['room']=='Gallery'
assert state('wx-pass')['range']['packet']['eastWind']>6
assert by['wx-seat']['inSeat']
assert state('wx-vote')['range']['packet']['cellRange']>5000
assert not state('wx-early')['range']['canReviewWeather'] and state('wx-early')['range']['weatherVeto']
assert state('wx-check')['range']['canReviewWeather']
assert not state('wx-review')['range']['weatherVeto'] and not state('wx-review')['range']['cleared']
assert state('wx-votes')['range']['cleared'] and by['wx-gallery']['room']=='Gallery'
for name in ('wx-alert','wx-plot','wx-cloud','wx-pass','wx-early','wx-gallery'):
    assert state(name)['hold'] and state(name)['met']==state('launch')['met']
    assert state(name)['arm']==state('launch')['arm']
assert state('release')['releaseTick'] and not state('release')['hold']
assert state('rising')['range']['packet']['altitude']>state('release')['range']['packet']['altitude']
assert not by['out']['optical'] and not by['expired']['fresh']
assert by['out']['sample']==by['expired']['sample'] and not state('expired')['range']['plot']
assert by['out']['met']!=by['expired']['met'] and by['out']['feed']==by['expired']['feed']
assert by['limit']['optical'] and abs(by['limit']['lens']-math.degrees(2*math.atan(.0016)))<1e-6
assert not by['beyond']['optical'] and by['beyond']['fresh']
assert state('beyond')['range']['optical']['state']=='unresolved'
assert state('out')['range']['optical']['state']=='horizon'
assert by['reacquire']['feed']==by['expired']['feed']==by['limit']['feed']
assert by['reacquire']['fresh'] and not by['reacquire']['optical']
assert int(by['reacquire']['sample'])>int(by['expired']['sample'])
assert not by['close']['room'] and state('back-seat')['role']==1
def track(key):return state('track-'+key)['range']['tracking']
assert by['track-standby']['channel']==5 and track('standby')['sample'] is None
assert state('track-standby')['role']==10
assert abs(state('track-bias')['pitchFaultDeg']-2)<1e-12
assert state('track-poll')['range']['cleared']
assert state('track-count')['phase']=='countdown'
assert track('initial')['fresh'] and not track('initial')['canFlag']
assert track('compare')['sample']['offset']['distance']>1500 and track('compare')['canFlag']
assert track('compare')['sample']['tick']==state('track-compare')['range']['packet']['tick']
assert by['track-trace']['channel']==6 and by['track-lock']['frozen']
assert by['track-earlier']['cursor']==1 and by['track-earlier']['frozen']
assert track('flag')['flag']['ack'] is None and track('report')['flag']==track('flag')['flag']
assert state('track-report')['role']==2 and not by['track-report']['frozen']
assert int(track('ack')['flag']['ack'])==int(state('track-report')['tick'])
assert track('pair')['mask']&7==7
assert track('stage')['body']==1 and track('stage')['forecast']=='coast'
assert int(track('stage')['projection']['tick'])-int(track('stage')['sample']['tick'])==600
assert by['track-orbit']['orbitPage'] and not by['track-stage']['orbitPage']
assert by['track-gallery']['room']=='Gallery'
for label in ('track-seat','track-operator'):
    assert by[label]['room']=='Dynamics' and state(label)['role']==10
    fix=state(label)['range']['tracking']['sample']
    assert by[label]['trackTick']==fix['tick']
    assert abs(by[label]['deviation']-fix['offset']['distance'])<1e-6
assert by['track-vehicle']['room']=='Vehicle'
assert not by['track-desk']['room'] and track('next')['body']==2 and track('main')['body']==0
assert not track('lost')['fresh'] and track('lost')['projection'] is None and not track('lost')['canFlag']
assert state('track-crew')['role']==1
def net(key):return state('radio-'+key)['network']
def chair(key):return by['radio-'+key]
for label in ('panel','route','full','answer','send','loss','reply','choice','summary'):
    assert chair(label)['radio'] and not chair(label)['room'],label
for label in ('chair','call','cancel','auto','shar','kou','queue','pause','blocked','resume',
              'return','rise','old','new','settled','stored','back','retry','received','fresh'):
    view=chair(label)
    data=net(label)
    assert view['room']=='Communications' and not view['radio'] and view['state']['role']==6,label
    assert view['receiver']==data['station'] and view['netStage']==data['stage'],label
    assert view['netTick']==(data['latest'] or {'tick':'-'})['tick'],label
    assert view['replyTick']==(data['report'] or {'tick':'-'})['tick'],label
    assert abs(view['replyPa']-(data['report'] or {'airPa':-1})['airPa'])<1e-6,label
assert [chair(x)['route'] for x in ('route','chair','auto','shar','kou','full','choice','fresh')]==[2,2,0,1,2,2,0,0]
assert net('call')['stage']=='queued' and net('cancel')['stage']=='idle'
assert net('queue')['route']==2 and net('queue')['stage']=='queued'
assert chair('pause')['state']['paused'] and chair('pause')['state']==chair('blocked')['state']
assert not chair('resume')['state']['paused']
assert net('rise')['stage']=='uplink' and net('rise')['station']==2
assert not net('old')['fresh'] and net('old')['latest']['tick']=='130750'
assert net('new')['fresh'] and net('new')['latest']['tick']=='195530'
assert chair('new')['state']==chair('settled')['state']
assert chair('new')['netAge']=='0.25 S'
assert chair('received')['replyAge']=='1687.25 S'
assert net('new')['stage']=='readback' and chair('answer')['state']['role']==1
assert net('send')['stage']=='downlink' and net('stored')['stage']=='stored'
assert chair('dir')['room']=='Director'
assert net('retry')['station']==1 and net('retry')['report'] is None
assert net('received')['report']['tick']=='205880' and net('received')['report']['received']=='239625'
assert net('received')['report']['station']==1 and net('received')['completed']==1
assert abs(chair('received')['replyPa']-chair('send')['state']['habitat']['airPa'])<1e-6
assert not chair('exit')['room'] and not chair('exit')['radio'] and chair('exit')['state']['role']==1
def boat(key):return by['sea-'+key]
def ship(key):return boat(key)['state']['recovery']
for row in shots[149:]:
    if row['room'] not in ('Recovery','Search plot'):continue
    s=row['state']
    r=s['recovery']
    assert s['role']==7 and not row['returnDesk'] and not row['optical'],row['label']
    assert row['fixEpoch']==r['best']['epoch'] and row['fixSource']==r['best']['source']
    assert abs(row['searchRadius']-r['best']['uncertainty'])<1e-6
    assert row['approachTick']==r['approach']['tick']
    assert abs(row['seaLevel']-r['approach']['level'])<1e-6
    assert row['onShip']==bin(r['egress']['received'] if r['egress'] else 0).count('1')
    assert row['plotHeld']==r['plot']['held'] and row['step']==r['plot']['step']
    gap=r['plot']['boatToFix']
    assert abs(row['boatToFix']-(-1 if gap is None else gap))<1e-6
for key in ('desk','team','helm','log'):
    assert boat(key)['returnDesk'] and not boat(key)['room'],key
for key in ('seat','fixed-view','return','back','buoy','received'):
    assert boat(key)['room']=='Recovery',key
for key in ('estimate','flash','transit','radio','approach','swimmer','archive'):
    assert boat(key)['room']=='Search plot',key
assert boat('start')['state']['tick']=='5106283'
assert boat('team')['state']['role']==7 and boat('director')['state']['role']==2
assert ship('estimate')['best']['source']=='prediction'
assert ship('flash')['best']['source']=='flash' and ship('transit')['radio'] is None
assert ship('radio')['radio']['received']=='5106351' and ship('radio')['radio']['epoch']=='5106342'
assert boat('pause')['state']['paused'] and boat('pause')['state']['sequence']==boat('blocked')['state']['sequence']
assert boat('fixed-choice')['orderName']=='Go to fixed point'
assert boat('follow-choice')['orderName']=='Launch and follow' and ship('launch')['boat']['order']=='follow'
assert ship('approach')['best']['source']=='direct'
for key in ('launch','swimmer','tow','transfer','haul','latch','gate','pump','balance','open','first','second','third'):
    i=shots.index(boat(key))
    assert shots[i]['state']['sequence']==shots[i-1]['state']['sequence']+1,key
for key,mask in [('first',0),('one',2),('two',3),('received',7)]:
    assert ship(key)['egress']['received']==mask,key
assert boat('log')['state']['phase']=='recovered'
assert boat('log')['state']['returnDesk']['title']=='Crew recovered'
print('202 captures, night search, tow, well deck and all three transfers, radio loss, delayed crew delivery, dynamics, weather, storm hold, cabin displays, dual veto, delayed crew reply, poll, hold, pause, launch, loss and fresh reception',
      by['out']['sample'],by['reacquire']['sample'])
