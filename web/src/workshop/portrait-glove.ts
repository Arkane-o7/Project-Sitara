import * as T from 'three/webgpu'
import type {V3} from '../pilot'
import {batch} from './parts'

const grey=0x9ea7aa,cloth=0xfffefa,binding=0xcfd2cf,pad=0x777f82

// A sealed gauntlet with a palm yoke, opposed thumb and curved fingers.
// Dimensions are an illustration. The wrist turns as one piece inside the cuff.
// The separate gameplay suit retains its existing tool grip and contact point.
export function portraitGlove(elbow:T.Group,side:number,low:boolean,fabric:T.Material,rubber:T.Material){
  const wrist=new T.Group()
  wrist.name=side<0?'Port glove':'Starboard glove'
  wrist.position.set(0,-.273,0)
  elbow.add(wrist)
  const b=batch(wrist,low)
  const n=low?10:18
  const oval=(m:T.Material,tint:number,p:V3,d:V3,q?:T.Quaternion)=>{
    const g=new T.SphereGeometry(1,n,n/2).scale(...d)
    b.put(g,m,tint,p,q)
  }
  // The buttoned gauntlet tapers to the band over the metacarpals.
  b.tube(fabric,binding,[0,.002,0],[0,-.042,0],.071,.056,n)
  oval(fabric,cloth,[0,-.069,0],[.047,.065,.068])
  oval(rubber,grey,[-side*.018,-.074,0],[.035,.057,.061])
  oval(fabric,binding,[-side*.014,-.072,-.042],[.043,.038,.037])
  b.wire(fabric,binding,[[0,-.02,-.064],[side*.049,-.024,-.041],[side*.062,-.024,0],
    [side*.049,-.024,.041],[0,-.02,.064]],.005)
  for(let i=0;i<5;i++){
    const y=-.062-.009*i
    b.wire(rubber,i===0?binding:pad,[[-side*.03,y-.014,-.052],[-side*.05,y-.005,-.024],
      [-side*.052,y,0],[-side*.047,y+.005,.027],[-side*.026,y+.011,.05]],.0031)
  }
  const lengths=[.086,.096,.087,.067]
  function digit(points:V3[],r:number){
    const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
    b.put(new T.TubeGeometry(path,low?8:15,r,n,false),fabric,cloth,[0,0,0])
    const start=path.getPointAt(0),end=path.getPointAt(1)
    oval(fabric,cloth,start.toArray(),[r,r,r])
    for(const f of [.33,.57,.72]){
      b.tube(rubber,f===.72?pad:grey,path.getPointAt(f-.03).toArray(),path.getPointAt(f+.03).toArray(),r*1.09,r*1.09,n)
    }
    b.tube(rubber,grey,path.getPointAt(.74).toArray(),end.toArray(),r*1.055,r,n)
    oval(rubber,grey,end.toArray(),[r,r,r])
    const seam=points.map(([x,y,z]):V3=>[x+side*r*.85,y,z+.003])
    b.wire(fabric,binding,seam,.0024)
  }
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.032
    const len=lengths[i],y=-.103+(i===3?.013:0)
    digit([[0,y,z],[0,y-len*.37,z*1.12],[-side*.007,y-len*.68,z*1.21],
      [-side*(.021+i*.003),y-len*.96,z*1.27]],i===3?.015:.0165)
  }
  digit([[-side*.018,-.056,-.044],[-side*.044,-.066,-.066],
    [-side*.058,-.088,-.084],[-side*.067,-.112,-.087]],.022)
  b.build()
  return (angle:number)=>{
    wrist.rotation.set(.075*Math.sin(angle),side*angle,.056*side,'YXZ')
  }
}
