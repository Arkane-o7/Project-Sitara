"""Compare complete exposure and exterior restoration at identical pilot ticks."""
import json,sys
from pathlib import Path
from PIL import Image,ImageStat
if len(sys.argv)!=3:raise SystemExit("Provide High and Low offscreen preparation proof folders.")
a,b=map(Path,sys.argv[1:])
assert a.resolve()!=b.resolve()
for folder,low in ((a,False),(b,True)):
    cmd=next(line for line in (folder/'probe.log').read_text(errors='replace').splitlines() if line.startswith("LogInit: Command Line:"))
    assert ('-SitaraLow' in cmd.split())==low and '-SitaraPreparationTest' in cmd.split()
def shot(low,i):
    d=b if low else a
    p=d/f'preparation-{i:02}'
    image=Image.open(p.with_suffix('.png')).convert('RGB')
    w,h=image.size
    area=image.crop((int(.16*w),int(.13*h),int(.84*w),int(.78*h))).convert('L')
    data=json.loads(p.with_suffix('.json').read_text())
    return ImageStat.Stat(area).mean[0],sum(area.histogram()[251:])/area.width/area.height,data
deltas=[]
for i in (1,8,13,20,21,23,25,27,30,38,42,44):
    bright,clip,row=shot(False,i)
    other,oclip,test=shot(True,i)
    print(i,row['label'],round(bright,2),round(other,2),round(clip*100,2),round(oclip*100,2))
    assert row["state"]==test["state"] and row["label"]==test["label"]
    if i<28:
        assert min(bright,other)>15 and max(bright,other)<180
        deltas.append((abs(bright-other),clip,oclip))
    elif i==38:
        assert abs(bright-other)<10 and min(bright,other)>95
assert max(x[0] for x in deltas)<18,deltas
assert max(max(x[1:]) for x in deltas)<.035
