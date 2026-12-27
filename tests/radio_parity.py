"""Cross-load a report interrupted at an actual horizon and review both branches."""
import argparse
from pathlib import Path
from portable import PILOT,WASM,run,equivalent

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--native',type=Path,default=PILOT)
parser.add_argument('--wasm',type=Path,default=WASM)
args=parser.parse_args()

launch=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','cmd 0 4 1 4 9 1000']
# Fixed ticks for the rehearsal without a hold. Test the exact edge with
# adjacent snapshots on either side, including the five-tick processing lag.
aos,los,shar=195528,205885,239625
initial=launch+['advance 178000 0','cmd 178000 5 1 3 11 6','cmd 178000 6 6 3 23 2']
steps=lambda *ts:[f'advance {t} 0' for t in ts]
original=initial+steps(aos-1,aos,aos+1,aos+4,aos+5,aos+6)+[f'cmd {aos+6} 7 6 3 11 1']
original+=steps(los-20,los-2)+[f'cmd {los-2} 8 1 1 24 0']+steps(los-1,los,los+1)+['save']
retry=steps(shar-1,shar,shar+1,shar+4,shar+5,shar+6)+['save']
review=[f'seek {t}' for t in [shar+5,los-1,los,aos-1,aos,aos+5,los+1,shar+6]]
sibling=[f'branch {los-20} 2',f'cmd {los-20} 8 1 1 24 0',*steps(los-15,los+1,shar+6),'save']
scenario=original+retry+review+sibling
left,right=[run(p,scenario) for p in (args.native,args.wasm)]
errors={}
equivalent(left,right,errors)
for exe,expected,other in [(args.native,left,right),(args.wasm,right,left)]:
    base=len(original)-1
    pending=expected[base]['state']
    assert pending['network']['stage']=='stored' and not pending['network']['report']
    assert expected[base]['save']==other[base]['save']
    rows=run(exe,['restore '+other[base]['save']]+retry+review+sibling)
    assert rows[0]['state']==pending and rows[1:]==expected[base+1:]
    parent=rows[len(retry)]
    assert parent['state']['network']['report']['received']==str(shar+5)
    assert rows[len(retry)+len(review)]['state']==parent['state']
    assert rows[-1]['state']['branch']==2 and parent['state']['branch']==1
    new=rows[-1]['state']['network']
    assert new['report']['received']==str(los-15)
    assert new['report']['station']==2 and new['interruptions']==0
    assert parent['state']['network']['report']['station']==1
    assert new['completed']==parent['state']['network']['completed']==1
    assert rows[-1]['save']!=parent['save']
print(len(scenario),'native and WASM snapshots. Queued reply, cross-load, rewind and early sibling passed.',errors)
