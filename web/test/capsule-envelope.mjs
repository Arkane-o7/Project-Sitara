import {Vector3,Quaternion} from 'three'
import check from 'node:assert/strict'

const quat=([w,x,y,z])=>new Quaternion(x,y,z,w)
export function envelope({state:s,eye,optics:o},width,height){
  const local=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-Math.PI/2)
    .multiply(quat(s.site).invert()).multiply(quat(s.q))
  const centre=new Vector3(...s.com),position=new Vector3(...eye)
  const up=new Vector3(...o.upward),ahead=new Vector3(...o.forward)
  const right=ahead.clone().cross(up)
  const scale=height/(2*Math.tan(o.vertical*Math.PI/360))
  const xx=[],yy=[]
  // Outer stations of the shield, cabin and collar, in metres.
  for(const [z,r] of [[36.70,1.132],[37.009,1.75],[37.075,1.75],[38.658,1.326],[39.014,1.286],[39.315,1.165],[39.715,.90]]){
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24
      const p=new Vector3(r*Math.cos(a),r*Math.sin(a),z).sub(centre).applyQuaternion(local).sub(position)
      const d=p.dot(ahead)
      check.ok(d>(o.near??0))
      xx.push(width*(.5-o.shift[0])+scale*p.dot(right)/d)
      yy.push(height*(.5-o.shift[1])-scale*p.dot(up)/d)
    }
  }
  return [Math.min(...xx),Math.max(...xx),Math.min(...yy),Math.max(...yy)]
}
