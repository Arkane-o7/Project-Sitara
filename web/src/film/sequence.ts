import {selector as $} from '../platform'
import {cameraColour,type Edit} from './edit'
import {segment,type curves} from './project'

export const input=(name:string)=>$<HTMLInputElement>('#film'+name)
export const select=(name:string)=>$<HTMLSelectElement>('#film'+name)
export const button=(name:string)=>$<HTMLButtonElement>('#film'+name)
type Actions={
  edit:()=>Edit
  change:(work:(e:Edit)=>void)=>void
  review:(id:number|null,tick?:number)=>void
  stamp:(tick:number)=>string
  newCamera:(duplicate:boolean)=>void
}

export function sequence({edit,change,review,stamp,newCamera}:Actions){
  const angle=select('Camera'),name=input('Name'),curve=select('Curve')
  const cutTime=input('CutTime'),keyTime=input('KeyTime'),speed=select('Speed')
  const audition=$('#filmPreview')
  const inspector=$('#filmInspector')
  function tab(editing:boolean){
    button('CameraTab').setAttribute('aria-pressed',String(!editing))
    button('EditTab').setAttribute('aria-pressed',String(editing))
    $('#filmEditPanel').hidden=!editing
    $('#filmCameraPanel').hidden=editing
    inspector.scrollTop=0
  }
  button('CameraTab').onclick=()=>tab(false)
  button('EditTab').onclick=()=>{review(null);tab(true)}
  button('New').onclick=()=>newCamera(false)
  button('Duplicate').onclick=()=>newCamera(true)
  button('Remove').onclick=()=>change(e=>e.remove())
  button('Cut').onclick=()=>change(e=>e.cutHere())
  button('Sequence').onclick=()=>review(null)
  button('MoveCut').onclick=()=>change(e=>e.moveCut(cutTime.valueAsNumber))
  button('DropCut').onclick=()=>change(e=>e.dropCut())
  button('MoveKey').onclick=()=>change(e=>e.moveKey(keyTime.valueAsNumber))
  button('SetSpeed').onclick=()=>change(e=>e.speedHere(Number(speed.value)))
  button('DropSpeed').onclick=()=>change(e=>e.dropSpeed())
  curve.onchange=()=>change(e=>e.curve(curve.value as keyof typeof curves))
  angle.onchange=()=>review(+angle.value)
  name.onchange=()=>change(e=>{
    const value=name.value.trim()
    if(value&&value!==e.track.name){e.remember();e.track.name=value}
    name.value=e.track.name
  })
  for(const field of [name,cutTime,keyTime])
    field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();field.blur()}}

  function row(list:HTMLElement,tick:number,text:string,colour?:string){
    const b=document.createElement('button'),mark=document.createElement('span'),caption=document.createElement('strong')
    if(colour)b.style.borderLeftColor=colour
    mark.textContent=stamp(tick)
    caption.textContent=text
    b.dataset.start=String(tick)
    b.append(mark,caption)
    b.onclick=()=>review(null,tick)
    list.append(b)
  }
  let lastCut=-1,lastSpeed=-1,lastKey=-1
  function rebuild(){
    const {project}=edit()
    angle.replaceChildren(...project.cameras.map(c=>new Option(c.name,String(c.id))))
    const cuts=$('#filmCutList'),speeds=$('#filmSpeedList')
    cuts.replaceChildren()
    speeds.replaceChildren()
    for(const c of project.cuts)row(cuts,c.tick,project.cameras.find(t=>t.id===c.camera)!.name,cameraColour(c.camera))
    for(const s of project.speeds)row(speeds,s.tick,s.rate+'×')
    $('#filmCutCount').textContent=String(project.cuts.length)+' shots'
    cutTime.max=keyTime.max=String(project.source.end)
    lastCut=lastKey=lastSpeed=-1
    update()
  }
  function current(selector:string,tick:number){
    for(const b of document.querySelectorAll<HTMLElement>(selector))
      b.setAttribute('aria-current',String(Number(b.dataset.start)===tick))
  }
  function update(){
    const e=edit(),{project,track,tick,cut}=e
    const preview=e.preview!==null
    audition.hidden=!preview
    if(preview)$('#filmAudition').textContent='Preview only'
    button('Cut').disabled=track.id===cut.camera
    angle.value=String(track.id)
    if(document.activeElement!==name)name.value=track.name
    const used=project.reel?.some(c=>c.camera===track.id)
    button('Remove').disabled=!!used||project.cuts.some(c=>c.camera===track.id)
    button('Remove').title=used?'Used by a clip in the reel':'Remove camera'
    button('Undo').disabled=!e.canUndo
    button('Redo').disabled=!e.canRedo
    $('#filmCurveRow').hidden=!track.keys.length
    if(track.keys.length)curve.value=track.keys[segment(track.keys,tick)].curve
    if(lastCut!==cut.tick){
      current('#filmCutList button',cut.tick)
      cutTime.value=String(cut.tick)
      button('MoveCut').disabled=button('DropCut').disabled=cutTime.disabled=!cut.tick
      lastCut=cut.tick
    }
    if(lastSpeed!==e.speed.tick){
      current('#filmSpeedList button',e.speed.tick)
      speed.value=String(e.speed.rate)
      button('DropSpeed').disabled=!e.speed.tick&&e.speed.rate===1
      button('DropSpeed').textContent=e.speed.tick?'Remove speed change':'Reset starting speed'
      lastSpeed=e.speed.tick
    }
    if(lastKey!==tick){
      $('#filmKeyMovement').hidden=!e.key
      keyTime.value=String(tick)
      lastKey=tick
    }
  }
  return {update,rebuild,tab}
}
