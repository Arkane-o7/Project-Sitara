"""Drive the Unreal replay controls, including a failed sibling and its source."""
from pathlib import Path
import json
import sys

from portable import PILOT, run


def check(folder, out):
    log=(out/'probe.log').read_text(errors='replace')
    assert 'SITARA replay complete' in log and ': Error:' not in log
    views=[json.loads((out/f'replay-{i:02}.json').read_text()) for i in range(50)]
    states=[v['state'] for v in views]
    ticks=[int(s['tick']) for s in states]
    for i,v in enumerate(views):
        print(i,ticks[i],states[i]['phase'],v['camera'],v['cursor'],v['prompt'],v['status'])
    assert not views[0]['cursor'] and all(v['cursor'] for v in views[1:28])
    assert states[0]==states[1]==states[26]==states[27]==states[28] and not views[28]['cursor']
    assert ticks[2:8]==[0,400,700,800,1060,1200]
    assert views[8]['seat'] and views[9]['window'] and not views[10]['seat']
    assert ticks[11:16]==[1216,3360,3900,3900,3920]
    assert views[14]['camera']==7
    assert ticks[16:20]==[3919,3920,3940,3920]
    assert views[21]['inspect']==3 and views[22]['inspect']==0
    assert states[15]==states[19]==states[22]
    assert views[23]['playing'] and not views[24]['playing'] and ticks[24]==3936
    assert views[25]['map'] and views[26]['map'] and not views[27]['map']
    assert views[29]['menu'] and views[30]['cursor'] and ticks[31]==0
    assert views[32]['prompt'] and not views[33]['prompt'] and views[33]['cursor']
    assert ticks[34]==400 and views[35]['prompt'] and not views[36]['cursor']
    assert states[36]['branch']!=states[0]['branch'] and states[36]['cutoff']==550
    assert states[37]['phase']=='failed' and states[37]['intersects']
    assert states[39]==states[37] and states[42]==states[0]
    assert views[43]['cursor'] and views[44]['cursor'] and states[45]==states[0]
    assert [v['mix'] for v in views[46:]]==[False,True,False,False]
    assert [v['cursor'] for v in views[46:]]==[True,True,True,False]
    assert all(s==states[0] for s in states[46:])
    commands=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']
    # Two Page Ups go to the penultimate distinct marker. Physical eclipse
    # boundaries now occur between service cutoff and orbit certification.
    events=run(PILOT,commands+['advance 178000 0'])[-1]['events']
    marks=sorted({int(e['tick']) for e in events if e['kind'] not in ('rate-requested','paused','resumed')
                  and int(e['tick'])<ticks[43]})
    required={e['kind']:int(e['tick']) for e in events}
    # Frozen against both continuous missions for the reviewed vehicle inertia.
    assert required['service-cutoff']==required['coast-test']==int(states[0]['quietTick'])==65638
    assert [required[k] for k in ('eclipse-entry','eclipse-exit','orbit-certified')]==[71010,114304,176437]
    assert ticks[44]==marks[-2],(ticks[44],marks)
    sample_ticks=sorted(set(ticks[:29]+[ticks[44]]))
    reference=run(PILOT,commands+['advance '+str(t)+' 0' for t in sample_ticks])
    by_tick={t:r['state'] for t,r in zip(sample_ticks,reference[3:])}
    for i in [*range(29),42,43,44,45]:
        assert states[i]==by_tick[ticks[i]],i
    saves=sorted(folder.glob('*.sitara'))
    assert len(saves)==2
    for file,i in zip(saves,[0,37]):
        assert run(PILOT,['restore '+file.read_text('ascii')])[0]['state']==states[i]
    print('Exact timeline, play and pause, mount, section, fork and restored original passed.')


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
