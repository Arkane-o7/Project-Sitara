"""Two independent launches. The intercept must be flown on the common clock."""
import json
import math
from workshop import SCOUT, compare


def programme(send):
    def ask(line,ok=True):
        body=json.loads(send('shop '+line))
        assert (body['result']==0)==ok,(line,body['message'])
        return body
    def controls(b):
        return b['state'],b['fleet']
    ask(SCOUT)
    ask('clock 7200')
    ask('depart 1')
    ask('previewmeet 2 80 0 500',False)
    first=ask('step 14000')
    ask(SCOUT)
    two=ask('depart 2')
    assert two['fleet']['clock']==first['fleet']['clock']
    ask('previewmeet 1 80 0 500',False)
    before=ask('step 14000')
    assert before['state']['inserted']
    for invalid in ('2 80 0 500','3 80 0 500','1 0 0 500','1 80 0 0','1 80 0 500 x','1 80 600 500'):
        assert controls(ask('previewmeet '+invalid,False))==controls(before)
    start=before['fleet']['ships']
    initial=math.dist(start[0]['r'],start[1]['r'])
    assert initial>4000000 and 'contact' not in before
    request='1 80 0 500'
    result=ask('previewmeet '+request)
    assert controls(result)==controls(before)
    m=result['meeting']
    print('Distance',initial,'m, burns',m['first'],m['second'],'m/s, expected miss',m['miss'],m['mismatch'])
    assert m['miss']<1 and m['mismatch']<.005
    assert m['target']==1 and m['gap']==500
    assert 0<m['cost']<before['state']['reserve']
    assert len(m['arc'])>50 and len(m['arc'])==len(m['reference'])
    assert min(math.hypot(*p) for p in m['arc'])>before['state']['radius']+150000
    assert m['departure']<m['coast']<m['brake']<m['match']<m['arrival']
    assert m['reserve']<before['state']['reserve']-1
    confirmed=ask('meet '+request)
    assert confirmed['state']['meeting']['mode']=='depart'
    for k in ('helm 90 90 100 0 1','stage','plan 100 1 2 3','burn'):
        assert controls(ask(k,False))==controls(confirmed)
    event=confirmed
    for i in range(12):
        previous=event
        event=ask('nextmeet')
        assert event['state']['tick']>previous['state']['tick']
        assert event['fleet']['clock']-before['fleet']['clock']==event['state']['tick']-before['state']['tick']
        if event['state']['meeting']['mode']=='complete':break
    vehicle,goal=event['state'],event['fleet']['ships'][0]
    assert vehicle['tick']==m['arrival']
    assert vehicle['r']==m['arc'][-1] and goal['r']==m['reference'][-1]
    assert vehicle['reserve']==m['reserve'] and vehicle['fuel'][-1]<before['state']['fuel'][-1]
    assert abs(math.dist(goal['r'],vehicle['r'])-500)<1
    assert math.dist(goal['v'],vehicle['v'])<.8
    observation=vehicle['meeting']
    assert observation['mode']=='complete' and observation['matched']
    assert observation==event['fleet']['ships'][1]['meeting']
    assert abs(observation['miss']-m['miss'])<1e-5
    assert abs(observation['mismatch']-m['mismatch'])<1e-7
    assert 200<m['closest']<=501
    print('Independent arrival',vehicle['tick'],math.dist(goal['r'],vehicle['r']),'m, relative speed',math.dist(goal['v'],vehicle['v']),'m/s')
    assert controls(ask('nextmeet',False))==controls(event)
    seen=event['contact']
    assert seen['id']==1 and seen['state']['r']==goal['r']
    other=ask('select 1')
    assert other['state']==seen['state']
    assert other['contact']=={'id':2,'state':vehicle}
    assert ask('select 2')['contact']==seen


if __name__=='__main__':
    compare(programme)
