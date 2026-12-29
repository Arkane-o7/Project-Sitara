"""Measure the exported deck, team, carriages and suit contacts on live poses.

Run with tests/crew_fit.py. Uses scipy for quaternion transforms and
nearest-vertex checks. These checks do not constitute continuous collision
detection or validation of a handling procedure.
"""
from crew_fit import run, read, assets, pilot, out, rig, rotate, np
from scipy.spatial import cKDTree


def cloud(groups,part,layers=None):
    return np.unique([v for (p,l),a in groups.items() if p==part and
                      (not layers or l in layers) for v in a],axis=0)


class Deck:
    def __init__(self,k):
        groups=read(out/('recovery'+('' if k==0 else '-low')+'.glb'))
        name='REC.Landing'
        shell=cloud(groups,name)
        # The outer radial support function is an all-yaw upper bound.
        self.margin=7.62-np.hypot(shell[:,0],shell[:,1]+.65).max()
        assert self.margin>.55 and abs(shell[:,2].min())<.001
        team=cloud(groups,name,['suit','limbs','jacket','visor'])
        self.team=cKDTree(team)
        self.passenger=assets[k].copy()
        for n in (1,2,3):
            for part in self.cart(n):
                self.passenger[part]=cloud(groups,part)
        self.gaps=[]
        self.contacts=[]
        self.heels=[]
        self.neighbour=[]
        self.cached={}
        self.k=k

    @staticmethod
    def cart(n):
        return ['REC.Chair'+str(n),'REC.Back'+str(n)]

    def check(self,s,n):
        t=int(s['tick'])
        poses={p['id']:p for p in s['recovery']['view']['poses']}
        base=poses['REC.Landing']
        back=rotate(base['q']).inv()

        def frame(part):
            a=poses[part]
            rel=back.apply(np.array(a['r'])-base['r'])
            return (back*rotate(a['q'])).apply(self.passenger[part])+rel

        who=s['recovery']['egress']['crew'][n-1]
        suit={p:frame(p) for p in rig[n]}
        torso=suit['REC.Suit'+str(n)]
        pan,spine=map(frame,self.cart(n))
        assert abs(pan[:,2].min()-1.596)<.003,(t,n,pan[:,2].min())
        body=np.concatenate(list(suit.values()))
        users=np.concatenate([body,pan,spine])
        guide=users[(np.abs(users[:,0])>.272)&(users[:,1]>2.23)&(users[:,1]<2.948)]
        if len(guide):
            self.gaps.append((self.team.query(guide,distance_upper_bound=.18)[0].min(),t))
        if who['activity']=='aboard':
            self.contacts.append((torso[:,2].min()-1.920,t))
            for side in 'LR':
                self.heels.append((suit['REC.Boot'+side+str(n)][:,2].min()-1.596,t))
        # The empty and loaded seats traverse the same track. Check the
        # outboard transfer against the earlier centre occupant and the
        # inverse order against the passenger still inside the module.
        if n!=2:
            other=s['recovery']['egress']['crew'][1]
            place='aboard' if other['aboard'] is not None else 'inside'
            if place not in self.cached:
                self.cached[place]=cKDTree(np.concatenate([frame(p) for p in rig[2]]))
            overlap=users[(np.abs(users[:,0])<.47)&
                          (users[:,1]>3.5 if place=='aboard' else users[:,1]<.92)]
            if len(overlap):
                self.neighbour.append((self.cached[place].query(overlap,distance_upper_bound=.26)[0].min(),t,place))

    def report(self):
        def span(a):
            return tuple(round(float(v[0])*1000,2) for v in [min(a),max(a)])
        print('Tier',self.k,'in mm, wall reserve',round(float(self.margin)*1000,2),
              'attendant',span(self.gaps)[0],'other passenger',span(self.neighbour)[0])
        print('Seat gap',span(self.contacts),'sole gap',span(self.heels))
        assert min(self.gaps)[0]>.018
        assert min(self.neighbour)[0]>.018
        assert max(abs(d) for d,t in self.contacts)<.006
        assert max(abs(d) for d,t in self.heels)<.004


if __name__=='__main__':
    from itertools import permutations
    for order in permutations((1,2,3)):
        decks=[Deck(i) for i in (0,1)]
        run.transfer_order(order)
        run.TICKS=range(run.FIRST_EXIT+1,run.FIRST_EXIT+3*run.STEP+1)
        for s in run.daytime(pilot):
            n=order[(int(s['tick'])-run.FIRST_EXIT-1)//run.STEP]
            for deck in decks:deck.check(s,n)
        assert s['phase']=='recovered'
        print('Transfer order',order)
        for deck in decks:deck.report()
