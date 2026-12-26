import * as T from 'three/webgpu'
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { type Assembly, local, partOf } from './assembly'
import { selector } from './platform'
import { Sections, visiblePick } from './section'

export const titles:Record<string,string> = {
  stack:'Whole vehicle', ES:'Crew escape', CM:'Crew module', SM:'Service module',
  CY:'Cryogenic stage',LC:'Liquid core','HS.1':'West booster','HS.2':'East booster'
}
const purpose:Record<string,string> = {
  stack:'A three-stage launcher with twin solid boosters. Select a stage to inspect its construction.',
  ES:'Pulls the crew module away during an abort. The protective shroud surrounds both modules. Its cover mechanism is illustrative.',
  CM:'Crewed reconstruction. The early 3.5 m envelope and provisional opening inform an illustrative cabin, belts and panels. The rear profile remains uncertain.',
  SM:'Supplies power and propulsion for circularisation, orbital operations and the return burn.',
  CY:'The upper stage places the orbital module on its initial ellipse. The two domed volumes illustrate propellant storage.',
  LC:'Two liquid engines sustain the climb after the solid boosters fall away.',
  'HS.1':'One of two solid boosters that lift the stack. The hollow grain is an illustrative section.',
  'HS.2':'The second solid booster. It remains a separate body after release.'
}
const offsets:Record<string,[number,number,number]> = {
  'HS.1':[-9,0,0],'HS.2':[9,0,0],LC:[0,0,0],CY:[0,0,6],SM:[0,0,12],CM:[0,0,17],ES:[0,0,26]
}
const range=(name:string)=>selector<HTMLInputElement>(name)

