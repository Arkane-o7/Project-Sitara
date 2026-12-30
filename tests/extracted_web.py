"""Compare a fresh offline game directory with its local delivery ZIP."""
import argparse
from pathlib import Path
import sys
from zipfile import ZipFile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from package_web import verify_archive
from serve_web import verify_site, digest, digest_stream


def compare(archive, folder):
    name = folder.name
    assert name == archive.stem
    verified = verify_archive(archive, name)
    assert verify_site(folder) == verified
    with ZipFile(archive) as z:
        members = set(z.namelist())
        files = {p.relative_to(folder.parent).as_posix():p for p in folder.rglob('*')
                 if p.is_file() and not p.is_symlink()}
        assert members == files.keys(), sorted(members ^ files.keys())
        for member, path in files.items():
            with z.open(member) as stream:
                assert digest_stream(stream)==digest(path), member
            if member.endswith('.command'):
                assert z.getinfo(member).external_attr >> 16 & 0o111, member
    print('Verified',len(members),'files',verified[1],'site inputs',verified[0])
    print('Archive',archive.stat().st_size,digest(archive))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive",type=Path)
    parser.add_argument("folder",type=Path)
    args=parser.parse_args()
    compare(args.archive,args.folder)
