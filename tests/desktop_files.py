"""Throwaway flight library, interruption and controller-driven restore tests."""
import json
import sys
import zlib
from pathlib import Path

from portable import PILOT, run


def prepare(folder):
    folder.mkdir(parents=True, exist_ok=False)
    record = run(PILOT, ['save'])[0]['save'].encode('ascii')
    header = record.split(b'#')[0].replace(b'SITARA-1 ', b'SITARA-9 ', 1)
    different = header + b'#' + str(zlib.crc32(header)).encode('ascii')
    (folder/'0001-foreign.sitara').write_bytes(different)
    (folder/'0002-cut.sitara').write_bytes(record[:-4])
    (folder/'9999-interrupted.pending').write_bytes(record[:-4])


def check_rows(frame, parts):
    """Count distinct, legible bands of ink in the rendered inventory."""
    from PIL import Image
    with Image.open(frame) as png:
        w,h=png.size
        scale=min(w/1140,h/680)
        x,y=(w-760*scale)*.5,(h-482*scale)*.5
        area=png.crop((round(x+399*scale),round(y+156*scale),
                       round(x+731*scale),round(y+364*scale))).convert('RGB')
    # Both label and value colours clear this threshold. Count them
    # together so an overlap in either column closes the same gap.
    rows=[]
    for j in range(area.height):
        ink=area.crop((0,j,area.width,j+1)).getextrema()[1][1]>110
        if not ink:continue
        if not rows or rows[-1][1]+1<j:rows.append([j,j])
        else:rows[-1][1]=j
    expected=sum(p['initial']>0 for p in parts)+2  # heading and peaks
    print(frame.name, w,h,len(rows),'inventory lines incl. heading and peaks',rows)
    assert len(rows)==expected, 'Propellant or peak row missing or overlapping'
    assert min(b[0]-a[1]-1 for a,b in zip(rows,rows[1:]))>=max(1,int(2*scale))
    assert min(b-a+1 for a,b in rows)>=int(6*scale)


def check(folder, out):
    log = (out/'probe.log').read_text(errors='replace')
    assert 'SITARA recordings complete' in log and ': Error:' not in log
    assert 'Set new viewmode:' not in log and 'Tracing Screenshot "ScreenShot' not in log
    frames = [json.loads((out/f'files-{i:02}.json').read_text()) for i in range(48)]
    f = [a['state'] for a in frames]
    for i,a in enumerate(frames):
        print(i, a['page'], a['choice'], a['count'], f[i]['tick'], f[i]['phase'], a['status'])
    assert frames[0]['count'] == 2 and frames[0]['page'] == 'load'
    assert 'damaged' in frames[1]['status'] and 'another' in frames[3]['status']
    assert all(x==f[0] for x in f[1:5])
    assert f[8]['hold'] and not f[8]['paused']
    assert f[9]['paused'] and f[9]['hold'] and f[9]['tick']=='1000'
    assert f[9]==f[10]==f[11] and 'Saved' in frames[10]['status']
    assert not f[12]['paused'] and f[12]['hold'] and not f[13]['hold']
    assert [a['view'] for a in frames[14:17]] == [7,8,9]
    assert f[16]==f[17]==f[18] and 'Saved' in frames[17]['status']
    assert f[16]['tick']=='4550'
    assert frames[19]['map'] and f[19]['phase']=='qualifying'
    assert frames[20]['count']==4 and frames[21]['choice']==1
    assert f[19]==f[20]==f[21] and f[22]==f[9] and not frames[22]['map']
    assert f[24]==f[16] and f[25]==f[19] and frames[25]['map']
    assert f[26]==f[27]==f[25] and frames[27]['page']=='restart'
    assert f[28]['phase']=='pad' and f[28]['tick']=='0' and f[28]['run']!=f[25]['run']
    assert f[30]==f[16] and f[31]['phase']=='orbit'
    assert frames[32]['page']=='menu' and frames[34]['page']=='exercise' and f[31]==f[34]
    assert f[35]['phase']=='pad' and f[35]['cutoff']==680 and abs(f[35]['pitchFaultDeg']-7.7)<.0001
    assert f[39]['cause']=='surface-intersection' and f[39]['phase']=='failed'
    assert f[39]['altitude']>400000 and f[39]['perigee']<0 and f[39]['intersects']
    assert f[39]==f[40]==f[46]==f[47] and frames[39]['map'] and not frames[46]['map']
    assert frames[40]['page']==frames[47]['page']=='report'
    for index in (40,47):check_rows(out/f'files-{index}.png',f[index]['parts'])
    assert 'Saved' in frames[43]['status']
    recordings = sorted(folder.glob('*.sitara'))
    assert len(recordings)==5
    for file, index in zip(recordings[2:],(9,16,39)):
        raw=file.read_text('ascii')
        reply=run(PILOT,['restore '+raw,'save'])
        assert reply[0]['state']==f[index] and reply[1]['save']==raw
    assert len(list(folder.glob('*.pending')))==1
    assert (folder/'9999-interrupted.pending').read_bytes()==recordings[1].read_bytes()
    assert (folder/'0001-foreign.sitara').read_bytes().startswith(b'SITARA-9 ')
    print('Mac files, interrupted save, damaged/foreign rejection, hold and release restore, restart, coast and high arc exercise passed')


if __name__=='__main__':
    if sys.argv[1]=='prepare':
        prepare(Path(sys.argv[2]))
    else:
        check(Path(sys.argv[1]),Path(sys.argv[2]))
