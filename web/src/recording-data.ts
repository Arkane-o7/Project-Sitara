// Desktop, browser and pilot all write the same one-line SITARA-1 stream.
export const slot='sitara.rehearsal.1'
const byteLimit=16*1024*1024
type Shelf=Pick<Storage,'length'|'key'|'getItem'|'setItem'>
export type LocalRecording={name:string;record:string}

export const version=(record:string)=>/^SITARA-1 ([0-9a-f]{64}) /.exec(record)?.[1]

// Read the header for the choice screen. Only the core checks the complete
// recording, scheduled commands and checksum before a live session can switch.
export function recordingInfo(record:string) {
  const match=/^SITARA-1 ([0-9a-f]{64}) \d{1,10} (\d{1,10}) (\d{1,10}) (\d{1,8}) (\d{1,5}) /.exec(record)
  if(!match)return
  const [,model,run,branch,tick,commands]=match
  if(!Number(run)||!Number(branch)||Number(tick)>12096000||Number(commands)>65536)return
  return {model,run:Number(run),branch:Number(branch),tick,commands:Number(commands)}
}

export function recordingName(record:string) {
  const info=recordingInfo(record)
  return info?'Sitara-'+[info.model.slice(0,12),info.run,info.branch,info.tick].join('-')+'.sitara':'Sitara-backup.sitara'
}

export async function readRecording(file:File) {
  if(file.size>byteLimit)throw Error('Choose a recording no larger than 16 MiB.')
  if(!file.size)throw Error('This file is empty. Choose a .sitara recording.')
  const bytes=await file.arrayBuffer()
  // Preserve exact bytes. Nothing is trimmed, normalized or sent to the
  // command pilot until the file is known to be a single ASCII record.
  const record=new TextDecoder('utf-8',{ignoreBOM:true}).decode(bytes)
  if(!recordingInfo(record)||/[^\x20-\x7e]/.test(record)||!/#\d{1,10}$/.test(record))
    throw Error('Cannot read this recording. Choose an intact SITARA-1 file.')
  return record
}

export function saveLocal(key:string,record:string,storage:Shelf=localStorage) {
  const prior=storage.getItem(key)
  if(prior && version(prior)!==version(record)) {
    const backup=key+'.retained.'+(version(prior)??'unknown')
    const saved=storage.getItem(backup)
    if(saved && saved!==prior)throw Error('There are two earlier recordings for this model. Your saves are unchanged.')
    if(!saved)storage.setItem(backup,prior)
  }
  storage.setItem(key,record)
}

// Read only known Sitara slots. Older model packs and replay parents remain
// exportable after the owner has saved a new rehearsal on the same origin.
export function listRecordings(storage:Shelf=localStorage) {
  const rows:LocalRecording[]=[]
  const add=(key:string,name:string)=>{
    const record=storage.getItem(key)
    if(record)rows.push({name,record})
  }
  add(slot,'Manual save')
  add(slot+'.parent','Replay parent')
  const retained:string[]=[],parents:string[]=[]
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i)
    if(!key?.startsWith(slot+'.'))continue
    const suffix=key.slice(slot.length+1)
    if(/^retained\.([0-9a-f]{64}|unknown)$/.test(suffix))retained.push(key)
    if(/^parent\.(\d+|retained\.([0-9a-f]{64}|unknown))$/.test(suffix))parents.push(key)
  }
  for(const key of retained.sort())add(key,'Earlier manual save')
  for(const key of parents.sort().reverse())add(key,'Earlier replay parent')
  return rows
}
