import {Archive,crc32,write,type Sink} from './zip'
import {fileName,type Print,type Picture} from './cadence'

type Message=
  |{action:'open';folder:FileSystemDirectoryHandle;count:number;resume:boolean}
  |{action:'verify';picture:Picture}
  |{action:'append';picture:Picture;png:ArrayBuffer}
  |{action:'finish';project:object;manifest:object}
  |{action:'close'}

const utf8=new TextEncoder()
let archive:Archive|undefined,log:Sink|undefined,records:Print[]=[],position=0
let saved:Array<{line:string;length:number}>=[]
async function handle(folder:FileSystemDirectoryHandle,name:string):Promise<Sink>{
  const file=await folder.getFileHandle(name,{create:true})
  const exclusive=file as FileSystemFileHandle & {createSyncAccessHandle?:()=>Promise<Sink>}
  if(!exclusive.createSyncAccessHandle)throw Error('Offline renders need file access in a browser worker. Try a current browser on localhost.')
  return exclusive.createSyncAccessHandle()
}
function close(){
  try{archive?.file.close()}finally{log?.close();archive=undefined;log=undefined}
}
function appendRow(item:Print){
  const line=JSON.stringify(item)
  const row=utf8.encode(crc32(utf8.encode(line))+' '+line+'\n')
  position=write(log!,row,position)
  log!.flush()
  records.push(item)
}
function verify(picture:Picture){
  const row=saved[picture.index]
  if(!row)return false
  const i=row.line.indexOf(' '),json=row.line.slice(i+1)
  if(i<1||crc32(utf8.encode(json))!==Number(row.line.slice(0,i)))return false
  let prior:Print
  try{prior=JSON.parse(json)}catch{return false}
  if(!prior||typeof prior!=='object')return false
  const {bytes,crc,...timing}=prior
  if(JSON.stringify(timing)!==JSON.stringify(picture)||!Number.isInteger(bytes)||bytes<=0||bytes>64*1024*1024||
    !Number.isInteger(crc)||!archive!.resume(fileName(picture.index),bytes,crc))return false
  position+=row.length
  records.push(prior)
  return true
}
async function run(m:Message){
  if(m.action==='close'){close();return}
  if(m.action==='open'){
    archive=new Archive(await handle(m.folder,'frames.zip'))
    log=await handle(m.folder,'journal')
    const bytes=log.getSize()
    if(m.resume&&bytes>0&&bytes<=m.count*512){
      const raw=new Uint8Array(bytes)
      if(log.read(raw,{at:0})===bytes){
        const lines=new TextDecoder().decode(raw).split('\n')
        lines.pop()
        saved=lines.slice(0,m.count).map(line=>({line,length:utf8.encode(line).length+1}))
      }
    }
    return saved.length
  }
  if(!archive||!log)throw Error('Render files were closed.')
  if(m.action==='finish'){
    archive.put('project.sitara-film',m.project)
    archive.put('manifest.json',{...m.manifest,frames:records})
    const size=archive.finish()
    close()
    return size
  }
  if(m.picture.index!==records.length)throw Error('Frames arrived out of order.')
  if(m.action==='verify')return verify(m.picture)
  if(saved.length||log.getSize()!==position||archive.file.getSize()!==archive.offset){
    saved=[]
    log.truncate(position)
    archive.file.truncate(archive.offset)
  }
  const {bytes,crc}=archive.put(fileName(m.picture.index),new Uint8Array(m.png))
  archive.file.flush()
  appendRow({...m.picture,crc,bytes})
  return bytes
}
self.onmessage=async({data}:MessageEvent<Message>)=>{
  try{self.postMessage({value:await run(data)})}
  catch(e){
    close()
    self.postMessage({error:e instanceof DOMException&&e.name==='QuotaExceededError'?
      'Storage full. Free space and resume.':e instanceof Error?e.message:String(e)})
  }
}
