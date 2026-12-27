"""Black-box read-only coast, site prediction and history across a restore."""
from portable import run
from pathlib import Path
import sys
import math

def check(engine):
    start=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']
    lines=['forecast 0',*start,'advance 3950 0','forecast 1','advance 100000 0',
           'save','forecast 0','save','advance 178000 0','forecast 0','forecast 1']
    result=run(engine,lines)
    pad=result[0]['forecast']
    assert pad['status']=='restrained' and len(pad['path'])==7 and not pad['history']
    west=result[5]['forecast']
    assert west['target']=='HS.1' and west['status']=='surface'
    save,a,again,done,b,landed=result[-6:]
    assert save['save']==again['save'] and save['state']==a['state']==again['state']
    f=a['state']
    p=a['forecast']
    assert f['phase']=='qualifying' and p['status']=='period' and p['target']=='stack'
    assert p['tick']==f['tick'] and p['events']==f['events'] and p['model']==f['model']
    assert len(p['sites'])==2 and p['sites'][0]['visible']==f['range']['contact']
    assert p['windows'] and p['history'] and len(p['history'])%7==0
    assert len(p['path'])==193*7
    history=p['history']
    assert -6000<=history[0]<history[-7]<0
    assert all(a<b for a,b in zip(history[::7],history[7::7]))
    assert done['state']['phase']=='orbit' and b['state']['turns']>=1
    assert landed['forecast']['target']=='HS.1' and landed['forecast']['status']=='landed'
    assert not landed['forecast']['path']
    for trace in (p['history'],p['path']):
        for i in range(0,len(trace),7):
            t,x,y,z,u,v,w=trace[i:i+7]
            a=-math.tau*(t+f['world'])/86164.09054
            k=f['radius']/math.hypot(x,y,z)
            assert math.dist([u,v,w],[k*(x*math.cos(a)-y*math.sin(a)),k*(x*math.sin(a)+y*math.cos(a)),k*z])<.002
    assert math.dist(f['r'],p['path'][1:4])<.001
    assert abs(p['path'][-7]-f['period'])<1e-6
    replay=run(engine,['restore '+save['save'],'forecast 0','advance 178000 0','forecast 0'])
    assert replay[1]['forecast']==p and replay[-1]['forecast']==b['forecast']
    # Match the independent --pitch 12 --cutoff 680 high shortfall test.
    # The ordinary T+550 cutoff alone is already descending below 216 km.
    lines=['cmd 0 1 5 3 20 7.7','cmd 0 2 5 2 10 680',
           'cmd 0 3 1 1 1 0','cmd 0 4 1 1 2 0','cmd 0 5 1 1 3 0',
           'advance 178000 0','save','forecast 0']
    fault=run(engine,lines)
    failed=fault[-1]
    assert failed['state']['altitude']>400000 and failed['state']['cause']=='surface-intersection'
    assert run(engine,['restore '+fault[-2]['save'],'forecast 0'])[-1]['forecast']==failed['forecast']
    end=failed['forecast']
    assert failed['state']['phase']=='failed' and end['status']=='surface'
    assert max(math.hypot(*end['path'][i+1:i+4]) for i in range(0,len(end['path']),7))>f['radius']+400000
    assert abs(math.hypot(*end['path'][-6:-3])-f['radius'])<.002
    print(f['phase'],len(history)//7,'flown samples',len(p['path'])//7,'predicted',p['windows'])
    print('Complete revolution and restart agree. Failed ascent intersects at +',round(end['path'][-7],3),'s.')
    return p,end

if __name__=='__main__':
    results=[check(Path(e)) for e in sys.argv[1:]]
    if len(results)>1:
        from portable import equivalent
        for x,y in zip(*results):
            equivalent(x,y,{})
        print('Native and WebAssembly predictions matched.')
