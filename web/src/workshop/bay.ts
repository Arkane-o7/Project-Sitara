import './bay.css'
import {assemblyDesk,matching,previewArt,showSummary} from './assembly-desk'
import {action,button,tag,tell,pressed,text,select,input,panel,$} from './elements'
import {manifest,icon,families,fittedMass,type Item,type Family} from './shelf'
import {blank,draft,designFor,check,height,modular,safeDraft,verifyCatalogue,interfaceAt,bore,
  type Catalogue,type Draft} from './airframe'
import {starter,valid as validShip,type Design} from './vehicle'
import type {editor} from './editor'
import type {Archive} from './programme'
import type {Scene} from './scene'
import {hardwareId,plan,remove,removeIssue,slot,type Fit,type Pickup} from './placement'
import {grab} from './grab'

type Build=ReturnType<typeof editor>
const storage='sitara.parts.1'

export function bayEditor(archive:Archive,quick:Build,c:Catalogue,view:Scene,redraw:()=>void,
    feedback:(event:'fit'|'release')=>void){
  const root=$('#bay'),work=$('#editor'),tray=$('#trayItems'),tree=$('#treeItems'),tuning=$('#tuning')
  verifyCatalogue(c)
  const entries=manifest(c)
  const current=()=>!root.hidden&&!work.hidden
  const menu=select('bayGoal')
  menu.innerHTML=select('goal').innerHTML
  const search=input('partSearch')
  let d=draft(quick.design()),chosen='engine-0',category:Family='tank'
  let history:Draft[]=[],future:Draft[]=[]
  let pending=false,valid=false,revision=0,boot=true,haveDraft=false
  let quickShip=modular(quick.design())?starter():structuredClone(quick.design())
  const tabs=new Map<Family,HTMLButtonElement>()
  let diameter=0
  const filters=new Map<number,HTMLButtonElement>()
  const get=(type:Family,id:number)=>entries.find(t=>t.type===type&&t.id===id)!
  const picking=()=>Math.min(slot(chosen).index,d.stages.length-1)
  function commitDraft(){
    if(!haveDraft)return
    try{localStorage.setItem(storage,JSON.stringify({d,quick:quickShip,active:!root.hidden}))}
    catch{tell('Storage unavailable. Keep this tab open to retain the draft.')}
  }
  function moveTo(side:'tray'|'tree'){
    root.dataset.side=side
    pressed(button('showParts'),side==='tray')
    pressed(button('showStack'),side==='tree')
  }
  button('showParts').onclick=()=>moveTo('tray')
  button('showStack').onclick=()=>moveTo('tree')
  function setBay(active:boolean){
    drag.finish()
    if(active)haveDraft=true
    button('restoreBay').hidden=!haveDraft
    root.hidden=!active
    work.classList.toggle('assembling',active)
    work.classList.remove('editing')
    if(active){
      moveTo('tray')
      text('location','Assembly')
    }else text('location','Hangar')
  }
  function guidance(){
    const t=d.stages[picking()]
    return d.payload<0?'Begin with a payload':!t.tanks.length?'Add a tank to stage '+(picking()+1):
      !t.motor?'Fit an engine below the tank':category==='joint'?'A separator starts a new stage below':
      category==='booster'?'Solid motors attach in mirrored pairs':
      category==='fin'?'Fins attach around the selected engine':
      'Drag a part onto the rocket or click to fit'
  }
  function writeCaption(){
    const h=height(d,c)
    text('heightMark',h?h.toFixed(2)+' m':'')
    $('#bayEmpty').hidden=!!h||!!d.boosters
    root.classList.toggle('emptyDraft',!h&&!d.boosters)
    text('bayHint',guidance())
    button('bayUndo').disabled=!history.length
    button('bayRedo').disabled=!future.length
    button('baySave').disabled=!valid||pending
    const count=d.stages.reduce((n,t,i)=>n+t.tanks.length+(t.motor?t.engines:0)+(t.joint?1:0)+t.fins+Number(!!interfaceAt(d,i,c).transition),
      d.boosters+(d.payload<0?0:1))
    text('partCount',count+(count===1?' PART':' PARTS'))
  }
  function hint(message:string){
    if(!message)return
    text('status',message)
    $('#status').classList.add('warn')
  }
  function frame(){
    if(!current()||drag.inspect())return
    const band=$('#selectionBand')
    const rect=$('#bayViewport').getBoundingClientRect()
    const zone=view.partZone().find(p=>p.id===chosen)
    band.hidden=!zone
    if(zone){
      const mid=zone.mid.x-rect.x
      const width=Math.max(18,2*Math.abs(zone.edge.x-zone.mid.x)+13)
      const h=Math.max(9,Math.abs(zone.top.y-zone.base.y)+3)
      Object.assign(band.style,{width:width+'px',height:h+'px',left:(mid-width/2)+'px',top:(zone.mid.y-rect.y-h/2)+'px'})
    }
  }
  async function refresh(focus?:string){
    const request=++revision
    pending=true
    valid=false
    input('craftName').value=d.name
    menu.value=String(archive.data.goal)
    const reason=check(d,c)
    writeCaption()
    renderTray()
    renderTree()
    if(focus)document.getElementById(focus)?.focus({preventScroll:true})
    if(reason){
      quick.invalidate()
      for(const id of ['mass','ratio','budget'])text(id,'—')
      hint(reason)
      view.rebuild(quick.design(),quick.current(),d)
      redraw()
    }else{
      await quick.custom(designFor(d,c))
      if(request!==revision)return
      valid=true
    }
    pending=false
    writeCaption()
    commitDraft()
    frame()
  }
  function change(fn:()=>void,focus?:string,sound?:'fit'|'release'){
    const previous=structuredClone(d)
    fn()
    if(!safeDraft(d)){
      d=previous
      tell('That connection is not supported.')
      return
    }
    history.push(previous)
    if(sound)feedback(sound)
    if(history.length>100)history.shift()
    future=[]
    void refresh(focus)
  }
  function travel(redo:boolean){
    const from=redo?future:history,to=redo?history:future
    const previous=from.pop()
    if(!previous)return
    to.push(d)
    d=previous
    chosen=d.stages[0].motor?'engine-0':d.stages[0].tanks.length?'tank-0-0':'payload'
    category=d.payload<0?'payload':!d.stages[0].tanks.length?'tank':!d.stages[0].motor?'engine':category
    void refresh(redo?'bayRedo':'bayUndo')
  }
  function pick(key:string,show=true){
    if(!key)return
    chosen=key
    category=key.startsWith('mount-')?'tank':slot(key).kind
    search.value=''
    if(show)moveTo('tree')
    renderTray()
    renderTree()
    writeCaption()
    frame()
    document.getElementById('unit-'+key)?.scrollIntoView({block:'nearest'})
  }
  function install(fit:Fit){
    if(JSON.stringify(d)===JSON.stringify(fit.next)){
      pick(fit.key,false)
      return
    }
    change(()=>{
      d=fit.next
      chosen=fit.key
      category=fit.tab
      tray.scrollTop=0
      search.value=''
    },undefined,'fit')
    const type=slot(chosen).kind
    if(type==='engine'||type==='fin'||type==='booster'||fit.stage!==undefined)moveTo('tree')
    document.getElementById('unit-'+chosen)?.scrollIntoView({block:'nearest'})
  }
  function add(item:Item,copy=false){
    const fit=plan(d,{item,source:copy?chosen:undefined,copy},{key:chosen,above:false},c)
    if('error' in fit){tell(fit.error);return}
    install(fit)
  }
  function discard(key=chosen,stage?:number){
    const {kind,index}=slot(key)
    const issue=stage===undefined?removeIssue(d,key):''
    if(issue){tell(issue);return}
    if(stage!==undefined&&d.stages.length===1)return
    change(()=>{
      if(stage===undefined)remove(d,key)
      else{
        d.stages.splice(stage,1)
        d.stages.at(-1)!.joint=0
      }
      chosen='mount-'+Math.min(index,d.stages.length-1)
      category=stage===undefined?kind:'tank'
    },undefined,'release')
    moveTo('tray')
  }
  function heldItem(key:string):Pickup|undefined{
    const {kind,index}=slot(key)
    if(key.startsWith('mount-')){
      const s=d.stages[index]
      const part=s.motor?get('engine',s.motor):s.tanks[0]?get('tank',s.tanks[0].id):
        s.joint?get('joint',s.joint):s.fins?get('fin',s.fins):undefined
      if(part)return {item:part,source:key,stage:index}
      return
    }
    const item=get(kind,hardwareId(d,key))
    if(item)return {item,source:key}
  }
  const drag=grab({active:()=>current()&&!pending,view,c,draft:()=>d,current:quick.current,
    from:heldItem,pick,apply:install,discard,redraw})
  function selectFamily(type:Family){
    category=type
    search.value=''
    renderTray()
    moveTo('tray')
    tray.scrollTop=0
    writeCaption()
  }
  for(const kind of Object.keys(families) as Family[]){
    const b=action(families[kind],()=>selectFamily(kind))
    b.id='category-'+kind
    tabs.set(kind,b)
    $('#categories').append(b)
  }
  for(const n of [0,1.2,2.4,4,5.4]){
    const b=action(n?String(n):'All',()=>{
      diameter=n
      search.value=''
      renderTray()
      tray.scrollTop=0
    })
    b.id='size-'+Math.round(n*10)
    b.title=n?n+' metre hardware and shared fittings':'All diameters'
    b.setAttribute('aria-label',b.title)
    filters.set(n,b)
    $('#baySizes').append(b)
  }
  const desktop=assemblyDesk()
  desktop.addEventListener('change',()=>{if(current()){renderTray();renderTree();writeCaption()}})
  const tile=(item:Item)=>{
    const el=icon(item.type,item.id)
    previewArt(el,item,entries.findIndex(t=>t.type===item.type&&t.id===item.id))
    return el
  }
  function renderTray(){
    for(const [n,b] of filters)pressed(b,n===diameter)
    const query=search.value.trim().toLowerCase()
    for(const [id,b] of tabs)pressed(b,!query&&id===category)
    const index=picking()
    const stage=bore(d.stages[index],c)
    const mating=chosen.startsWith('joint-')?bore(d.stages[index+1],c):stage
    const parts=entries.map(item=>{
      if(item.type!=='fin'&&item.type!=='joint')return item
      const fit=item.type==='joint'?mating:stage
      const label=fit?fittedMass(c,item,fit)+' at '+fit+' m':'Auto size'
      return {...item,meta:label+' · '+item.meta}
    }).filter(item=>!diameter||!item.diameter||diameter===item.diameter).filter(item=>query?(item.name+' '+item.meta+' '+families[item.type]).toLowerCase().includes(query):item.type===category)
    const before=tray.scrollTop
    tray.replaceChildren()
    const fits=(item:Item)=>matching(item,d.stages[index],c)
    const info=(item:Item)=>{
      if(desktop.matches)showSummary(item,fits(item))
      else text('partSummary',item.info)
    }
    if(desktop.matches&&!query)parts.sort((a,b)=>Number(fits(b)==='Fits this stage')-Number(fits(a)==='Fits this stage'))
    for(const item of parts){
      const key='kit-'+item.type+'-'+item.id
      const b=action('',()=>add(item),'kitPart')
      b.id=key
      const verdict=fits(item)
      b.title=[item.name,item.meta,verdict,item.info].filter(Boolean).join(' · ')
      b.setAttribute('aria-label',[item.name,item.meta,verdict].filter(Boolean).join(', '))
      if(verdict)b.dataset.fit=verdict==='Fits this stage'?'match':'mismatch'
      drag.attach(b,()=>({item}))
      b.onfocus=b.onpointerenter=()=>info(item)
      const desc=tag('span')
      desc.append(tag('strong',item.name),tag('small',item.meta))
      const plus=tag('span','+','fitMark')
      plus.setAttribute('aria-hidden','true')
      b.append(tile(item),desc,plus)
      tray.append(b)
    }
    if(!parts.length)tray.append(tag('p',diameter?'No match at this size. Try All.':'No matching parts. Try a name or fuel type.'))
    if(parts[0])info(parts[0])
    else showSummary()
    tray.scrollTop=before
  }
  search.oninput=renderTray
  function renderTree(){
    const scroll=tree.scrollTop
    tree.replaceChildren()
    function unit(id:string,item:Item,extra=''){
      const b=action('',()=>pick(id),'bayUnit')
      b.id='unit-'+id
      b.dataset.slot=id
      b.append(tile(item),tag('span',item.name),tag('small',extra))
      pressed(b,chosen===id)
      drag.attach(b,()=>heldItem(id))
      b.title=item.name+' · Drag to move · Alt to copy · Shift to move a stage'
      tree.append(b)
    }
    function gap(key:string,type:Family,title:string){
      const b=action('＋ '+title,()=>{chosen=key;selectFamily(type);renderTree();frame()},'emptySlot')
      b.id='unit-'+key
      b.dataset.slot=key
      tree.append(b)
    }
    if(d.payload!==-1)unit('payload',get('payload',d.payload))
    else gap('payload','payload','Choose a payload')
    for(let i=d.stages.length-1;i>=0;i--){
      const t=d.stages[i]
      const key='mount-'+i
      const group=action('Stage '+(i+1),()=>{chosen=key;renderTray();renderTree();writeCaption();frame()},'bayStage')
      group.id='unit-'+key
      group.dataset.slot=key
      group.title='Drag to move this stage · Alt to copy'
      drag.attach(group,()=>heldItem(key))
      group.append(tag('small',i===0?'Liftoff':'After stage '+i))
      pressed(group,picking()===i)
      tree.append(group)
      const adapter=interfaceAt(d,i,c)
      if(t.joint){
        const ring=get('joint',t.joint)
        unit('joint-'+i,ring,bore(d.stages[i+1],c)?fittedMass(c,ring,adapter.top):'Auto')
      }
      if(adapter.transition)tree.append(tag('div',adapter.diameter+' → '+adapter.top+' m adapter','boreChange'))
      for(let k=t.tanks.length-1;k>=0;k--)unit('tank-'+i+'-'+k,get('tank',t.tanks[k].id),t.tanks[k].fill+'%')
      if(!t.tanks.length)gap('tank-'+i+'-0','tank','Fit a tank')
      if(t.motor)unit('engine-'+i,get('engine',t.motor),'×'+t.engines)
      else gap('engine-'+i,'engine','Fit an engine')
      if(t.fins){
        const fins=get('fin',t.fins)
        unit('fin-'+i,fins,bore(t,c)?fittedMass(c,fins,adapter.diameter):'Auto')
      }
      if(i===0&&d.strap)unit('booster',get('booster',d.strap),'×'+d.boosters)
    }
    tree.scrollTop=scroll
    properties()
  }
  function properties(){
    tuning.replaceChildren()
    const {kind,index,cell}=slot(chosen)
    const row=d.stages[index]
    if(!row)return
    const id=hardwareId(d,chosen)
    const item=get(kind,id)
    const head=tag('div','','bayHeading')
    head.append(tag('strong',item?.name??('Stage '+(index+1))))
    if(item){
      const focus=action('Focus',()=>{view.isolate(chosen);redraw()})
      focus.id='bayFocus'
      focus.title='Centre this part · F'
      focus.setAttribute('aria-keyshortcuts','F')
      head.append(focus)
      const remove=action('Remove',()=>discard(),'detach')
      remove.id='bayRemove'
      const issue=removeIssue(d,chosen)
      if(issue){remove.disabled=true;remove.title=issue}
      head.append(remove)
    }
    tuning.append(head)
    function rowOf(title:string,values:number[],value:number,apply:(n:number)=>void){
      const rail=tag('div','','clusterChoice')
      rail.append(tag('span',title))
      for(const n of values){
        const key='cluster-'+kind+'-'+n
        const b=action(String(n),()=>{if(n!==value)change(()=>apply(n),key)})
        b.id=key
        pressed(b,n===value)
        rail.append(b)
      }
      tuning.append(rail)
    }
    if(item&&kind==='tank'){
      const tank=row.tanks[cell]
      const el=tag('input')
      el.id='tankLoad'
      el.type='range';el.min='0';el.max='100';el.step='1';el.value=String(tank.fill)
      const label=tag('label','Fuel load')
      label.htmlFor=el.id
      const now=tag('output',tank.fill+'%')
      label.append(now)
      el.oninput=()=>{now.textContent=el.value+'%'}
      el.onchange=()=>{if(el.valueAsNumber!==tank.fill)change(()=>{tank.fill=el.valueAsNumber},el.id)}
      tuning.append(label,el)
      const controls=tag('div','','movePart')
      const swap=(dir:number)=>change(()=>{
        const dest=cell+dir
        row.tanks.splice(dest,0,...row.tanks.splice(cell,1))
        chosen='tank-'+index+'-'+dest
      })
      const up=action('↑ Up',()=>swap(1)),down=action('↓ Down',()=>swap(-1))
      up.disabled=cell+1>=row.tanks.length
      down.disabled=!cell
      controls.append(up,down,action('Duplicate',()=>add(item,true)))
      tuning.append(controls)
    }else if(item&&kind==='engine'){
      const rate=c.engines[id-1]
      rowOf('Engines',Array.from({length:rate.limit},(_,i)=>i+1),row.engines,n=>{row.engines=n})
      tuning.append(tag('p',Math.round(rate.sea*row.engines/1000)+' kN at sea level · '+Math.round(rate.flow*row.engines)+' kg/s'))
    }else if(item&&kind==='booster'){
      rowOf('Boosters',[2,4],d.boosters,n=>{d.boosters=n})
      const timer=tag('select')
      timer.id='bayStart'
      timer.setAttribute('aria-label','Core ignition')
      const b=c.boosters[id-1]
      for(const [n,title] of [[0,'Core at launch'],[b.prompt,'Core at '+b.prompt+' s'],[b.duration,'Core at burnout'],[-1,'Pilot starts · I']] as const)
        timer.add(new Option(title,String(n),false,n===d.coreDelay))
      if(![0,b.prompt,b.duration,-1].includes(d.coreDelay))timer.add(new Option('Core at '+d.coreDelay+' s',String(d.coreDelay),false,true))
      timer.onchange=()=>change(()=>{d.coreDelay=Number(timer.value)},timer.id)
      tuning.append(timer)
    }else if(item&&kind==='fin')rowOf('Fins',[0,2,4],row.fins,n=>{row.fins=n})
    else if(item)tuning.append(tag('p',item.info))
    else{
      const choices=tag('div','','movePart')
      function reorder(offset:number){
        const target=index+offset
        const b=action(offset>0?'↑ Up':'↓ Down',()=>change(()=>{
          const joints=d.stages.map(t=>t.joint)
          d.stages.splice(target,0,...d.stages.splice(index,1))
          d.stages.forEach((t,i)=>{t.joint=joints[i]})
          chosen='mount-'+target
        }))
        b.disabled=!d.stages[target]
        return b
      }
      const remove=action('Remove stage',()=>change(()=>{
        d.stages.splice(index,1)
        d.stages.at(-1)!.joint=0
        chosen='mount-0'
      }),'detach')
      remove.disabled=d.stages.length===1
      choices.append(reorder(1),reorder(-1),remove)
      tuning.append(choices)
    }
  }
  async function use(ship:Design){
    ++revision
    pending=false
    history=current()&&modular(ship)?[structuredClone(d)]:[]
    future=[]
    diameter=0
    search.value=''
    if(!modular(ship)){
      const leaveBay=!root.hidden
      quickShip=structuredClone(ship)
      setBay(false)
      commitDraft()
      await quick.load(ship,leaveBay)
      return
    }
    d=draft(ship)
    category='tank'
    chosen='engine-0'
    setBay(true)
    await refresh()
  }
  function activate(layout:Draft){
    view.switchTo('design')
    d=structuredClone(layout)
    chosen='engine-0'
    category=d.payload<0?'payload':'tank'
    if(!d.stages[0].motor)chosen='mount-0'
    setBay(true)
    return refresh()
  }
  button('restoreBay').onclick=()=>{
    if(!haveDraft)return
    quickShip=structuredClone(quick.design())
    void activate(d)
  }
  function unique(suggest:(i:number)=>string){
    const used=new Set(archive.data.craft.map(row=>row.name))
    used.add(d.name)
    let i=1
    while(used.has(suggest(i)))i++
    return suggest(i)
  }
  button('bayOpen').onclick=()=>{
    quickShip=structuredClone(quick.design())
    const custom=draft(quickShip)
    custom.name=unique(i=>custom.name.slice(0,25)+' A'+(i===1?'':i))
    history=[]
    future=[]
    void activate(custom)
  }
  button('simpleSetup').onclick=()=>{void use(quickShip)}
  button('bayExample').onclick=()=>{
    change(()=>{
      diameter=0
      d=draft(starter())
      chosen='engine-0'
      category='tank'
      search.value=''
    })
    moveTo('tray')
  }
  button('bayNew').onclick=()=>{
    change(()=>{
      diameter=0
      d=blank(unique(i=>'Rocket '+String(i).padStart(2,'0')),d.start)
      chosen='payload'
      category='payload'
      search.value=''
    })
    moveTo('tray')
  }
  input('craftName').onchange=()=>change(()=>{d.name=input('craftName').value.trim()||'My rocket'})
  menu.onchange=()=>{
    archive.data.goal=Number(menu.value)
    archive.write()
    void refresh('bayGoal')
  }
  button('baySave').onclick=()=>{
    if(!valid||pending)return
    archive.store(quick.design())
    tell(archive.problem||'Saved in My rockets · '+d.name)
  }
  button('bayUndo').onclick=()=>travel(false)
  button('bayRedo').onclick=()=>travel(true)

  async function start(){
    // Ensure a genuine bench state exists even when opening an unfinished draft.
    if(!quick.current())await quick.start()
    const ship=quick.design()
    if(boot){
      boot=false
      let previous:Draft|undefined
      try{
        const stored=JSON.parse(localStorage.getItem(storage)||'null')
        if(stored&&safeDraft(stored.d)){
          d=stored.d
          haveDraft=true
          if(validShip(stored.quick)&&!modular(stored.quick))quickShip=stored.quick
          if(stored.active||new URLSearchParams(location.search).has('parts'))previous=d
        }
      }catch{tell('Could not read the unfinished rocket.')}
      if(!modular(ship))quickShip=structuredClone(ship)
      if(previous)return activate(previous)
      if(!modular(ship)&&new URLSearchParams(location.search).has('parts')){
        quickShip=structuredClone(ship)
        if(!archive.data.craft.length&&!archive.data.runs.length){
          archive.data.goal=3
          archive.write()
        }
        return activate(blank('Rocket 01',ship.start))
      }
    }
    if(!root.hidden)return refresh()
    if(modular(ship))return use(ship)
    setBay(false)
    await quick.start()
  }
  window.addEventListener('keydown',e=>{
    if(!current()||panel.open||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
      e.preventDefault()
      travel(e.shiftKey)
    }else if(e.key==='PageUp'||e.key==='PageDown'){
      e.preventDefault()
      view.raise((e.key==='PageUp'?1:-1)*$('#bayViewport').clientHeight*.28)
      redraw()
    }else if(e.key.toLowerCase()==='f'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault()
      view.isolate(chosen)
      redraw()
    }else if(e.key==='Delete'&&!e.repeat)document.getElementById('bayRemove')?.click()
  })
  return {...quick,start,load:use,ready:()=>quick.ready()&&(root.hidden||valid&&!pending),
    currentBay:current,frame,pick,
    inspection:()=>current()?{pending,valid,draft:d,chosen,ports:drag.ports(),carry:drag.inspect()}:undefined}
}
