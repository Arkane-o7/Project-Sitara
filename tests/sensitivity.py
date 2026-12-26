"""Run the same physical scenario at selected sensitivity settings."""
import csv
import io
import subprocess
import sys

cases = ['nominal','--j2 0','--wind 0','--drag 0','--drag 0.75','--drag 1.25',
         '--density 0.9','--density 1.1','--thrust 0.99','--thrust 1.01','--pitch 5.3']

print('setting,phase,reason,met_s,perigee_km,apogee_km,peak_q_kPa,peak_g,upper_kg,service_kg')
for case in cases:
    args = [] if case=='nominal' else case.split()
    prefix = ['node'] if sys.argv[1].endswith('.js') else []
    r = subprocess.run([*prefix,sys.argv[1],'--interval','30',*args],
                       check=True,text=True,capture_output=True)
    sample = list(csv.DictReader(io.StringIO(r.stdout)))[-1]
    assert sample['phase'] in ('orbit','failed')
    print(case,sample['phase'],sample['cause'],sample['met'],
          *(f"{float(sample[k])/1000:.3f}" for k in ('perigee','apogee','maxq')),
          *(f"{float(sample[k]):.3f}" for k in ('maxg','cy','sm')),sep=',')
