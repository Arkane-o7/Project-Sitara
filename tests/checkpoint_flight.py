"""Re-fly a recorded mission with writes enabled and audit restart barriers.

Create the baseline with tests/mission.py. Supply its native directory,
the pilot under test and a separate output directory for the checkpoints.
"""
import argparse
import json
from pathlib import Path
from mission import connection


def audit(reference,exe,out,restore):
    report=json.loads((reference/'flight.json').read_bytes())
    out.mkdir(parents=True,exist_ok=True)
    pending=iter(report['inputs'])
    events=[]
    boundaries={}
    last='0'
    writes=0
    with connection(exe) as send:
        for current,phase,rate,event_count in report['stops'][1:]:
            command=current==last
            line=next(pending) if command else f'advance {current} 0'
            row=send('protect '+line)
            s=row['state']
            added=row['events']
            events+=added
            assert [s['tick'],s['phase'],s['rate'],len(events)]==[current,phase,rate,event_count],line
            crossing=[e for e in added if e['before']!=e['after']]
            edges=[p for p in row['checkpoints'] if p['before']]
            assert len(crossing)==len(edges),(line,crossing,edges)
            for e,p in zip(crossing,edges):
                assert (p['phase'],p['before'])==(e['before'],e['after'])
                assert int(p['tick'])==int(e['tick'])-int(not command)
                boundaries[e['after']]=(p['record'],line if command else f"advance {e['tick']} 0",e)
                (out/(e['after']+'.sitara')).write_text(p['record'],encoding='ascii')
            writes+=len(row['checkpoints'])
            if row['checkpoints']:
                cont=row['checkpoints'][-1]
                assert cont['before'] is None and cont['record']==send('save')['save']
                assert cont['tick']==current and cont['phase']==phase
            last=current
        assert next(pending,None) is None and s==report['frames']['recovered']
        assert events==report['events']
    print(f'{writes} publications over {len(events)} events, {len(boundaries)} exact barriers. End tick {last}.')
    for goal in (list(boundaries) if 'all' in restore else restore):
        tape,repeat,e=boundaries[goal]
        with connection(exe) as send:
            start=send('restore '+tape)
            assert start['state']['phase']==e['before']
            assert start['events']==events[:len(start['events'])]
            row=send(repeat)
            assert row['state']['phase']==goal and e in row['events']
            actual=start['events']+row['events']
            assert actual==events[:len(actual)]
        print('Restored before',goal,'through event',e['index'])


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('reference',type=Path)
    parser.add_argument('pilot',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--restore',nargs='*',default=['entry','deck'])
    opts=parser.parse_args()
    audit(opts.reference,opts.pilot,opts.out,opts.restore)
