import {Archive} from './zip'
import {handle} from './handle'
import {stems,streamStem,type Packet} from './pcm'

type Message=
  |{action:'open';folder:FileSystemDirectoryHandle;module:WebAssembly.Module;gains:number[];samples:number;masterOnly:boolean}
  |{action:'synth';packets:Packet[]}
  |{action:'finish';manifest:object;project:object}
  |{action:'close'}

let archive:Archive|undefined
const tracks:ReturnType<typeof streamStem>[]=[]
function close(){
  for(const track of tracks)track.close()
  tracks.length=0
  archive?.file.close()
  archive=undefined
}
async function run(m:Message){
  if(m.action==='close'){close();return}
  if(m.action==='open'){
    archive=new Archive(await handle(m.folder,'audio.zip'))
    for(const stem of m.masterOnly?stems.slice(0,1):stems)tracks.push(streamStem(archive,stem,m.samples,m.module,m.gains))
    return
  }
  if(!archive)throw Error('Audio render file is closed.')
  if(m.action==='synth'){
    for(const packet of m.packets)for(const track of tracks)track.render(packet)
    return
  }
  const levels=tracks.map(t=>t.finish())
  archive.put('project.sitara-film',m.project)
  archive.put('manifest.json',{...m.manifest,tracks:levels})
  const bytes=archive.finish()
  close()
  return {bytes,levels}
}
self.onmessage=async({data}:MessageEvent<Message>)=>{
  try{self.postMessage({value:await run(data)})}
  catch(e){
    close()
    self.postMessage({error:e instanceof DOMException&&e.name==='QuotaExceededError'?
      'Storage full. Free space before rendering audio.':e instanceof Error?e.message:String(e)})
  }
}
