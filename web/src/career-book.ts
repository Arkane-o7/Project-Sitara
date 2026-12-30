import {crc32} from './film/output/zip.ts'
import {recordingInfo} from './recording-data.ts'
import type {Assessment,Reply} from './pilot'

export const profileKey='sitara.career.1'
type Attempt={record:string;grade:Assessment;detail:string}
type Profile={schema:1;model:string;last?:number;awards:Attempt[];attempts:Attempt[]}
type Shelf=Pick<Storage,'getItem'|'setItem'>
const sum=(s:string)=>crc32(new TextEncoder().encode(s))
const invalid='This logbook is damaged or incompatible. The original is unchanged.'

function check(a:Attempt,model:string,id:number){
  const g=a.grade, head=recordingInfo(a.record), divider=a.record.lastIndexOf('#')
  if(!head||head.model!==model||divider<1||String(sum(a.record.slice(0,divider)))!==a.record.slice(divider+1)||
     !g||g.course!==id||g.total!==[3,4,4,3,5][id-1]||!Number.isInteger(g.done)||g.done<0||g.done>g.total||
     !['active','passed','failed'].includes(g.status)||(g.status==='passed')!==(g.done===g.total)||
     !Number.isSafeInteger(g.holdTicks)||g.holdTicks<0||g.holdTicks>Number(head.tick)||
     (g.done===0?g.at!==null:typeof g.at!=='string'||!/^\d+$/.test(g.at)||Number(g.at)>Number(head.tick))||
     typeof g.reason!=='string'||typeof a.detail!=='string'||a.detail.length>480)throw Error(invalid)
  return head
}

// Store the first successful recording separately from a later retry. The
// local profile never replaces the ordinary flight, film or replay slots.
export class Logbook {
  private data:Profile
  private shelf?:Shelf
  private previous:string|null=null
  warning=''
  constructor(model:string,open:()=>Shelf=()=>localStorage){
    this.data={schema:1,model,awards:[],attempts:[]}
    try{
      this.shelf=open()
      this.previous=this.shelf.getItem(profileKey)
    }catch{
      this.warning='Device storage is unavailable.'
      return
    }
    if(this.previous===null)return
    try{
      const i=this.previous.indexOf(' '),body=this.previous.slice(i+1)
      if(i<1||String(sum(body))!==this.previous.slice(0,i))throw Error(invalid)
      const p:Profile=JSON.parse(body)
      if(p.schema!==1||!Array.isArray(p.attempts)||!Array.isArray(p.awards)||p.awards.length>5||
         p.last!==undefined&&(!Number.isInteger(p.last)||p.last<1||p.last>p.attempts.length)||
         p.attempts.length>5||p.awards.length>p.attempts.length||p.attempts.length>p.awards.length+1)throw Error(invalid)
      if(p.model!==model){
        this.warning='This logbook needs another flight model. The original is unchanged.'
        return
      }
      p.awards.forEach((a,i)=>{
        check(a,model,i+1)
        if(a.grade.status!=='passed')throw Error(invalid)
      })
      p.attempts.forEach((a,i)=>{
        check(a,model,i+1)
        if(a.grade.status==='passed'&&i>=p.awards.length)throw Error(invalid)
      })
      this.data=p
    }catch{this.warning=invalid}
  }

  get qualified(){return this.data.awards.length}
  resumeCourse(){
    const last=this.data.last
    return last&&this.recent(last)?.grade.status==='active'?last:Math.min(5,this.qualified+1)
  }
  recent(course:number):Attempt|undefined{return this.data.attempts[course-1]}
  award(course:number):Attempt|undefined{return this.data.awards[course-1]}
  update(reply:Reply,detail:string){
    const {career:g,save,state:s}=reply
    if(!g||!save||reply.result||reply.replayEnd||s.model!==this.data.model||
       !Number.isInteger(g.course)||g.course<1||g.course>5||g.course>this.qualified+1)throw Error(invalid)
    const attempt={record:save,grade:g,detail}
    const h=check(attempt,s.model,g.course)
    if(h.tick!==s.tick||h.run!==s.run||h.branch!==s.branch)throw Error(invalid)
    this.data.last=g.course
    this.data.attempts[g.course-1]=attempt
    if(g.status==='passed'&&g.course===this.qualified+1)this.data.awards.push(attempt)
    if(this.warning||!this.shelf)return
    try{
      if(this.shelf.getItem(profileKey)!==this.previous){
        this.warning='Career changed in another tab. Reload to open that logbook.'
        return
      }
      const json=JSON.stringify(this.data),next=sum(json)+' '+json
      if(next===this.previous)return
      this.shelf.setItem(profileKey,next)
      this.previous=next
    }catch{this.warning='Could not write career progress. Check device storage.'}
  }
}
