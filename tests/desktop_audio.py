"""Validate actual stereo buffers requested by the Unreal audio mixer."""
from array import array
from pathlib import Path
import math
import re
import sys
import wave

log=Path(sys.argv[1])
trace=log.read_text(errors='replace')
assert ': Error:' not in trace
m=re.search(r'SITARA microphone finished hz=(\d+) start=(\d+) release=(\d+) frames=(\d+) lag=([.\d]+) drops=(\d+) faults=(\d+)',trace)
assert m,trace[-1200:]
rate,start,release,frames=map(int,m.groups()[:4])
lag=float(m[5])
expected=.125130 if 'low' in log.parent.name else 5.189745
assert abs(lag-expected)<.0001,(lag,expected)
assert m[6]==m[7]=='0',m.groups()
assert abs((release-start)/rate-1)<.12,m.groups()
samples=array('f',log.with_name('listener.f32').read_bytes())
assert len(samples)==2*frames
assert max(map(abs,samples))<.76
def segment(begin,end):
    return samples[2*(start+round(rate*begin)):2*(start+round(rate*end))]
def rms(pair):
    return math.sqrt(sum(v*v for v in pair)/len(pair))
index=next(i//2 for i,v in enumerate(samples[2*start:]) if abs(v)>1e-6)+start
measured=(index-release)/rate
assert abs(measured-lag)<.055,(m.groups(),measured)
assert rms(segment(6.5,7.5))>.001
assert rms(segment(8.35,8.85))==0
assert rms(segment(9.2,9.9))>.002
assert rms(segment(10.2,10.7))==0
mono=segment(11.,11.55)
assert rms(mono)>.002 and mono[0::2]==mono[1::2]
assert rms(segment(11.9,12.4))==0
assert 'Vibration through the seat' in trace
assert 'Ignition reaches microphone' in trace
with wave.open(str(log.with_name('listener.wav')),'wb') as w:
    w.setparams((2,2,rate,0,'NONE',''))
    w.writeframes(array('h',(round(v*32767) for v in samples[2*start:])).tobytes())
print('Stereo',rate,'Hz. Release to sound %.6f s, expected %.6f s. Vacuum, cabin, mute, mono and pause verified.'%(measured,lag))
