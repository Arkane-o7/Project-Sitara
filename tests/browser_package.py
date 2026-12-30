"""Check the handoff and extraction guards using tiny local files. No browser or bundle."""
from pathlib import Path
import json
import struct
import sys
from tempfile import TemporaryDirectory

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from serve_web import verify_site, digest, address
from package_web import GUIDES
from web_inputs import check_data, FILES, MOVING, check_site, write_index


def reject(call, match):
    try:
        call()
    except ValueError as error:
        assert match in str(error), str(error)
        return
    raise AssertionError('Not rejected: '+match)


def fixture(folder):
    for name in FILES:
        (folder/name).write_bytes(name.encode())
    (folder/'site.json').write_text(json.dumps(dict(crs=32644,spacing=250,edge=[2]*81)))
    (folder/'T_Grove.png').write_bytes(b'\x89PNG\r\n\x1a\n'+b'\0'*8+struct.pack('>II',1024,512))
    for k,suffix in enumerate(('','-low')):
        (folder/('shar'+suffix+'.bin')).write_bytes(struct.pack('<4sIII',b'SDEM',1,2,2)+b'\0'*80)
        data=bytearray(struct.pack('<4sIII',b'SFOR',1,3-k,28))
        for i in range(3-k):
            data+=struct.pack('<6f4B',i,0,1,4,7,0,0,0,0,2)
        (folder/('stands'+suffix+'.bin')).write_bytes(data)


