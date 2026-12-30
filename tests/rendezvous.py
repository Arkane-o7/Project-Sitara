"""Exercise a real twin deployment, measured approach, capture and release."""
import json
import math
from workshop import SCOUT, compare

TWINS = SCOUT.replace('build 0', 'build 4')


def rendezvous(send):
    def shop(line,ok=True):
        out = json.loads(send('shop '+line))
        assert (out['result']==0)==ok,(line,out['message'])
        return out['state']

    shop(SCOUT)
    shop('go')
    shop('step 14000')
    shop('deploy',False)

    def separate():
        shop(TWINS)
        shop('deploy',False)
        shop('go')
        shop('deploy',False)
        cruise = shop('step 14000')
        assert cruise['inserted'] and cruise['twins'] is None
        split = shop('deploy')
        pair = split['twins']
        assert pair['mode']=='departing' and pair['age']==0
        assert pair['wing']==0
        assert math.isclose(pair['range'],math.dist(pair['a']['r'],pair['b']['r']))
        bodies = [split,pair['a'],pair['b']]+[p for p in split['debris'] if p['part']>=100]
        assert split['payloadMass']==360 and cruise['payloadMass']==1600
        assert len(bodies)==5
        assert math.isclose(sum(p['mass'] for p in bodies),cruise['mass'])
        for field in ('r','v'):
            for axis in range(3):
                avg=sum(p[field][axis]*p['mass'] for p in bodies)/cruise['mass']
                assert math.isclose(avg,cruise[field][axis],abs_tol=1.e-8,rel_tol=2.e-14)
        for bad in ['deploy','undock','jet 1 1 1 0','jet 1 1 2 5','dock','stage','plan 0 55 0 0','hold junk']:
            assert shop(bad,False)==split
        return split

    split=separate()
    coast=shop('step 200')['twins']
    assert coast['range']>split['twins']['range']+1
    station=shop('step 1800')['twins']
    assert station['mode']=='holding' and abs(station['gap']-15)<.1,station
    assert station['a']['fuel']<split['twins']['a']['fuel']
    assert station['b']['fuel']==split['twins']['b']['fuel']
    shop('jet 1 0 -1 10')
    shifted=shop('step 100')['twins']
    assert shifted['mode']=='manual'
    assert shifted['offset'][0]<station['offset'][0]-.05
    assert shifted['offset'][2]>station['offset'][2]+.05
    shop('hold')
    stable=shop('step 1000')['twins']
    assert abs(stable['offset'][0])<.02 and abs(stable['offset'][2])<.02,stable
    shop('dock')
    near=shop('step 840')['twins']
    assert near['gap']<stable['gap'] and near['gap']>0
    linked=shop('step 5500')
    joint=linked['twins']
    assert joint['mode']=='docked',joint
    assert joint['docks']==1 and .004<joint['contactSpeed']<.03
    assert joint['gap']<.001 and abs(joint['closing'])<.001
    assert shop('jet 1 0 0 4',False)==linked
    assert joint['wing']>=.999
    assert shop('link 3',False)==linked
    shop('link 1')
    transfer=shop('step 200')['twins']
    # A loaded link spends power on A. B receives 90 percent of that.
    assert math.isclose(transfer['received'],.3,abs_tol=1e-8)
    assert transfer['link']==1
    assert transfer['a']['energy'] < transfer['b']['energy']
    shop('link -1')
    joint=shop('step 200')['twins']
    assert math.isclose(joint['received'],.6,abs_tol=1e-8)
    depart=shop('undock')['twins']
    assert depart['link']==0
    for key in ('a','b'):
        assert math.dist(depart[key]['r'],joint[key]['r'])<1.e-6
    for axis in range(3):
        before=sum(joint[s]['mass']*joint[s]['v'][axis] for s in ('a','b'))
        after=sum(depart[s]['mass']*depart[s]['v'][axis] for s in ('a','b'))
        assert math.isclose(before,after,abs_tol=1.e-7,rel_tol=2.e-14)
    free=shop('step 600')
    assert free['twins']['gap']>1
    shop('dock')
    again=shop('step 5500')['twins']
    assert again['mode']=='docked' and again['docks']==2,again
    assert separate()==split
    assert shop('step 2000')['twins']==station
    # A sustained unsafe closing rate must not be rewarded as a docking.
    for _ in range(6):
        shop('jet 0 1 0 40')
        shop('step 40')
    crash=shop('step 1200')
    assert crash['twins']['mode']=='damaged',crash['twins']
    assert crash['twins']['docks']==0 and crash['twins']['contactSpeed']>.1
    assert shop('dock',False)==crash
    # An unattended pair advances and latches on the same clock as the new launch.
    shop(TWINS)
    shop('depart 1')
    shop('step 14000')
    shop('deploy')
    shop('step 2000')
    shop('dock')
    shop(SCOUT)
    shop('depart 2')
    other=shop('step 5000')
    unattended=shop('select 1')
    assert unattended['world']==other['world']
    assert unattended['twins']['mode']=='docked'
    assert json.loads(send('read'))['result']==0
    print('Hold',round(station['gap'],4),'m. Dock',round(joint['contactSpeed']*1000,2),
          'mm/s. Second dock',again['docks'],'hard contact',round(crash['twins']['contactSpeed'],3),'m/s')


if __name__=='__main__':
    compare(rendezvous)
