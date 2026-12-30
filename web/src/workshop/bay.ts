import './bay.css'
import {action,button,tag,tell,pressed,text,select,input,panel,$} from './elements'
import {manifest,icon,families,type Item,type Family} from './shelf'
import {blank,draft,designFor,check,emptyTier,height,modular,safeDraft,
  type Catalogue,type Draft} from './airframe'
import {starter,valid as validShip,type Design} from './vehicle'
import type {editor} from './editor'
import type {Archive} from './programme'
import type {Scene} from './scene'

type Build=ReturnType<typeof editor>
type Point={x:number,y:number}
const storage='sitara.parts.1'
const slot=(key:string)=>{
  const [kind,stage,tank]=key.split('-')
  return {kind:kind as Family,index:Number(stage??0),cell:Number(tank??0)}
}

export function bayEditor(archive:Archive,quick:Build,c:Catalogue,view:Scene,redraw:()=>void){
  const root=$('#bay'),work=$('#editor'),tray=$('#trayItems'),tree=$('#treeItems'),tuning=$('#tuning')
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
    text('bayHint',guidance())
    button('bayUndo').disabled=!history.length
    button('bayRedo').disabled=!future.length
    button('baySave').disabled=!valid||pending
    const count=d.stages.reduce((n,t)=>n+t.tanks.length+(t.motor?t.engines:0)+(t.joint?1:0)+t.fins,
      d.boosters+(d.payload<0?0:1))
    text('partCount',count+(count===1?' PART':' PARTS'))
  }
  function hint(message:string){
    if(!message)return
    text('status',message)
    $('#status').classList.add('warn')
  }
  function frame(){
    if(!current())return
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
  function change(fn:()=>void,focus?:string){
    const previous=structuredClone(d)
    fn()
    if(!safeDraft(d)){
      d=previous
      tell('That connection is not supported.')
      return
    }
    history.push(previous)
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
    category=slot(key).kind
    search.value=''
    if(show)moveTo('tree')
    renderTray()
    renderTree()
    writeCaption()
    frame()
    document.getElementById('unit-'+key)?.scrollIntoView({block:'nearest'})
  }
  function add(item:Item,to=chosen,after=false){
    const {type,id}=item
    const target=slot(to),index=Math.min(target.index,d.stages.length-1),row=d.stages[index]
    if(type==='joint'&&d.stages.length===6&&target.kind!=='joint'){tell('Six stages maximum.');return}
    if(type==='tank'&&row.tanks.length>=8){tell('Eight tanks per stage. Fit a separator to add another stage.');return}
    change(()=>{
      search.value=''
      if(type==='payload'){
        d.payload=id
        chosen='payload'
        category='tank'
      }else if(type==='booster'){
        d.strap=id
        d.boosters=d.boosters||2
        if(d.coreDelay>c.boosters[id-1].duration)d.coreDelay=0
        chosen='booster'
      }else if(type==='tank'){
        const at=target.kind==='tank'?Math.min(row.tanks.length,target.cell+Number(after)):
          target.kind==='engine'?0:row.tanks.length
        row.tanks.splice(at,0,{id,fill:100})
        chosen='tank-'+index+'-'+at
        if(!row.motor)category='engine'
      }else if(type==='engine'){
        row.motor=id
        chosen='engine-'+index
        if(!row.tanks.length)category='tank'
      }else if(type==='joint'){
        if(target.kind==='joint'&&row.joint)row.joint=id
        else d.stages.splice(index,0,emptyTier(id))
        chosen='joint-'+index
        category='tank'
      }else{
        row.fins=id
        chosen='fin-'+index
      }
    })
    if(type==='engine'||type==='fin'||type==='booster')moveTo('tree')
    const next=document.getElementById('unit-'+chosen)
    next?.scrollIntoView({block:'nearest'})
  }
  function discard(){
    const {kind,index,cell}=slot(chosen)
    const t=d.stages[index]
    change(()=>{
      if(kind==='tank')t.tanks.splice(cell,1)
      if(kind==='engine')t.motor=0
      if(kind==='joint'){
        // Keep both sets of tanks. Never delete a complete powered
        // subassembly without the explicit stage removal action.
        const upper=d.stages[index+1]
        upper.tanks.unshift(...t.tanks)
        if(!upper.motor){upper.motor=t.motor;upper.engines=t.engines}
        upper.fins=upper.fins||t.fins
        d.stages.splice(index,1)
      }
      if(kind==='payload')d.payload=-1
      if(kind==='booster')d.boosters=d.strap=d.coreDelay=0
      if(kind==='fin')t.fins=0
      chosen='mount-'+Math.min(index,d.stages.length-1)
      category=kind
    })
    moveTo('tray')
  }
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
  let dragged:Item|undefined
  function clearDrop(){
    dragged=undefined
    $('#mountMarks').hidden=true
    root.classList.remove('dragging')
  }
  function drag(item:Item,e:DragEvent){
    if(!e.dataTransfer)return
    e.dataTransfer.setData('application/x-sitara-part',item.type+'-'+item.id)
    e.dataTransfer.effectAllowed='copy'
    dragged=item
    root.classList.add('dragging')
    const rect=$('#bayViewport').getBoundingClientRect()
    const marks=$('#mountMarks')
    marks.replaceChildren()
    marks.hidden=false
    const seen=new Set<string>()
    function mark(p:Point){
      const key=Math.round(p.y/8)+':'+Math.round(p.x/8)
      if(seen.has(key))return
      seen.add(key)
      const target=tag('i','+')
      target.style.left=(p.x-rect.left)+'px'
      target.style.top=(p.y-rect.top)+'px'
      marks.append(target)
    }
    for(const p of view.partZone()){
      if(item.type==='payload'&&p.id!=='payload')continue
      if(p.id==='booster')continue
      if(item.type==='fin'||item.type==='booster')mark(p.edge)
      else if(item.type==='payload')mark(p.top)
      else mark(p.base)
    }
    if(!seen.size)mark({x:rect.x+rect.width/2,y:rect.y+rect.height/2})
  }
  function transfer(e:DragEvent){
    if(!dragged||!e.dataTransfer)return
    e.preventDefault()
    e.dataTransfer.dropEffect='copy'
  }
  const canvas=$('#view')
  canvas.ondragover=transfer
  canvas.ondrop=e=>{
    if(!dragged)return
    e.preventDefault()
    const part=dragged
    clearDrop()
    const nearest=view.partZone().filter(p=>p.id!=='booster')
      .sort((a,b)=>Math.abs(e.clientY-a.base.y)-Math.abs(e.clientY-b.base.y))[0]
    const key=view.pickSlot(e.clientX,e.clientY)??nearest?.id??chosen
    const target=view.partZone().find(v=>v.id===key)
    add(part,key,!!target&&e.clientY<target.mid.y)
  }
  function renderTray(){
    const query=search.value.trim().toLowerCase()
    for(const [id,b] of tabs)pressed(b,!query&&id===category)
    const parts=entries.filter(item=>query?(item.name+' '+item.meta+' '+families[item.type]).toLowerCase().includes(query):item.type===category)
    const before=tray.scrollTop
    tray.replaceChildren()
    const info=(item:Item)=>text('partSummary',item.info)
    for(const item of parts){
      const key='kit-'+item.type+'-'+item.id
      const b=action('',()=>add(item),'kitPart')
      b.id=key
      b.title=item.info
      b.draggable=true
      b.ondragstart=e=>drag(item,e)
      b.ondragend=clearDrop
      b.onfocus=b.onpointerenter=()=>info(item)
      const desc=tag('span')
      desc.append(tag('strong',item.name),tag('small',item.meta))
      const plus=tag('span','+','fitMark')
      plus.setAttribute('aria-hidden','true')
      b.append(icon(item.type,item.id),desc,plus)
      tray.append(b)
    }
    if(!parts.length)tray.append(tag('p','No matching parts. Try a name or fuel type.'))
    text('partSummary',parts[0]?.info??'')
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
      b.append(icon(item.type,item.id),tag('span',item.name),tag('small',extra))
      pressed(b,chosen===id)
      b.ondragover=transfer
      b.ondrop=e=>{
        if(!dragged)return
        e.preventDefault()
        const item=dragged
        clearDrop()
        add(item,id,e.clientY<b.getBoundingClientRect().top+b.offsetHeight/2)
      }
      tree.append(b)
    }
    function gap(key:string,type:Family,title:string){
      const b=action('＋ '+title,()=>{chosen=key;selectFamily(type);renderTree();frame()},'emptySlot')
      b.id='unit-'+key
      tree.append(b)
    }
    if(d.payload!==-1)unit('payload',get('payload',d.payload))
    else gap('payload','payload','Choose a payload')
    for(let i=d.stages.length-1;i>=0;i--){
      const t=d.stages[i]
      const key='mount-'+i
      const group=action('Stage '+(i+1),()=>{chosen=key;renderTree();writeCaption();frame()},'bayStage')
      group.id='unit-'+key
      group.append(tag('small',i===0?'Liftoff':'After stage '+i))
      pressed(group,picking()===i)
      tree.append(group)
      if(t.joint)unit('joint-'+i,get('joint',t.joint))
      for(let k=t.tanks.length-1;k>=0;k--)unit('tank-'+i+'-'+k,get('tank',t.tanks[k].id),t.tanks[k].fill+'%')
      if(!t.tanks.length)gap('tank-'+i+'-0','tank','Fit a tank')
      if(t.motor)unit('engine-'+i,get('engine',t.motor),'×'+t.engines)
      else gap('engine-'+i,'engine','Fit an engine')
      if(t.fins)unit('fin-'+i,get('fin',t.fins))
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
    const id=kind==='tank'?row.tanks[cell]?.id:kind==='engine'?row.motor:kind==='fin'?row.fins:
      kind==='joint'?row.joint:kind==='booster'?d.strap:kind==='payload'?d.payload:-1
    const item=get(kind,id)
    const head=tag('div','','bayHeading')
    head.append(tag('strong',item?.name??('Stage '+(index+1))))
    if(item){
      const remove=action('Remove',discard,'detach')
      remove.id='bayRemove'
      if(kind==='joint'){
        const upper=d.stages[index+1]
        if(!upper||upper.motor&&row.motor||upper.fins&&row.fins||upper.tanks.length+row.tanks.length>8){
          remove.disabled=true
          remove.title='Remove the extra engine or fins before merging stages. Maximum eight tanks.'
        }
      }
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
      controls.append(up,down,action('Duplicate',()=>add(item)))
      tuning.append(controls)
    }else if(item&&kind==='engine'){
      rowOf('Engines',[1,2,3,4],row.engines,n=>{row.engines=n})
      const rate=c.engines[id-1]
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
    history=[]
    future=[]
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
      d=draft(starter())
      chosen='engine-0'
      category='tank'
      search.value=''
    })
    moveTo('tray')
  }
  button('bayNew').onclick=()=>{
    change(()=>{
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
    }else if(e.key==='Delete'&&!e.repeat)document.getElementById('bayRemove')?.click()
  })
  return {...quick,start,load:use,ready:()=>quick.ready()&&(root.hidden||valid&&!pending),
    currentBay:current,frame,pick,
    inspection:()=>current()?{pending,valid,draft:d,chosen,ports:view.partZone()}:undefined}
}
