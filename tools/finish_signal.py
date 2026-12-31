"""Assemble the first signal demo from reviewed application captures."""
import argparse
import json
from pathlib import Path
import subprocess

from quiet import defer_heavy_job


def finish(ends, mission, labels, score, output):
    defer_heavy_job()
    if output.exists():
        raise FileExistsError(output)
    if (mission/'listener.f32').stat().st_size != 1051*2400*8:
        raise ValueError('Stereo listener and edit duration disagree')
    cmd=['ffmpeg','-hide_banner','-nostdin','-nostats','-loglevel','error','-n',
         '-filter_complex_threads','3']
    for path,frames in [(ends/'build.mp4',149),(mission/'all.mp4',1051),(ends/'challenge.mp4',200)]:
        raw=subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0',
                                     '-show_entries','stream=width,height,nb_frames,r_frame_rate',
                                     '-of','json',str(path)])
        stream=json.loads(raw)['streams'][0]
        if [stream[n] for n in ('width','height','nb_frames','r_frame_rate')]!=[1920,1080,str(frames),'20/1']:
            raise ValueError('Unexpected video source '+path.name)
        cmd+=['-i',str(path)]
    for name,duration in [('build',4),('crew',4),('pair',3.75),('end',4)]:
        cmd+=['-loop','1','-framerate','20','-t',str(duration),'-i',str(labels/(name+'.png'))]
    cmd+=['-i',str(score),'-f','f32le','-ar','48000','-ac','2','-i',str(mission/'listener.f32')]
    tower=[]
    # Earlier captures have no tower shot. Never label a cut that skipped it.
    if (mission/'tower.json').exists():
        report=json.loads((mission/'tower.json').read_text())
        samples=report['samples']
        tick=report['tick']
        cuts=json.loads((mission/'cuts.json').read_text())
        shot=next(s for s in cuts if s['label']=='27-escape' and s['i']==0)
        if (len(samples)!=80 or shot['n']!=len(samples) or shot['start']+shot['n']!=718 or
                shot['tick']!=tick-18 or any(s['tick']!=tick-18+i or s['tower']!=(s['tick']<tick)
                or not s['capsule'] or not s['service'] or s['boosters'] for i,s in enumerate(samples))):
            raise ValueError('Check the nominal escape tower shot and crew stack')
        cmd+=['-loop','1','-framerate','20','-t','4','-i',str(labels/'tower.png')]
        start=(149+shot['start'])/20
        tower=[
            f'[9:v]format=rgba,fade=in:d=0.25:alpha=1,fade=out:st=3.60:d=0.35:alpha=1,setpts=PTS+{start}/TB[tower]',
            '[v2][tower]overlay=0:14:eof_action=pass[departure]'
        ]
    # The orbital shot is a different vehicle, identified as a second flight.
    # The matching acoustic stem begins exactly after the construction shots.
    graph=[
        '[0:v][1:v][2:v]concat=n=3:v=1:a=0,setsar=1,format=yuv420p[flight]',
        '[3:v]format=rgba,fade=in:d=0.28:alpha=1,fade=out:st=3.50:d=0.45:alpha=1,setpts=PTS+0.15/TB[build]',
        '[4:v]format=rgba,fade=in:d=0.3:alpha=1,fade=out:st=3.45:d=0.45:alpha=1,setpts=PTS+7.45/TB[crew]',
        '[5:v]format=rgba,fade=in:d=0.22:alpha=1,fade=out:st=3.25:d=0.45:alpha=1,setpts=PTS+43.35/TB[pair]',
        '[flight][build]overlay=330:746:eof_action=pass[v1]',
        '[v1][crew]overlay=0:643:eof_action=pass[v2]',
        *tower,
        ('[departure]' if tower else '[v2]')+'[pair]overlay=0:-36:eof_action=pass,fade=out:st=69.65:d=0.35[edited]',
        '[6:v]format=yuv420p,setsar=1,fade=in:d=0.25,fade=out:st=3.7:d=0.30[card]',
        '[edited][card]concat=n=2:v=1:a=0[v]',
        '[7:a]volume=5dB,atrim=duration=70,afade=out:st=69.55:d=0.45[music]',
        '[8:a]volume=5dB,adelay=7450:all=1[physical]',
        '[music][physical]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.92:latency=1,apad=whole_dur=74[a]'
    ]
    cmd+=['-filter_complex',';'.join(graph),'-map','[v]','-map','[a]','-map_metadata','-1',
          '-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','fast','-threads','3',
          '-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart',
          '-metadata','title=SITARA · First Signal','-metadata','comment=Edited gameplay. Fictional crew rehearsal and separate Saathi launch.',
          str(output)]
    defer_heavy_job()
    subprocess.run(cmd,check=True)
    print(output.name,output.stat().st_size,'bytes')


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    for name in ['ends','mission','labels','score','output']:
        cli.add_argument(name,type=Path)
    finish(**vars(cli.parse_args()))
