"""Decode both media tracks outside the canvas that produced them."""
from array import array
import json
from pathlib import Path
import subprocess

def check(movie, *, muted=False):
    metadata = json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams',
        '-show_entries','packet=codec_type,pts_time,duration_time','-of','json',movie]))
    packets = metadata['packets']
    ends = []
    for kind in ('audio','video'):
        track = [t for t in packets if t['codec_type'] == kind]
        stamps = [float(t['pts_time']) for t in track]
        assert len(stamps)>24 and stamps==sorted(stamps), (kind,len(stamps))
        ends.append(stamps[-1])
    assert min(ends)>3 and abs(ends[0]-ends[1])<.6, ends
    args = ['ffmpeg','-nostdin','-v','error','-threads','1','-i',movie]
    samples = array('h',subprocess.check_output([*args,'-map','0:a:0','-ac','1','-ar','16000','-f','s16le','-']))
    level = max(map(abs,samples))
    if muted:
        assert level==0, ('Unexpected audio on muted recording',level)
    else:
        assert 100 < level < 32767, level
    pixels = subprocess.check_output([*args,'-map','0:v:0','-vf','fps=4,scale=40:24',
                                     '-pix_fmt','gray','-f','rawvideo','-'])
    frames = [pixels[n:n+960] for n in range(0,len(pixels),960)]
    assert len(set(frames))>=10 and all(max(f)-min(f)>32 for f in frames), 'Black or frozen frames'
    print(movie.name, len(frames), 'samples, A/V end',ends,'s, peak',level)

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--muted',action='store_true',help='Require complete silence in a muted capture')
    parser.add_argument('movies',type=Path,nargs='+')
    args=parser.parse_args()
    for path in args.movies:
        check(path,muted=args.muted)
