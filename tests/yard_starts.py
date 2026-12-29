"""Compare ground entry cards with the exact command route from the first lift."""
import argparse
import json
from pathlib import Path
from mission import Flight, connection
from phase_starts import load

STOPS={9:(1,0),10:(6,17700),11:(13,340542)}


def operate(exe):
    points={}
    with connection(exe) as send:
        f=Flight(send)
        f.command(49,0,3)
        for source,(step,tick) in STOPS.items():
            assert f.tick==tick and f.state['yard']['step']==step
            points[source]=(f.state,f.events[:],send('log')['commands'],send('save')['save'])
            f.command(49,4,3)
            f.until(lambda s:not s['yard']['automatic'],30000,'delegation')
        assert f.tick==620242 and f.state['role']==1
        return points,f.state


def compare(exe,output):
    points,ready=operate(exe)
    with connection(exe) as send:
        cards=send('starts')['starts']
        assert [c['id'] for c in cards]==list(range(1,14)),cards[-1]
        assert [c['id'] for c in cards if c['ground']]==[9,10,11]
        for source,(step,tick) in STOPS.items():
            expected,events,commands,save=points[source]
            card=cards[source-1]
            assert all(0<len(card[k])<=52 for k in ('name','prior','condition','next'))
            assert card['ticks']==round(expected['met']*20)==-1200 and not card['practice']
            assert card['role']==3 and expected['yard']['step']==step
            if source==9:assert 'Rig and lighting are estimates' in card['prior']
            original=send('reset 240 56')['state']
            prior=send('save')['save']
            send('prepare '+str(source))
            if tick:send('work '+str(tick-1))
            assert send('discard')['state']==original and send('save')['save']==prior
            adopted=load(send,source,original)
            assert adopted['state']==expected and adopted['events']==events
            assert send('log')['commands']==commands and send('save')['save']==save
            assert load(send,0,send('reset')['state'],save)==adopted
            if output:
                output.mkdir(parents=True,exist_ok=True)
                (output/f'{source}.json').write_text(json.dumps(adopted)+'\n')
            # These are live states. Each identical follow-on order must reach
            # the same boarding handoff as the uninterrupted exercise.
            for id in range(source,12):
                step,tick=STOPS[id]
                state=send('read')['state']
                assert state['yard']['step']==step and state['tick']==str(tick)
                assert not state['yard']['automatic'] and not state['yard']['running']
                send(f"cmd {tick} {state['sequence']+1} 3 3 49 4")
                send('advance '+str(STOPS[id+1][1] if id<11 else 620242)+' 0')
            assert send('read')['state']==ready
            boarded=send(f"cmd 620242 {ready['sequence']+1} 1 1 1 0")['state']
            assert boarded['boarded'] and boarded['access']['restraints']==7
            print(card['name'],'matched including commands, events, restore, continuation and boarding.')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('pilot',type=Path)
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    compare(args.pilot,args.output)
