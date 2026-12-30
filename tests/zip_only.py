"""Compare extracted and streamed handoffs on small artificial files."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from browser_package import fixture, reject
from package_web import pack, verify_archive, zip_allowance
from serve_web import verify_site, digest
from web_inputs import FILES, write_index


def check():
    with TemporaryDirectory() as temp:
        root=Path(temp)
        data=root/'source'
        bundle=root/'Sitara-Dry'
        site=bundle/'site'
        data.mkdir()
        fixture(data)
        stamps={p.name:digest(p) for p in data.iterdir()}
        model='a'*64
        client=site/'assets/player.js'
        client.parent.mkdir(parents=True)
        client.write_text('game')
        for name in ('index.html','flight.html'):
            (site/name).write_text(name)
        external={k:data/k for k in FILES}
        write_index(site,model,stamps,external)
        index=(bundle/'build-info.json').read_bytes()
        source=data/'vehicle.glb'
        original=source.read_bytes()
        source.write_bytes(b'changed')
        reject(lambda:write_index(site,model,stamps,external),'vehicle.glb')
        reject(lambda:pack(bundle,root/'outdated.zip',external),'vehicle.glb')
        source.write_bytes(original)
        archive=root/'only.zip'
        pack(bundle,archive,external)
        assert not (site/'vehicle.glb').exists()
        assert sorted(p.name for p in site.iterdir())==['assets','flight.html','index.html']
        assert archive.stat().st_size<zip_allowance(data)
        assert verify_archive(archive,bundle.name)==(model,len(FILES)+3)
        with ZipFile(archive) as z:
            assert len(z.namelist())==len(FILES)+4
            z.extractall(root/'out')
        extracted=root/'out'/bundle.name
        assert verify_site(extracted)==(model,len(FILES)+3)
        assert (extracted/'build-info.json').read_bytes()==index
        for name in FILES:
            (site/name).write_bytes((data/name).read_bytes())
        reject(lambda:write_index(site,model,stamps,external),'duplicate')
        write_index(site,model,stamps)
        assert index==(bundle/'build-info.json').read_bytes()
        normal=root/'normal.zip'
        pack(bundle,normal,{})
        with ZipFile(normal) as a, ZipFile(archive) as b:
            assert a.namelist()==b.namelist()
            assert all(a.read(k)==b.read(k) for k in a.namelist())
        source.write_bytes(b'new revision')
        assert verify_archive(archive,bundle.name)==(model,len(FILES)+3)
        assert verify_site(extracted)==(model,len(FILES)+3)
        with ZipFile(root/'short.zip','x') as z:
            z.writestr(bundle.name+'/build-info.json',index)
        reject(lambda:verify_archive(root/'short.zip',bundle.name),'inventory')
    print('Independent ZIP, byte equivalence, changed input, duplicate and missing entry tests passed.')


if __name__=='__main__':
    check()
