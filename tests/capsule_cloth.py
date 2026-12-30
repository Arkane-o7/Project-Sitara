"""Check both workshop meshes against the original G103 holdout measurements."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from capsule import SAGAR
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from compare_canopy import SIGHTS,fit,check

SURVEY="""
import {readFileSync} from 'node:fs'
import * as T from 'three/webgpu'
import {recovery} from './src/history/canopies.ts'
const s=JSON.parse(readFileSync(0,'utf8'))
const [w,x,y,z]=s.q
const q=new T.Quaternion(x,y,z,w)
const convert=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
const cm=new T.Group()
cm.quaternion.copy(q).multiply(convert.invert())
cm.position.set(0,-s.centre,0).applyQuaternion(cm.quaternion)
const cloth=recovery(process.argv[1]==='low',false,true)
const c=s.capsule
cloth.place({...s,...c,mainTick:c.mains,dragTick:c.drogues},cm,v=>new T.Vector3(...v),s.world)
cloth.root.updateMatrixWorld()
const result=[]
for(const mesh of cloth.root.children){
  if(!mesh.visible||!mesh.isMesh)continue
  const position=mesh.geometry.attributes.position
  const points=[]
  for(let i=0;i<position.count;i++){
    const v=new T.Vector3().fromBufferAttribute(position,i)
    points.push(v.applyMatrix4(mesh.matrixWorld).toArray())
  }
  result.push({points,centre:mesh.position.toArray(),axis:new T.Vector3(0,1,0).applyQuaternion(mesh.quaternion).toArray()})
}
console.log(JSON.stringify(result))
"""


def capture(s,detail):
    process=subprocess.run(['node','--experimental-strip-types','--input-type=module','-e',SURVEY,detail],
                           cwd=ROOT/'web',input=json.dumps(s),capture_output=True,text=True)
    assert process.returncode==0,process.stderr
    items=json.loads(process.stdout)
    assert len(items)==3
    group=[]
    spans=[]
    for item in items:
        points=np.asarray(item['points'])
        assert np.isfinite(points).all()
        centre=np.asarray(item['centre'])
        axis=np.asarray(item['axis'])
        z=np.einsum('ij,j->i',points-centre,axis)
        vent=centre+axis*np.max(z)
        transverse=points-centre-z[:,None]*axis
        diameter=2*np.max(np.linalg.norm(transverse,axis=1))
        print("Extrema",diameter,np.ptp(z))
        assert 16.5<diameter<18 and 6<np.ptp(z)<8
        spans.append(diameter)
        group.append((points,None,vent))
    print(detail,'main spans (m)',np.round(spans,2))
    return group


def review(exe):
    commands=[SAGAR,'clock 7200','go','step 14000','home 45 95 0','burn','separate']+['nextentry']*5
    out=subprocess.run([exe],input=''.join('shop '+c+'\n' for c in commands),text=True,capture_output=True,check=True)
    s=json.loads(out.stdout.splitlines()[-1])['state']
    assert s['capsule']['mode']=='mains' and s['capsule']['area']==1
    up=np.array(s['r'])/np.linalg.norm(s['r'])
    for detail in ('low','high'):
        group=capture(s,detail)
        for stamp,(centres,extrema) in SIGHTS.items():
            lens,order,errors=fit(np.asarray([item[2] for item in group]),up,centres)
            residual,_=check(group,lens,order,extrema)
            print(stamp,'held-out pixels, median / max',round(np.median(abs(residual)),2),
                  round(max(abs(residual)),2),'control RMS',round(np.sqrt(np.mean(errors**2)),2))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--native',default='build/native/pilot')
    review(parser.parse_args().native)
