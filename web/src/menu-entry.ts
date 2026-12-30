import {decodeKey} from './keyboard'
import {selector as $,options} from './platform'
import {menuCard} from './title-menu'

// Cancellable exclusively while waiting for resources. Once the first
// command has been issued, the existing flight transition owns the clock.
export function menuEntry(){
  const home=$('#home')
  const loading=$('#loading')
  const cancel=$<HTMLButtonElement>('#cancelStart')
  const status=$('#loadingMessage')
  function wait(abort:()=>void){
    const source=document.activeElement
    home.inert=true
    loading.hidden=cancel.hidden=false
    cancel.focus({preventScroll:true})
    const key=(e:KeyboardEvent)=>{
      e.stopImmediatePropagation()
      if(e.key==='Escape'){
        e.preventDefault()
        abort()
      }else if(e.key==='Tab'){
        e.preventDefault()
        cancel.focus({preventScroll:true})
      }
    }
    window.addEventListener('keydown',key,true)
    cancel.onclick=abort
    return (restore=false)=>{
      window.removeEventListener('keydown',key,true)
      cancel.onclick=null
      cancel.hidden=true
      home.inert=false
      if(restore){
        loading.hidden=true
        if(source instanceof HTMLElement&&source.isConnected)source.focus({preventScroll:true})
      }
    }
  }
  async function scenery(enter:Promise<void>,progress:()=>{done:number,total:number}){
    const bar=$<HTMLProgressElement>('#siteProgress')
    const measure=()=>{
      const {done,total}=progress()
      if(bar.max===total&&bar.value===done)return
      bar.max=total
      bar.value=done
      bar.setAttribute('aria-valuetext',done+' of '+total+' flight resources ready')
    }
    measure()
    bar.hidden=false
    const timer=window.setInterval(measure,160)
    let stop!:()=>void
    const back=new Promise<false>(resolve=>{stop=()=>resolve(false)})
    const done=wait(stop)
    let entered=false
    try{
      entered=await Promise.race([enter.then(()=>true),back])
      return entered
    }finally{
      window.clearInterval(timer)
      bar.hidden=true
      done(!entered)
    }
  }
  function failure(name:string,error:unknown,canReturn=false){
    console.warn('Cannot open '+name,error)
    const panel=document.createElement('dialog')
    panel.id='startProblem'
    panel.setAttribute('aria-labelledby','startError')
    panel.innerHTML=`<h2 id="startError"></h2>
      <p>Check your connection and reload to try again. Saved flights are unchanged.</p>
      <div><button type="button">Reload</button><a>Build a rocket</a></div>`
    panel.querySelector('h2')!.textContent='Couldn’t open '+name
    panel.querySelector('button')!.onclick=()=>location.reload()
    panel.querySelector('a')!.href=$<HTMLAnchorElement>('#hangarOpen').href
    if(canReturn){
      const back=document.createElement('button')
      back.textContent='Back to menu'
      back.onclick=()=>panel.close()
      panel.querySelector('div')!.append(back)
    }else{
      panel.oncancel=e=>e.preventDefault()
      home.hidden=true
    }
    panel.onkeydown=e=>e.stopPropagation()
    panel.onclose=()=>panel.remove()
    loading.hidden=true
    document.body.append(panel)
    panel.showModal()
  }
  function browse(paint:(age:number)=>void,moving:()=>boolean,motion:(value:boolean)=>void,guide:(on:boolean)=>void){
    const manual=options.has('manual')
    let previous=performance.now(),age=0,request=0,last=0,w=0,h=0
    let restore:ReturnType<typeof wait>|undefined
    let pending:HTMLButtonElement|undefined
    function draw(now:number){
      if(!document.hidden){
        const live=!manual&&moving()
        if(live)age+=Math.max(0,Math.min(.1,(now-previous)/1000))
        if(live||last!==menuCard||w!==innerWidth||h!==innerHeight){
          last=menuCard
          w=innerWidth
          h=innerHeight
          paint(age)
        }
      }
      previous=now
      request=requestAnimationFrame(draw)
    }
    function choose(item:HTMLButtonElement){
      if(pending||item.disabled)return
      pending=item
      guide(item.id==='fly'||item.id==='firstFlight')
      status.textContent='Loading the flight simulator…'
      restore=wait(()=>{
        pending=undefined
        guide(false)
        restore?.(true)
        restore=undefined
      })
    }
    const click=(e:MouseEvent)=>{
      const el=(e.target as HTMLElement).closest('button')
      if(!el||el.id==='nextCard'||el.id==='homeTools')return
      if(el.id==='motion'){motion(!moving());return}
      choose(el)
    }
    const hotkeys:Record<string,string>={f:'fly',a:'prepareLaunch',p:'chooseStart',j:'checkpoints',c:'careerOpen',enter:'begin'}
    const key=(e:KeyboardEvent)=>{
      if(e.defaultPrevented||e.repeat||pending||e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)return
      const k=decodeKey(e)
      if(!k)return
      if(k===' '){e.preventDefault();motion(!moving());return}
      if(hotkeys[k]){e.preventDefault();choose($<HTMLButtonElement>('#'+hotkeys[k]))}
    }
    home.addEventListener('click',click)
    window.addEventListener('keydown',key)
    home.hidden=false
    loading.hidden=true
    draw(previous)
    return ()=>{
      cancelAnimationFrame(request)
      home.removeEventListener('click',click)
      window.removeEventListener('keydown',key)
      restore?.()
      guide(false)
      return {age,pending:document.hidden?undefined:pending}
    }
  }
  return {browse,scenery,failure}
}
