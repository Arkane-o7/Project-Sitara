"""Exercise the Mac Development launcher across separate processes and empty settings folders."""
from pathlib import Path
import argparse
import plistlib
import subprocess
import sys
import tempfile

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--archive',type=Path,default=ROOT/'artifacts/package/local')
parser.add_argument('--runs',type=int,default=24)
args=parser.parse_args()
if sys.platform!='darwin' or args.runs<1:
    parser.error('Choose a positive run count on macOS.')
folder=args.archive.resolve()/'Mac'
with (folder/'Sitara.app/Contents/Info.plist').open('rb') as src:
    identity=plistlib.load(src)['CFBundleIdentifier']
assert identity=='io.github.arkane-o7.sitara'
base=Path.home()/'Library/Containers'/identity/'Data/Library/Caches'
base.mkdir(exist_ok=True,parents=True)
out=ROOT/'artifacts/package/checks'/folder.parent.name/'start'
out.mkdir(exist_ok=True,parents=True)
for i in range(args.runs):
    output=out/f'start-{i:02}.log'
    with tempfile.TemporaryDirectory(prefix='SitaraStart-',dir=base) as path, output.open('w') as log:
        subprocess.run([folder/'Launch SITARA.command','-unattended','-NoSound',
                        '-UserDir='+path,'-stdout','-FullStdOutLogOutput','-ExecCmds=Quit'],
                       timeout=60,stdout=log,stderr=subprocess.STDOUT,check=True)
    body=output.read_text(errors='replace')
    assert 'LLM enabled' in body and ': Error:' not in body,output
    assert 'SITARA live ABI=' in body and 'LogExit: Exiting.' in body,output
    print(i+1,'of',args.runs,'initialization and orderly exit',flush=True)