def verify():
    assert address(4179, False)=='http://127.0.0.1:4179/flight.html'
    start=GUIDES['Start here.txt']
    assert len(start.splitlines())<=64
    assert 'Build rocket' in start and 'First flight' in start
    assert 'hangar.html' in GUIDES['Flight manual.txt']
    assert all(t in GUIDES['Flight manual.txt'] for t in ('Rewind ascent','Before inputs','Pilot cue','Review loss'))
    assert all(t in GUIDES['Flight manual.txt'] for t in ('Aarambh 01','Compare starts','Pilot starts','I to ignite'))
    assert all(t in GUIDES['Flight manual.txt'] for t in ('Dock two flights','Build second rocket','Choose target','Start transfer'))
    assert all(t in GUIDES['Flight manual.txt'] for t in ('Fly by hand','C advances','orange diamond','X cuts liquid'))
    assert all(t in GUIDES['Flight manual.txt'] for t in ('Sagar 01','Recover capsule','Burn to cutoff','Retry from orbit','float'))
    assert all(t in GUIDES['Flight manual.txt'] for t in ('Indu 01','Release lander','150 m','Hover','Retry final approach'))
    assert 'Open History' in GUIDES['Flight manual.txt']
    assert all(t in GUIDES['Flight manual.txt'] for t in ('Orbit Mars','Lohit 01','Braking point','MOLA','Side pass','Correct now'))
    for cue in ['Fly HLVM3','Career','P, 0, Enter','P, 1, Enter','V, Q','Tilt','4, J','Plan day three','Unbuckle','P, 2, Enter','X for the cockpit','Rewind entry','F2','F3','Flight manual.txt','Advanced shots.txt']:
        assert cue in start,cue
    for phrase in ['Astronaut career','Launch watch','Burn','Suit up','Practice cutoff','Preview on map','Find earlier pass','Aim for manual burn','Anti-normal','cross-track','CE20','4 min early','At point','Coast to',
                   'From zone centre','From burn forecast','Move through the cabin','Catch','Arrival vs forecast',
                   'LEFT, LEVEL, DATA and RIGHT','Entry screen','estimated misses']:
        assert phrase in GUIDES['Flight manual.txt'],phrase
    assert 'PNG' in GUIDES['Advanced shots.txt'] and 'WAVs' in GUIDES['Advanced shots.txt']
    film='http://127.0.0.1:4338/flight.html?film=india&reel=flight'
    assert address(4338, False, True)==film
    assert address(4338, True, True)==film+'&quality=low&backend=gl'
    assert address(4187, True)=='http://127.0.0.1:4187/flight.html?quality=low&backend=gl'
    for invalid in (-1, 0, 65536):
        reject(lambda:address(invalid, False), 'port')
    hall={'hall.json','hall.glb','hall-low.glb'}
    earth={'shore.bin','night.bin','peninsula.jpg','peninsula-night.bin','night-world.bin','night-world-low.bin'}
    moon={'moon'+tier+ext for tier in ('','-low') for ext in ('.jpg','.bin','-approach.bin')}
    moon.add('landing.sit')
    mars={'mars.jpg','mars-high.jpg','mars.bin','mars-low.bin','mars-datum.bin'}
    assert moon|mars<=FILES and len(FILES-moon-mars)==46
    assert hall|earth|{'cut.bin','cut-low.bin'}<=FILES and len(MOVING)==13
    with TemporaryDirectory() as folder:
        root=Path(folder)
        site=root/'site'
        site.mkdir()
        fixture(site)
        check_data(site)
        assert check_site(site)==(3,2)
        for name in sorted(moon|mars):
            part=site/name
            original=part.read_bytes()
            part.unlink()
            reject(lambda:check_data(site),name)
            part.write_bytes(original)
        path=site/'stands-low.bin'
        low=path.read_bytes()
        path.write_bytes(low[:-1])
        reject(lambda:check_site(site),'Invalid canopy')
        path.write_bytes(low[:-1]+b'\x03')
        reject(lambda:check_site(site),'Low canopy')
        path.write_bytes(low)
        sky=site/'T_Grove.png'
        atlas=sky.read_bytes()
        sky.write_bytes(b'not a texture')
        reject(lambda:check_site(site),'atlas')
        sky.write_bytes(atlas)
        (site/'shar-low.bin').write_bytes(b'SDEM')
        reject(lambda:check_site(site),'terrain')
        fixture(site)
        (site/'shore.bin').unlink()
        reject(lambda:check_data(site),'shore.bin')
        (site/'shore.bin').write_bytes(b'shore.bin')
        (site/'pilot.wasm').unlink()
        reject(lambda:check_data(site),'pilot.wasm')
        (site/'pilot.wasm').write_bytes(b'pilot.wasm')
        (site/'old.js').write_text('obsolete')
        reject(lambda:check_data(site),'old.js')
        (site/'old.js').unlink()
        stamps={p.name:digest(p) for p in site.iterdir()}
        for name in ['flight.html','index.html']:(site/name).write_text(name)
        (site/'assets').mkdir()
        script=site/'assets/client.js'
        script.write_text('entry')
        folder_model='a'*64
        build=lambda:write_index(site,folder_model,stamps)
        path.write_bytes(low[:-3])
        reject(build,'stands-low.bin')
        path.write_bytes(low)
        build()
        verify=lambda:verify_site(root)
        assert verify()==(folder_model,len(FILES)+3)
        index=root/'build-info.json'
        original=index.read_bytes()
        for name in sorted(hall|earth):
            unit=site/name
            contents=unit.read_bytes()
            unit.unlink()
            reject(verify,name)
            unit.write_bytes(contents[:-1])
            reject(verify,name)
            unit.write_bytes(contents)
            data=json.loads(original)
            del data['site'][name]
            data['count']-=1
            index.write_text(json.dumps(data))
            reject(verify,'incomplete')
            index.write_bytes(original)
        (site/'.DS_Store').write_bytes(b'unrelated')
        assert verify()==(folder_model,len(FILES)+3)
        script.write_text('other')
        reject(verify,'assets/client.js')
        script.unlink()
        reject(verify,'assets/client.js')
        script.write_text('entry')
        manifest=root/'build-info.json'
        data=json.loads(manifest.read_text())
        del data['site']['pilot.wasm']
        manifest.write_text(json.dumps(data))
        reject(verify,'incomplete')
        manifest.write_text('[]')
        reject(verify,'incomplete')
        manifest.unlink()
        reject(verify,'build-info.json')
    print(f'{len(FILES)} input names, return coast, peninsula day and night, mission room, terrain and canopy, mid-build change, missing, modified and incomplete extraction checks passed.')


if __name__=='__main__':
    verify()
