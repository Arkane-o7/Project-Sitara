import {keyed,onAir,segment,upsert,type CameraTrack,type Lens,type Project,type CameraKey,type Cut,type curves} from './project'

type UndoFrame={
  edit:Omit<Project,'id'|'source'|'saved'|'screenClean'>
  lens:Lens; draft:boolean; preview:number|null
}
const at=<T extends {tick:number}>(keys:T[],time:number)=>keys.find(k=>k.tick===time)
export const rates=[.1,.25,.5,1,2,4,10,20]
export const cameraColour=(id:number)=>['#184045','#423652','#3a3d23','#2b3a56','#543529'][(id-1)%5]

// A camera can be previewed independently before making a cut. The cut list
// alone determines the final output. History excludes the immutable recording,
// local storage identity, save generation and playback state.
export class Edit {
  lens:Lens
  draft=false
  preview:number|null=null
  private past:UndoFrame[]=[]
  private future:UndoFrame[]=[]
  private group=''
  private changed=0
  constructor(public project:Project){this.preview=project.preview??null;this.lens=keyed(this.track,this.tick)}
  get tick(){return this.project.tick}
  get track(){return this.project.cameras.find(c=>c.id===this.preview)??onAir(this.project)}
  get key(){return at(this.track.keys,this.tick)}
  get cut(){return this.project.cuts[segment(this.project.cuts,this.tick)]}
  get speed(){return this.project.speeds[segment(this.project.speeds,this.tick)]}
  get canUndo(){return this.past.length>0}
  get canRedo(){return this.future.length>0}
  private snapshot():UndoFrame{
    const {source,id,saved,screenClean,...edit}=this.project
    return structuredClone({edit,lens:this.lens,draft:this.draft,preview:this.preview})
  }
  separate(){this.group=''}
  remember(group=''){
    const now=performance.now()
    if(!group||group!==this.group||now-this.changed>550){
      this.past.push(this.snapshot())
      if(this.past.length>80)this.past.shift()
    }
    this.group=group
    this.changed=now
    this.future=[]
  }
  undo(redo=false){
    const [src,dest]=redo?[this.future,this.past]:[this.past,this.future]
    const prior=src.pop()
    if(!prior)return false
    dest.push(this.snapshot())
    delete this.project.output
    delete this.project.reel
    Object.assign(this.project,prior.edit)
    this.lens=prior.lens
    this.preview=prior.preview
    this.draft=prior.draft
    this.separate()
    return true
  }
  seek(tick:number){
    this.project.tick=tick
    this.lens=keyed(this.track,tick)
    this.draft=false
    this.separate()
  }
  watch(id:number|null,locked=false){
    if(id!==null&&!this.project.cameras.some(c=>c.id===id))throw Error('Unknown camera.')
    this.preview=!locked&&id===this.cut.camera?null:id
    this.seek(this.tick)
  }
  private allocate(name:string){
    if(this.project.cameras.length>=32)throw Error('The film already has 32 cameras.')
    const id=Math.max(...this.project.cameras.map(c=>c.id))+1
    this.remember()
    return {id,name:name||'Camera '+(id<=26?String.fromCharCode(64+id):id)}
  }
  add(lens:Lens,duplicate=false){
    const base=this.track
    const track:CameraTrack={...this.allocate(duplicate?base.name.slice(0,55)+' · Copy':''),
      pose:structuredClone(duplicate?base.pose:lens),keys:duplicate?structuredClone(base.keys):[]}
    this.project.cameras.push(track)
    this.watch(track.id)
  }
  useTrack(base:Omit<CameraTrack,'id'>){
    const track={...structuredClone(base),...this.allocate(base.name)}
    this.project.cameras.push(track)
    this.watch(track.id)
  }
  remove(){
    const id=this.track.id
    if(this.project.reel?.some(c=>c.camera===id))throw Error('Change this camera in the reel before removing it.')
    if(this.project.cuts.some(c=>c.camera===id))throw Error('Replace this camera’s cuts before removing it.')
    this.remember()
    this.project.cameras=this.project.cameras.filter(c=>c.id!==id)
    this.watch(null)
  }
  aim(lens:Lens,group=''){
    this.remember(group)
    this.lens=lens
    this.draft=!!this.track.keys.length
    if(!this.draft)this.track.pose=structuredClone(lens)
  }
  get crossesSwimmer(){
    const keys=this.track.keys
    return keys.some((k,i)=>{
      const b=keys[i+1]
      return b&&k.mount==='swimmer'&&b.mount===k.mount&&k.target===b.target&&
        k.curve!=='hold'&&k.pos[0]*b.pos[0]<0
    })
  }
  switchSide(){
    if(this.lens.mount!=='swimmer')throw Error('Choose Follow swimmer first.')
    this.remember()
    // The starting pose and first key can share the initial position.
    // Replace each vector so one action reverses each angle exactly once.
    for(const lens of [this.track.pose,...this.track.keys,this.lens]){
      if(lens.mount!=='swimmer')continue
      const [side,ahead,height]=lens.pos
      lens.pos=[-side,ahead,height]
    }
  }
  private writeKey(){
    upsert(this.track.keys,{...structuredClone(this.lens),tick:this.tick,curve:this.key?.curve??'linear'})
    this.draft=false
  }
  addKey(){this.remember();this.writeKey()}
  curve(value:keyof typeof curves){
    if(!this.key&&!this.track.keys.length)throw Error('Set a key first.')
    this.remember()
    const index=segment(this.track.keys,this.tick)
    this.track.keys[index].curve=value
    if(!this.draft)this.lens=keyed(this.track,this.tick)
  }
  dropKey(){
    if(!this.key)return
    this.remember()
    this.track.keys=this.track.keys.filter(k=>k.tick!==this.tick)
    if(!this.track.keys.length)this.track.pose=structuredClone(this.lens)
    this.seek(this.tick)
  }
  private move<T extends CameraKey|Cut>(keys:T[],key:T,destination:number){
    if(!Number.isSafeInteger(destination)||destination<0||destination>this.project.source.end)
      throw Error('Choose a tick inside this recording.')
    if(destination===key.tick)return
    if(at(keys,destination))throw Error('This tick is occupied. Choose another tick.')
    this.remember()
    keys.splice(keys.indexOf(key),1)
    upsert(keys,{...key,tick:destination})
  }
  moveKey(tick:number){
    if(!this.key)throw Error('Select a key to move it.')
    this.move(this.track.keys,this.key,tick)
    this.seek(tick)
  }
  cutHere(){
    if(this.track.id===this.cut.camera)return
    this.remember()
    if(this.draft)this.writeKey()
    upsert(this.project.cuts,{tick:this.tick,camera:this.track.id})
    this.watch(null)
  }
  moveCut(tick:number){
    if(!this.cut.tick)throw Error('The first camera starts at tick zero.')
    this.move(this.project.cuts,this.cut,tick)
    this.preview=null
    this.seek(tick)
  }
  dropCut(){
    if(!this.cut.tick)throw Error('The first camera is required.')
    this.remember()
    const tick=this.cut.tick
    this.project.cuts=this.project.cuts.filter(c=>c.tick!==tick)
    this.watch(null)
  }
  speedHere(rate:number){
    if(!rates.includes(rate))throw Error('Select an available playback speed.')
    this.remember()
    upsert(this.project.speeds,{tick:this.tick,rate})
  }
  dropSpeed(){
    this.remember()
    const {tick}=this.speed
    if(tick===0)this.project.speeds[0].rate=1
    else this.project.speeds=this.project.speeds.filter(k=>k.tick!==tick)
  }
}
