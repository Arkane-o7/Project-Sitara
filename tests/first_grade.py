"""Check the current First Pad grade against actual triangulated vertices."""
from pathlib import Path
import sys
import json
import math

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from first_pad_survey import ROOT,registration,ground
import terrain

ref=registration()
level=7
step=2
half=40
max_error=.002
phi=-math.radians(ref['grid_north_deg'])
c=math.cos(phi)/ref['scale']
s=math.sin(phi)/ref['scale']

def test(folder):
    versions=[ground(folder,t,ref) for t in ('','-low')]
    maximum=[0.,0.]
    gap=0.
    count=0
    for n in range(-half,half+1,step):
        for e in range(-half,half+1,step):
            x=ref['east']+c*e-s*n
            y=ref['north']+s*e+c*n
            expected=level-14-(x*x+y*y)/(2*6378136.6)
            values=[surface(e,n) for surface in versions]
            for i,z in enumerate(values):
                maximum[i]=max(maximum[i],abs(z-expected))
            gap=max(gap,abs(values[0]-values[1]))
            count+=1
    print(count,'locations, maximum absolute error and tier gap, metres',
          *[round(v,6) for v in maximum],round(gap,6))
    assert max(*maximum,gap)<max_error,'Large triangles cross the edge of the grade'

def recipe(folder):
    meta=json.loads((folder/'site.json').read_bytes())
    for low in (False,True):
        rows,common,east=terrain.layout(meta,low)
        relevant=[v for v in rows if abs(v-terrain.FLP_N)<=half]
        assert math.isclose(relevant[0]-relevant[-1],2*half)
        assert len(rows)==len(set(rows))
        assert all(n in rows for n in range(-9000,11251,250))
        assert len(rows)<=(191 if low else 336)
        anchors=set()
        for n in relevant:
            coast,cols=terrain.columns(meta,n,common,east)
            assert len(cols)==(220 if low else 353)
            assert all(a<b for a,b in zip(cols,cols[1:]))
            assert cols[-2:]==[coast-22,coast]
            for e in (terrain.FLP_E-half,terrain.FLP_E,terrain.FLP_E+half):
                assert e in cols
                anchors.add((n,e))
            for e in cols:
                if abs(e-terrain.FLP_E)<=half:
                    assert math.hypot(e-terrain.FLP_E,n-terrain.FLP_N)<65
        print('Low' if low else 'High',len(anchors),'pinned vertices with every inner face in the 65 m grade')
if __name__=='__main__':
    args=sys.argv[1:]
    check=recipe if '--recipe' in args else test
    paths=[x for x in args if x!='--recipe']
    check(Path(paths[0]) if paths else ROOT/'build/web-data')
