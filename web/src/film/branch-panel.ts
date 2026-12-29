import {selector as $} from '../platform'
import type {Edit} from './edit'
import type {Replay,Take} from './replay'
import {library,tickHz} from './project'
import {button,input} from './sequence'
import {baseline,chaseAfter,nextBranch,variantPoint,type Decision} from './variant'

export function variants(options:{
  edit:()=>Edit; current:()=>Replay; saved:()=>boolean; open:(t:Take)=>Promise<void>
  stamp:(t:number)=>string; report:(reason:unknown)=>void
}){
  const panel=$<HTMLDialogElement>('#filmVariantPanel')
  const scenes=$<HTMLDialogElement>('#filmScenePanel')
  const nominal=button('VariantNominal'),short=button('VariantShort')
  const escape=button('VariantEscape'),hold=button('VariantHold')
  const parent=button('VariantParent')
  const burn=input('BurnEnd'),delay=input('HoldTime')
  const error=$('#filmVariantError')
  const {stamp,open}=options
  button('VariantClose').onclick=()=>panel.close()
  button('Variants').onclick=()=>{
    const edit=options.edit(),p=edit.project
    const {launch,escape:point,canBurn,canEscape,canHold}=variantPoint(p,options.current().events)
    scenes.close()
    error.textContent=''
    const info=$('#filmVariantInfo')
    info.textContent='Branch '+p.source.branch+' · '+p.name+' · '+stamp(p.tick)
    const chase=chaseAfter(edit.draft?baseline(edit,false,[]).base:p,launch)
    $('#filmContinue').hidden=chase===undefined
    input('Follow').checked=chase!==undefined
    if(chase!==undefined)$('#filmFollowAt').textContent='Cut from the ground to a chase camera at '+stamp(chase)+' on ascent'
    const source=p.origin
    let films
    try{films=library().projects}catch(e){options.report(e);return}
    const prior=source&&films.find(f=>f.id===source.id&&f.source.branch===source.branch&&
      f.source.run===p.source.run&&f.source.model===p.source.model)
    parent.hidden=!prior
    parent.onclick=()=>{if(prior){panel.close();void open({project:prior})}}
    if(source)info.textContent+=' · From branch '+source.branch+' at tick '+source.tick
    const lower=launch===undefined?310:Math.max(310,Math.floor((p.tick-launch)/tickHz)+1)
    burn.min=String(lower)
    burn.value=String(Math.min(800,Math.max(lower,550)))
    burn.disabled=short.disabled=nominal.disabled=!canBurn
    delay.disabled=hold.disabled=!canHold
    escape.disabled=!canEscape
    $('#filmBurnNote').textContent=canBurn?
      'From this frame. Follow the full upper-stage burn or stop it at T+'+lower+' to T+800 s. A short burn can miss orbit.':
      'Choose ignition or an ascent frame before T+800 s and before a cutoff command.'
    $('#filmPadNote').textContent=canEscape?
      'Return to umbilical clearance at '+stamp(point!)+'. Follow the escape tower. '+(canHold?
        'A 1–120 s delay shifts later cuts and keys.':'Open the parent to change the existing hold.'):
      'Open a launch recording with a complete countdown to try these decisions.'
    function decide(d:Decision){
      try{
        const films=library().projects
        const frozen=baseline(edit,options.saved(),films)
        const branch=nextBranch(p,films)
        panel.close()
        void open({fork:{...frozen,branch,decision:d,chase:input('Follow').checked?chase:undefined}})
      }catch(e){error.textContent=e instanceof Error?e.message:'Cannot read the saved films.'}
    }
    nominal.onclick=()=>decide({kind:'nominal',tick:p.tick})
    short.onclick=()=>{
      if(!burn.reportValidity())return
      decide({kind:'short',tick:p.tick,seconds:burn.valueAsNumber})
    }
    escape.onclick=()=>decide({kind:'escape',tick:point!})
    hold.onclick=()=>{
      if(!delay.reportValidity())return
      decide({kind:'hold',tick:point!,seconds:delay.valueAsNumber})
    }
    panel.showModal()
    panel.scrollTop=0
  }
}
