"""Build an independent, event-driven reference for the fifth exercise.

Use normal flight commands and wait for each recovery interlock. Unlike
the named report route, this pilot omits the optional Earth observation.
"""
import argparse
import contextlib
import json
from pathlib import Path
import sys

from mission import Flight, connection, recover
from portable import PILOT


def run(exe):
    with connection(exe) as send:
        f = Flight(send)
        f.command(1)
        f.command(2)
        f.command(3,target=3)
        f.command(12,1)
        f.at(1100)
        f.phase('orbit',12000)
        f.at(f.tick+1)
        approval = f.tick
        f.command(37,1)
        f.command(37,3)
        f.phase('entry',260000)
        entry = f.tick
        f.phase('afloat',1200)
        contact = f.tick
        f.at(contact+2)
        recover(f)
        orders = []
        for line in f.inputs:
            _, t, _, actor, _, action, value = line.split()
            if actor=='7':
                orders.append([int(t),int(action),int(value)])
        final = send('career 5')
        assert final['career']['status']=='passed' and final['career']['at']==str(f.tick)
        assert [e['value'] for e in f.events if e['kind']=='crew-received']==[2,1,3]
        print('Recovery commands',orders,'contact miss',f.state['sea']['strike']['miss'])
        return dict(approval=approval,entry=entry,contact=contact,orders=orders,end=f.tick,
                    events=[[e['kind'],e['tick']] for e in f.events],r=f.state['r'],v=f.state['v'])


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native',type=Path,default=PILOT)
    with contextlib.redirect_stdout(sys.stderr):
        data=run(parser.parse_args().native)
    print(json.dumps(data))
