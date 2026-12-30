"""Check both layer displacements against numerical wind integration."""
from pathlib import Path
import argparse
import math

from portable import PILOT,WASM,equivalent,run


def velocity(h,t,speed):
    phase=t*.041+h*.0004
    flow=speed*math.exp(-h/11000)
    return (-flow*(1+.12*math.sin(phase)),flow*.21*math.cos(.31*phase))


def transport(h,t,speed):
    # Composite Simpson quadrature over local east and north velocities.
    count=2*max(1,math.ceil(t))
    step=t/count
    values=[velocity(h,i*step,speed) for i in range(count+1)]
    def component(v):
        return step*(v[0]+v[-1]+2*math.fsum(v[2:-1:2])+4*math.fsum(v[1::2]))/3
    return tuple(map(component,zip(*values)))


def track(exe):
    launch=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']
    rows=run(exe,launch+['advance 1199 0','advance 1268 0','save',
                         'advance 2048 0','advance 2440 0','advance 11000 0'])
    worst=0.
    for row in rows:
        s=row['state']
        assert 'cirrusDeck' in s,'upper veil missing its own displacement'
        for key,h in [('cloudDeck',6000),('cirrusDeck',14500)]:
            e,n,z=s[key]
            assert z==h
            expected=transport(h,s['world'],s['windSetting'])
            worst=max(worst,math.dist([e,n],expected))
            assert worst<1.e-6,(key,s['tick'],e,n,expected,worst)
        if int(s['tick'])>=1199:
            assert math.dist(s['cirrusDeck'][:2],s['cloudDeck'][:2])>20.
    print('Wind quadrature max discrepancy, metres',worst)
    return rows


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--native',type=Path,default=PILOT)
    ap.add_argument('--peer',action='store_true')
    args=ap.parse_args()
    stats={}
    rows=track(args.native)
    peers=[args.native]
    if args.peer:
        equivalent(rows,track(WASM),stats)
        peers.append(WASM)
    for exe in peers:
        restored=run(exe,['restore '+rows[5]['save'],'advance 11000 0'])
        equivalent(restored[-1]['state'],rows[-1]['state'],stats)
        print('Restored wind and flight agree',exe.name,stats)


if __name__=='__main__':
    main()
