import {action,contents,panel,row,tag} from './elements'
import {designFor,draft,modular,type Catalogue,type Tier} from './airframe'
import {valid,type Design} from './vehicle'
import {save} from './capture'

// These examples go through exactly the same builder as hand-made rockets.
function section(motor:number,engines:number,tank:number,joint=0):Tier{
  return {motor,engines,joint,fins:0,tanks:[{id:tank,fill:100}]}
}
export function examples(c:Catalogue){
  const make=(key:string,name:string,caption:string,payload:number,stages:Tier[],boosters=0)=>({
    key,caption,ship:designFor({name,payload,start:7200,coreDelay:0,boosters,strap:boosters?1:0,stages},c)
  })
  return [
    make('needle','Needle','1.2 m · Three parts',7,[section(6,1,7)]),
    make('swift','Swift','1.2 m · Nine engines',8,[section(6,9,9,2),section(7,1,8)]),
    make('mixed','Kite','2.4 → 1.2 m · Adapter',8,[section(8,2,11,1),section(7,1,8)]),
    make('relay','Relay','2.4 m · Satellite',9,[section(8,4,12,1),section(9,1,10)]),
    make('cargo','Cargo','5.4 m · Side boosters',10,[section(12,4,17,1),section(11,1,13)],2)
  ]
}

const format='sitara-rocket'
const limit=32768
function read(file:string,c:Catalogue):Design{
  const data=JSON.parse(file)
  if(data?.format!==format||data.version!==1||!valid(data.rocket))throw Error()
  const ship:Design=data.rocket
  const {name,payload,boosters,start,coreDelay}=ship
  if(!name.trim()||/[\u0000-\u001f]/.test(name))throw Error()
  if(!modular(ship))return {name,payload,boosters,start,coreDelay,
    stages:ship.stages.map(({tank,engines,fill})=>({tank,engines,fill}))}
  const parts=draft(ship)
  // Rebuild with known fields and current physical checks. A file carries
  // neither a programme, flight commands nor precomputed instrument values.
  parts.stages=parts.stages.map(({motor,engines,joint,fins,tanks})=>
    ({motor,engines,joint,fins,tanks:tanks.map(({id,fill})=>({id,fill}))}))
  return designFor(parts,c)
}

export function blueprintFiles(ship:Design|null,c:Catalogue,open:(d:Design)=>void){
  const file=tag('input')
  file.id='blueprintFile'
  file.type='file'
  file.accept='.json,application/json'
  file.hidden=true
  const exportFile=action('Export rocket',()=>{
    if(!ship)return
    const content=JSON.stringify({format,version:1,rocket:ship},null,2)
    const name=ship.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'Rocket'
    save(new Blob([content],{type:'application/json'}),name+'.sitara.json')
  })
  exportFile.id='saveBlueprint'
  exportFile.disabled=!ship
  const importFile=action('Import rocket',()=>file.click())
  importFile.id='loadBlueprint'
  const error=tag('p')
  error.id='blueprintError'
  error.setAttribute('role','alert')
  error.hidden=true
  file.onchange=async()=>{
    const selected=file.files?.[0]
    if(!selected)return
    file.value=''
    error.textContent=''
    error.hidden=true
    try{
      if(selected.size>limit)throw Error()
      const design=read(await selected.text(),c)
      if(file.isConnected&&panel.open)open(design)
    }catch{
      error.textContent='Could not open this rocket. Choose a complete .sitara.json design under 32 KB.'
      error.hidden=false
    }
  }
  contents.append(row(exportFile,importFile),file,error)
}
