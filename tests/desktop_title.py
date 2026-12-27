"""Validate the UE opening including the parked world and file restore."""
import json
from pathlib import Path
import sys
from portable import PILOT,run


def check(folder,out):
    log=(out/'probe.log').read_text(errors='replace')
    assert 'SITARA title complete' in log and ': Error:' not in log
    assert 'Set new viewmode:' not in log
    views=[json.loads((out/f'title-{i:02}.json').read_text()) for i in range(91)]
    f=[v['state'] for v in views]
    for i,v in enumerate(views):
        print(i,'title' if v['title'] else 'flight',v.get('choice','-'),v.get('error',''),v['inspect'],f[i]['tick'])
    assert all(s==f[0] for s in f[:17])
    assert f[0]['tick']=='0' and f[0]['sequence']==0
    from configparser import ConfigParser
    config=ConfigParser(interpolation=None,strict=False,delimiters=('=',))
    config.read(Path(__file__).resolve().parents[1]/'desktop/Config/DefaultGame.ini')
    assert views[0]['product']==config['/Script/EngineSettings.GeneralProjectSettings']['ProjectName']
    assert views[0]['title'] and not views[0]['resume']
    assert views[0]['steady']!=views[2]['steady']
    for i in (0,2):
        assert (views[i]['elapsed']==views[i+1]['elapsed'])==views[i]['steady']
    assert views[4]['about'] and not views[5]['about']
    assert views[6]['choice']==1
    assert views[7]['inspect']==1 and views[8]['inspect']==3 and views[9]['inspect']==0
    assert views[10]['menu'] and views[11]['suspended'] and views[11]['resume']
    assert views[14]['error'] and not views[15]['error'] and not views[16]['title']
    assert f[17]['boarded'] and f[18]['checked'] and f[19]['phase']=='countdown'
    assert f[20]['hold'] and f[20]['tick']=='1000' and f[21]['paused']
    assert all(s==f[21] for s in f[21:27])
    assert views[25]['suspended'] and not views[26]['title']
    assert not views[27]['suspended'] and views[27]['resume'] and f[27]['tick']=='0'
    assert not views[28]['title'] and f[28]==f[21]
    assert views[30]['walk'] and not views[32]['walk'] and not views[32]['title']
    assert all(f[i]['tick']=='0' for i in [29,30,31,32])
    assert views[33]['menu'] and views[34]['suspended'] and views[35]['phases']
    assert views[36]['choice']==1 and 'replace' in views[37]['error']
    assert views[38]['loading'] and not views[39]['loading'] and 'cancelled' in views[39]['error']
    assert views[40]['suspended'] and not views[41]['title'] and all(s==f[32] for s in f[33:42])
    from mission import connection
    with connection(PILOT) as send:
        for start in range(1,8):
            i=42+(start-1)*4
            assert views[i]['title'] and not views[i]['suspended'] and views[i]['resume']
            assert views[i+1]['phases'] and views[i+2]['choice']==start-1
            result=views[i+3]
            assert not result['title'] and result['state']['tick']!='0', (start,result.get('error'))
            job=send('prepare '+str(start))['preparation']
            assert send('work '+str(job['target']))['preparation']['ready']
            reference=send('adopt')
            assert reference['events']==result['events'],start
            assert reference['state']==result['state'],start
    assert views[76]['title'] and not views[76]['suspended']
    assert views[77]['library'] and views[77]['records'] in range(3,7)
    assert views[78]['choice']==1 and not views[79]['title']
    assert f[79]==f[74] and f[79]['tick']=='1199'
    assert views[74]['events']==views[79]['events']
    assert views[80]['menu'] and views[81]['library'] and views[81]['suspended']
    assert views[82]['error'] and f[82]==f[79]
    assert f[83]==f[75] and views[83]['events']==views[75]['events']
    assert f[83]['phase']=='ascent' and f[83]['tick']=='1210'
    assert f[85]==f[21] and not views[85]['menu']
    library=folder/'Checkpoints'/f[74]['model']
    assert views[87]['library'] and views[88]['title'] and 'damaged' in views[88]['error']
    assert f[86]==f[87]==f[88]==f[89]
    assert views[89]['choice']==1 and not views[90]['title']
    assert f[90]==f[75] and views[90]['events']==views[75]['events']
    part,=library.glob('*.pending')
    cut=part.with_suffix('.sitara')
    assert part.read_bytes()==cut.read_bytes()==b'SITARA-1 partial'
    fresh=sorted(set(library.glob('*.sitara'))-{cut})
    assert len([p for p in fresh if '__live__' in p.name])==2
    assert len([p for p in fresh if '__before-' in p.name]) in range(2,5)
    assert all(p.read_bytes().startswith(b'SITARA-1 ') for p in fresh)
    assert views[77]['records']==len(fresh)-1 # periodic and boundary coincide
    assert views[87]['records']==views[77]['records']+1 # only the completed name appears
    assert len([p for p in fresh if '__before-ascent__' in p.name])==1
    for record in fresh:
        replay=run(PILOT,['restore '+record.read_text('ascii')])[0]['state']
        assert replay['model']==f[74]['model']
    print('Last two automatic saves and prior boundaries survived a new session. Manual slot preserved.')
    print('All seven reconstructed starts, recording protection, confirmation and cancellation passed.')
    files=list(folder.glob('*.sitara'))
    assert len(files)==1 and run(PILOT,['restore '+files[0].read_text('ascii')])[0]['state']==f[21]
    print('Opening, motion, about, gamepad selection, section, suspended flight, recording resume, walk and default passed')


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
