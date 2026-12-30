"""Decode both media tracks outside the canvas that produced them."""
from array import array
import json
from pathlib import Path
import subprocess
import sys

def check(movie):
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
    assert 100 < level < 32767, level
    pixels = subprocess.check_output([*args,'-map','0:v:0','-vf','fps=4,scale=40:24',
                                     '-pix_fmt','gray','-f','rawvideo','-'])
    frames = [pixels[n:n+960] for n in range(0,len(pixels),960)]
    assert len(set(frames))>=10 and all(max(f)-min(f)>32 for f in frames), 'Black or frozen frames'
    print(movie.name, len(frames), 'samples, A/V end',ends,'s, peak',level)

for path in sys.argv[1:]:
    check(Path(path))
