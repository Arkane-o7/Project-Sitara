"""Count the actual submitted sprites and check visible gaps in the forward triplet."""
from pathlib import Path
import json
import subprocess
import sys
from statistics import mean

def gap(path):
    pixels=subprocess.check_output(['magick',path,'-resize','1280x720!','-depth','8','rgb:-'])
    assert len(pixels)==3*1280*720
    # Y = 366, T+137.0 at the fixed west lens. Blue avoids clipping the
    # brightest red and green samples in the Unreal tone mapper.
    def b(x):
        return mean(pixels[3*(366*1280+x-2)+2:3*(366*1280+x+3)+2:3])
    peaks=[b(x) for x in (608,638,669)]
    between=[b(x) for x in (623,652)]
    contrast=min(peaks)-max(between)
    print(path,'cool-channel peak to valley',round(contrast,1))
    assert contrast>35,'Merged triplet'

root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('artifacts/kick/v6/reg-track')
for folder,mode in [('track','gpu'),('track-low','gl')]:
    ue=Path('artifacts/ue')/folder
    mac=json.loads((ue/'track.json').read_text())
    web=json.loads((root/(mode+'.json')).read_text())
    assert len(mac)==len(web)==31
    for left,right in zip(mac,web):
        assert left['tick']==right['tick'] and left['plume']==right['plume']
    for row in (mac,web):
        assert [v['tick'] for v in row if v['plume']]==[3921,3925,3930,3940]
    print(mode,'peak separation cards',max(v['plume'] for v in web))
    gap(ue/'track-12.png')
    gap(root/(mode+'-12.png'))
