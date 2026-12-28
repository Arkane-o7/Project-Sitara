"""Compare named starts with actual flights and resume each to the last seat."""
import argparse
import json
import subprocess
import time
from pathlib import Path

from mission import connection
from portable import PILOT, pilot_args


def guards(exe):
    lines = [('read', 0), ('prepare 0', 1), ('prepare 12', 1), ('work 20', 5), ('adopt', 5),
             ('cmd 0 1 1 1 1 0', 0), ('save', 0), ('prepare 1', 0), ('work 0', 1),
             ('work 176594', 0), ('adopt', 5), ('cmd 0 2 1 1 2 0', 5), ('prepare 2', 5),
             ('discard', 0), ('save', 0), ('rebuild malformed', 7), ('save', 0)]
    rows = subprocess.check_output(pilot_args(exe),input=''.join(k+'\n' for k,_ in lines),
                                   text=True,timeout=90).splitlines()
    answers = list(map(json.loads,rows))
    assert len(answers)==len(lines)
    for (k,expected),r in zip(lines,answers):
        assert r['result']==expected,(k,r['message'])
    assert all(r['state']==answers[6]['state'] for r in answers[6:])
    assert answers[6]['save']==answers[14]['save']==answers[-1]['save']
    assert answers[9]['preparation']==dict(source=1,tick=176594,target=176595,ready=False)
    print('Invalid start, lock, early adoption, cancellation, damaged input and live recording passed.')


def reject_old(exe,path):
    record=path.read_text('ascii').strip()
    commands=['cmd 0 1 1 1 1 0','save','restore '+record,'rebuild '+record,'save']
    out=subprocess.check_output(pilot_args(exe),input='\n'.join(commands)+'\n',text=True,timeout=90)
    answers=list(map(json.loads,out.splitlines()))
    assert [r['result'] for r in answers]==[0,0,8,8,0],[(r['result'],r['message']) for r in answers]
    assert answers[1]['save']==answers[-1]['save']
    assert all(r['state']==answers[0]['state'] for r in answers)
    print(exe,path,'older revision rejected in restore and streamed load. Boarded session intact.')


def load(send, source, live, record=None):
    begin = time.perf_counter()
    r = send('rebuild '+record if record else f'prepare {source}')
    progress = r['preparation']
    target = progress['target']
    tick = steps = 0
    while not progress['ready']:
        assert progress==dict(source=source,tick=tick,target=target,ready=False)
        assert r['state']==live and not r['events']
        budget = [1,1199,1,38653,93763][min(steps,4)]
        r = send(f'work {budget}')
        tick = min(tick+budget,target)
        steps += 1
        progress = r['preparation']
        assert steps < 140
    assert progress==dict(source=source,tick=target,target=target,ready=True)
    assert tick==target and r['state']==live and not r['events']
    result = send('adopt')
    assert int(result['state']['tick'])==target
    print(f'Start {source} tick {target} via {steps} slices in {time.perf_counter()-begin:.3f} s.',flush=True)
    return result


def reference(send, flight, name):
    if name in flight['frames']:
        return flight['frames'][name]
    if name=='stern':
        result = send('reset')
        until = next(int(e['tick']) for e in flight['events'] if e['kind']=='stern-handoff')
        for command in flight['inputs']:
            tick = int(command.split()[1])
            if tick>=until: break
            send(f'advance {tick} 0')
            result = send(command)
    else:
        until = next(int(e['tick']) for e in flight['events'] if e['kind']=='cover-mortars')-100
        result = send('reset')
        for command in flight['inputs'][:flight['frames']['entry']['sequence']]:
            send('advance '+command.split()[1]+' 0')
            result = send(command)
    assert int(result['state']['tick']) < until
    return send(f'advance {until} 0')['state']


def compare(exe, root, source, output):
    directory = root/'native'
    flight = json.loads((directory/'flight.json').read_text())
    name = ['','orbit','entry','afloat','stern','descent','afloat','recovered','hold'][source]
    with connection(exe) as send:
        expected = reference(send,flight,name)
        cards = send('starts')['starts']
        assert [c['id'] for c in cards]==list(range(1,12))
        card = cards[source-1]
        assert card['ticks']==round(expected['met']*20) and card['role']==expected['role']
        assert not card['ground']
        assert card['practice']==(expected['escape']['exercise'] if source==8 else expected['recovery']['training'])
        assert all(0<len(card[k])<=52 for k in ['name','prior','condition','next'])
        live = send('reset 301 53')['state']
        adopted = load(send,source,live)
        assert adopted['state']==expected
        assert adopted['events']==flight['events'][:expected['events']]
        assert send('log')['commands']==flight['commands'][:expected['sequence']]
        record = send('save')['save']
        if name in flight['frames']:
            assert record==(directory/f'{name}.sitara').read_text()
        if output:
            output.mkdir(parents=True,exist_ok=True)
            (output/f'{source}.json').write_text(json.dumps(adopted)+'\n')
        if source==5:
            # The same loader also accepts an ordinary recording without a named route.
            fresh = send('reset')['state']
            assert load(send,0,fresh,record)==adopted
        for command in flight['inputs'][expected['sequence']:]:
            send('advance '+command.split()[1]+' 0')
            send(command)
        final = flight['frames']['recovered']
        send('advance '+final['tick']+' 0')
        result = send('save')
        assert result['state']==final
        assert result['save']==(directory/'recovered.sitara').read_text()
        assert send('seek '+final['tick'])['events']==flight['events']
        print(name,'matches the continuous route including events, controls and all seat receipts.',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--pilot',type=Path,default=PILOT)
    p.add_argument('--day',type=Path,default=Path('artifacts/bounded-flight'))
    p.add_argument('--short',type=Path,default=Path('artifacts/validated-short'))
    p.add_argument('--escape',type=Path,default=Path('artifacts/escape-pair'),help='output directory of tests/abort.py')
    p.add_argument('--starts',nargs='*',type=int,choices=range(1,9),default=range(1,9))
    p.add_argument('--output',type=Path)
    p.add_argument('--incompatible',type=Path,nargs='+',default=[],help='recordings from a different scenario revision')
    args=p.parse_args()
    guards(args.pilot)
    for old in args.incompatible:
        reject_old(args.pilot,old)
    for start in args.starts:
        compare(args.pilot,args.escape if start==8 else args.short if start in (5,6) else args.day,start,args.output)
