"""Long, valid recordings must cross the JS boundary without using the C stack."""
from portable import PILOT,WASM,run
from pathlib import Path
import struct
import sys
import zlib

initial=run(PILOT,['save'])[0]
header=initial['save'].split('#')[0].split()
assert header[-1]=='0'
count=4096
value=struct.unpack('<Q',struct.pack('<d',.25))[0]
commands=''.join(f'0 0 {i+1} 1 4 9 {value} ' for i in range(count))
payload=' '.join(header[:-1])+f' {count} '+commands
save=payload+'#'+str(zlib.crc32(payload.encode()))
assert len(save)>131072
print('Recording bytes',len(save))
for app in (PILOT,WASM):
    restored,current=run(app,['restore '+save,'save'])
    assert restored['state']['sequence']==count and current['state']['rate']==.25
    assert len(restored['events'])==count and current['save']==save
    print(app.name,count,'actions, re-encoded byte for byte')
if len(sys.argv)>1:
    Path(sys.argv[1]).write_text(save)