export class Inspector {
  group=new T.Group()
  bearing=range('#bearing')
  elevation=range('#elevation')
  single=range('#one')
  layer=selector<HTMLSelectElement>('#layer')
  plane=new T.Plane()
  selected='stack'
  spread=0
  side=1
  view=selector<HTMLSelectElement>('#view')
  amount=range('#amount')
  axis=selector<HTMLSelectElement>('#axis')
  chooser=selector('#parts')
  mat=new Map<T.Mesh,T.Material>()
  glass=new Map<T.Material,T.Material>()
  constructor(public model:Assembly, public camera:T.PerspectiveCamera, public orbit:OrbitControls,
    public sources:Record<string,{url:string,title:string}>,public sections:Sections) {
    this.group.add(model.ship,model.pad)
    model.ship.traverse(obj=>{
      if(!(obj instanceof T.Mesh)) return
      const mat=obj.material as T.Material
      this.mat.set(obj,mat)
      if(!this.glass.has(mat)){
        const ghost=mat.clone()
        ghost.transparent=true
        ghost.depthWrite=false
        ghost.opacity=.125
        this.glass.set(mat,ghost)
      }
    })
    for(const [id,label] of Object.entries(titles)){
      const btn=document.createElement('button')
      btn.dataset.part=id
      btn.innerHTML='<small>'+(id==='stack'?'ALL':id)+'</small>'+label
      btn.onclick=()=>this.select(id)
      this.chooser.append(btn)
    }
    this.view.onchange=()=>this.configure()
    this.axis.onchange=()=>this.configure()
    this.bearing.oninput=this.elevation.oninput=()=>this.configure(false)
    this.single.onchange=()=>this.apply()
    this.layer.onchange=()=>this.readout()
    this.amount.oninput=()=>{
      const previous=-this.plane.constant
      this.apply()
      if(this.view.value==='exploded')this.frame()
      if(this.view.value==='section' && this.axis.value==='y'){
        const delta=-this.plane.constant-previous
        this.orbit.target.addScaledVector(this.plane.normal,delta)
        this.camera.position.addScaledVector(this.plane.normal,delta)
        this.orbit.update()
      }
    }
    selector('#flip').onclick=()=>{this.side*=-1;this.apply();this.frame()}
    this.reset()
  }
  select(id:string){
    if(!titles[id])return
    this.selected=id
    if(id==='stack' && this.view.value==='isolation')this.view.value='exterior'
    if((id==='CM'||id==='SM') && ['pad','exterior'].includes(this.view.value))this.view.value='isolation'
    this.configure()
  }
  normal(){
    const n=new T.Vector3()
    if(this.axis.value==='custom'){
      const a=T.MathUtils.degToRad(this.bearing.valueAsNumber),b=T.MathUtils.degToRad(this.elevation.valueAsNumber)
      n.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b))
    }else n[this.axis.value as 'x'|'y'|'z']=1
    return n
  }
  configure(aim=true){
    const mode=this.view.value
    const cut=mode==='section'
    if(mode==='isolation' && this.selected==='stack') this.selected='CY'
    selector('#sweep').hidden=!cut && mode!=='exploded'
    selector('#cut-tools').hidden=!cut
    selector('#tilt').hidden=!cut || this.axis.value!=='custom'
    selector('#focus-only').hidden=!cut || this.selected==='stack'
    selector('#bearing-value').textContent=this.bearing.value+'°'
    selector('#elevation-value').textContent=this.elevation.value+'°'
    const a=this.amount
    a.step='.01'
    if(cut){
      const n=this.normal()
      const span=Math.abs(n.x)*6+Math.abs(n.z)*2.5+.2
      a.min=String(Math.floor(100*(Math.min(0,n.y*53)-span))/100)
      a.max=String(Math.ceil(100*(Math.max(0,n.y*53)+span))/100)
      a.value=String(this.center().dot(n))
    } else if(mode==='exploded'){
      a.min='0'; a.max='1';a.value='.76'
    }
    for(const b of this.chooser.querySelectorAll('button'))
      b.setAttribute('aria-pressed',String(b.dataset.part===this.selected))
    const info=this.model.parts.get(this.selected)
    selector('#cut-readout').hidden=!cut||!info
    if(cut && info && this.layer.dataset.selection!==this.selected) {
      this.layer.replaceChildren(...info.layers.filter(x=>x!=='paint').map(x=>new Option(x,x)))
      this.layer.dataset.selection=this.selected
      if(info.layers.includes('shell'))this.layer.value='shell'
    }
    const refs=info?.provenance ?? ['G01','G04','G05']
    const refHtml=refs.map(id=>'<a target="_blank" rel="noopener" href="'+this.sources[id].url+'" title="'+
      this.sources[id].title+'">'+id+'</a>').join(' &nbsp; ')
    selector('#note').innerHTML='<h2>'+(info?.label ?? 'Human-rated LVM3')+'</h2><p>'+purpose[this.selected]+
      '</p><p>G1-based rehearsal. Paint, internal layouts and fittings are estimates.</p>'+refHtml
    this.apply()
    if(aim)this.frame()
  }
  center(){
    const info=this.model.parts.get(this.selected)
    return info?local(info.bounds_enu[0]).lerp(local(info.bounds_enu[1]),.5):new T.Vector3(0,26.5,0)
  }
  readout(){
    const area=this.sections.stats.areas[this.selected+'/'+this.layer.value]??0
    selector('#cut-area').textContent=area>0?(area<.01?(area*1e4).toFixed(2)+' cm²':area.toFixed(4)+' m²')+' · model cut':'No intersection'
  }
  apply(){
    const mode=this.view.value
    const val=this.amount.valueAsNumber
    this.spread=mode==='exploded'? val:0
    this.model.pad.visible=mode==='pad'
    const cut=mode==='section'
    if(cut)this.plane.set(this.normal().multiplyScalar(this.side),-this.side*val)
    selector('#sweep-label').textContent=cut?'Cut  '+val.toFixed(2)+' m':'Spacing  '+Math.round(100*this.spread)+'%'
    for(const obj of this.model.ship.children) {
      const id=obj.userData.part
      const info=this.model.parts.get(id)!
      const isolate=mode==='isolation'||(cut&&this.single.checked&&this.selected!=='stack')
      obj.visible=!isolate||id===this.selected
      obj.position.copy(local(info.pivot_enu)).addScaledVector(local(offsets[id]),this.spread)
    }
    if(cut){
      this.sections.cut(this.plane.normal,-this.plane.constant)
      this.readout()
    }
    else this.sections.clear()
    for(const [obj,mat] of this.mat){
      const inner=['grain','tank','feed','motor','engine','shield'].includes(partOf(obj,'surface'))
      obj.material=mode==='xray'&&!inner?this.glass.get(mat)!:mat
    }
  }
  frame(){
    const obj=this.model.parts.get(this.selected)
    const focus=this.center()
    if(obj) focus.addScaledVector(local(offsets[obj.id]),this.spread)
    else focus.y+=13*this.spread
    let height=obj?Math.max(obj.bounds_enu[1][2]-obj.bounds_enu[0][2],5.2):53+26*this.spread
    let width=obj?5:14+18*this.spread
    if(this.view.value==='section'&&this.axis.value==='y'){
      focus.y=this.amount.valueAsNumber
      const b=obj?.bounds_enu
      width=b?Math.max(b[1][0]-b[0][0],b[1][1]-b[0][1])*1.16:13
      height=b?width:5
    }
    const mobile=innerWidth<=700
    const d=.5*Math.max(height/(mobile?.51:.82),width/(this.camera.aspect*(mobile?.82:.48))) /
      Math.tan(this.camera.fov*Math.PI/360)
    const aim=this.view.value==='pad'?new T.Vector3(-.235,-.17,1):new T.Vector3(.15,.06,1)
    if(this.view.value==='section'){
      aim.copy(this.plane.normal).add(new T.Vector3(0,.025,.012))
    }
    this.orbit.target.copy(focus)
    this.camera.position.copy(focus).addScaledVector(aim.normalize(),d)
    this.orbit.update()
  }
  reset(){
    this.view.value='pad'
    this.selected='stack'
    this.axis.value='z'
    this.single.checked=false
    this.side=1
    this.configure()
  }
  pick(ndc:T.Vector2) {
    const ray=new T.Raycaster()
    ray.setFromCamera(ndc,this.camera)
    const hit=visiblePick(this.model.ship,ray)
    if(hit) this.select(partOf(hit.object))
  }
}
