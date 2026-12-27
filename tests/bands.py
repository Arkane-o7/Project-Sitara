"""Compare relative spectra and playback headroom. No SPL calibration implied."""
import sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import welch

root=Path(sys.argv[1] if len(sys.argv)>1 else 'artifacts/mix')
def measure(name,start,length=3):
    rate,data=wavfile.read(root/(name+'.wav'))
    assert data.shape[1]==2
    samples=data[int(rate*start):int(rate*(start+length)),:]/32768.
    signal=samples.mean(axis=1)
    f,s=welch(signal,rate,nperseg=24576)
    assert np.std(signal)>0 and np.max(np.abs(samples))<.76
    bands={q:s[(f>=q/2**(1/6))&(f<q*2**(1/6))].sum() for q in 10*2**(np.arange(31)/3)}
    low=s[f<18].sum()/s.sum()
    treble=s[f>400].sum()/s.sum()
    print('%-10s  RMS %6.2f dBFS   peak band %6.1f Hz   <18 Hz %5.1f%%   >400 Hz %6.2f%%' %
        (name,20*np.log10(np.std(signal)),max(bands,key=bands.get),100*low,100*treble))
    return np.std(signal),low,treble

near=measure('tower',1.5)
far=measure('remote',6.5)
table=measure('table',1.4)
wind=measure('tracking',.1,2)
cabin=measure('cabin',1.5)
upper=measure('sealed',0,2.9)
assert max(near[1],far[1],table[1])<.16
assert .0001<wind[0]<far[0]<near[0]
assert near[2]>far[2]*2 and table[2]>far[2]*2
assert upper[0]<cabin[0] and cabin[2]<near[2]
