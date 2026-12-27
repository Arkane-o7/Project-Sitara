"""Relative light and colour bands in the 170 mm survey. These are photographic proxies."""
from pathlib import Path
from statistics import mean
import subprocess
import sys


def check(path):
    src=path/'survey-04.png'
    data=subprocess.check_output(['magick',src,'-resize','1280x720!','-depth','8','rgb:-'])
    def band(level):
        start=round(level*720)*1280+320
        strip=data[3*start:3*(start+141)]
        return [round(mean(strip[i::3]),2) for i in range(3)]
    peak=max(mean(band(y/720)) for y in range(250,410))
    lower=mean(band(.75))/peak
    blue,red=band(.40),band(.51)
    print(path, 'lower / peak',round(lower,3),'blue',blue,'warm',red)
    assert lower<.1 and blue[2]>blue[0] and red[0]>red[2], 'Excessive fill or reversed colours'


if __name__=='__main__':
    for path in sys.argv[1:]:
        check(Path(path))
