"""Controller steps and state checks for the orbital systems panel."""
import math


def steps(visit):
    flight=visit[:-3]
    start=flight[-1][0]
    assert flight[-1][2]=='orbit'
    # The ascent guard must leave the vehicle unchanged. Once free, open
    # the scrubber circuit. The controller, not the script, slows the clock.
    flight.extend([(1200,'F4','locked'),(1200,'Enter','refused'),(1200,'Escape','-')])
    release=next(t for t,_,name in flight if name=='module')
    flight.extend((release+offset,'-',name) for offset,name in [
        (210,'wingStart'),(420,'wingHalf'),(630,'wingLate'),(840,'wingOpen')])
    flight.extend((release+420,key,label) for key,label in [
        ('I','-'),('A','-'),('A','-'),('A','-'),('Two','wingStudy'),('Three','wingCut')])
    flight.extend([(release+430,'-','wingMove'),(release+430,'K','wingOblique'),
                   (release+430,'Home','wingReset'),(release+430,'I','wingReturn')])
    flight.extend((start,key,label) for key,label in [
        ('X','gauges'),('Gamepad_DPad_Down','systems'),('SpaceBar','frozen'),
        ('Enter','interlock'),('SpaceBar','-'),('Gamepad_FaceButton_Bottom','scrubOff')])
    for i in range(1,12):
        flight.append((start+i*1200,'-','rising' if i==7 else '-'))
    alarm=start+14250
    flight.extend([(alarm,'-','alarm'),(alarm,'Gamepad_FaceButton_Left','ack'),
                   (alarm+200,'Enter','restored')])
    for i in range(1,10):
        flight.append((alarm+i*1200,'-','-'))
    end=alarm+12000
    flight.extend((end,key,label) for key,label in [
        ('One','clear'),('Gamepad_DPad_Up','-'),('Enter','guard'),
        ('Escape','cancel'),('Enter','-'),('Enter','off'),
        ('F4','darkSeat'),('F4','breaker'),('Enter','power'),
        ('Gamepad_DPad_Down','-'),('Down','-'),('Down','-'),
        ('Down','-'),('Enter','radioOff'),('Enter','-'),('Down','-'),
        ('Enter','experiment'),('Gamepad_FaceButton_Right','back'),
        ('F5','save'),('U','-'),('F6','report')])
    return sorted(flight,key=lambda row:row[0])


def verify(ui,state,events):
    h={k:s['habitat'] for k,s in state.items()}
    for j,name in enumerate(('module','wingStart','wingHalf','wingLate','wingOpen')):
        assert math.isclose(h[name]['deployed'],.25*j,abs_tol=1e-8)
    for name in ('module','wingStart','wingHalf','wingLate','wingOpen','transfer','orbit'):
        layers=ui[name]['wings']
        assert len(layers)==12
        for i,part in enumerate(layers):
            assert part['id']=='wing'+'LR'[i//6]+str(i%6)
            assert part['visible']
            target=h[name]['wings'][i] if h[name]['wings'] else {'offset':[0,0,0],'rotation':[1,0,0,0]}
            assert math.dist(part['pose'][:3],target['offset'])<1e-5,(name,part,target)
            dot=sum(a*b for a,b in zip(part['pose'][3:],target['rotation']))
            assert abs(1-abs(dot))<1e-6,(name,part,target)
    print('12 runtime array transforms matched 7 snapshots across deployment and tracking')
    assert ui['wingStudy']['part']=='SM' and ui['wingStudy']['inspect']==2
    for k in ('wingCut','wingMove','wingOblique'):
        assert ui[k]['part']=='SM' and ui[k]['inspect']==3 and not ui[k]['problem'],(k,ui[k])
        assert ui[k]['caps']>0
    assert ui['wingCut']['wingCaps']>0 and ui['wingMove']['wingCaps']>0
    assert 10<ui['wingStudy']['width']<ui['wingMove']['width']<22
    assert state['wingStudy']==state['wingHalf']==state['wingCut']
    assert state['wingMove']==state['wingReturn']==state['wingReset']
    assert ui['wingReset']['inspect']==1 and ui['wingReturn']['inspect']==0
    assert ui['locked']['systems'] and state['refused']==state['locked']
    assert 'release' in ui['refused']['notice'].lower()
    assert ui['gauges']['seat'] and not ui['gauges']['systems']
    assert ui['systems']['systems'] and ui['systems']['circuit']==4
    assert state['frozen']['paused'] and state['frozen']==state['interlock']
    assert 'resume' in ui['interlock']['notice'].lower()
    assert not h['scrubOff']['switches']&4
    assert 0<h['scrubOff']['co2Pa']<h['rising']['co2Pa']<550<h['alarm']['co2Pa']
    assert h['alarm']['alarms']==8 and not h['alarm']['ack']
    assert state['alarm']['rate']==1 and state['alarm']['requested']==1000
    assert h['ack']['ack']==h['ack']['alarms']==8 and state['ack']['rate']==1000
    assert h['restored']['switches']&4 and h['restored']['co2Pa']>h['ack']['co2Pa']
    assert h['clear']['co2Pa']<550 and not h['clear']['alarms'] and not h['clear']['ack']
    assert ui['guard']['guard'] and not ui['cancel']['guard']
    assert state['guard']==state['clear']==state['cancel']
    assert ui['off']['systems'] and ui['off']['circuit']==64
    assert not ui['darkSeat']['systems'] and ui['darkSeat']['seat']
    assert state['off']==state['darkSeat']==state['breaker']
    assert h['off']['alarms']==1 and not h['off']['powered'] and not h['off']['radio']
    assert h['power']['powered'] and h['power']['radio'] and not h['power']['alarms']
    assert not h['radioOff']['radio'] and h['radioOff']['drawnW']<h['power']['drawnW']
    assert h['experiment']['radio'] and h['experiment']['switches']&32
    assert h['experiment']['drawnW']>h['power']['drawnW']
    assert ui['experiment']['systems'] and not ui['back']['systems']
    assert state['back']==state['save']==state['experiment']
    actual=[(e['kind'],e['value']) for e in events if e['kind'] in
            ('circuit-on','circuit-off','cabin-alarm','cabin-clear','cabin-ack')]
    assert actual==[('circuit-off',4),('cabin-alarm',8),('cabin-ack',8),('circuit-on',4),
                    ('cabin-clear',8),('circuit-off',64),('cabin-alarm',1),('circuit-on',64),
                    ('cabin-clear',1),('circuit-off',16),('circuit-on',16),('circuit-on',32)],actual
    print('Cabin controls, interlocks, CO2 rise, alarm, acknowledgement, recovery and load edges',actual)
