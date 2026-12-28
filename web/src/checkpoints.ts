import type {Restart} from './pilot'

// The manual slot and branch parents are outside this database. A model
// revision has its own lanes. Never evict a recording from another build.
type Entry=Restart&{lane:string;id:number;when:number}
export class Checkpoints {
  private connection?:Promise<IDBDatabase>
  private pending=Promise.resolve()
  private warned=false
  constructor(private model:string,private warn:(message:string)=>void){}
  private database(){
    return this.connection??=new Promise<IDBDatabase>((resolve,reject)=>{
      const request=indexedDB.open('sitara.checkpoints',1)
      request.onupgradeneeded=()=>{
        const records=request.result.createObjectStore('flights',{keyPath:'id',autoIncrement:true})
        records.createIndex('lane','lane')
      }
      request.onerror=()=>reject(request.error)
      request.onblocked=()=>reject(Error('A previous window is blocking the checkpoint library.'))
      request.onsuccess=()=>{
        const db=request.result
        db.onversionchange=()=>{db.close();this.connection=undefined}
        db.onclose=()=>{this.connection=undefined}
        resolve(db)
      }
    })
  }
  private lane(before:boolean,model=this.model){return model+(before?'.before':'.live')}
  private async store(points:Restart[]) {
    const db=await this.database()
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('flights','readwrite')
      tx.oncomplete=()=>resolve()
      tx.onabort=()=>reject(tx.error??Error('Checkpoint transaction interrupted'))
      const flights=tx.objectStore('flights')
      const when=Date.now()
      try{
        for(const point of points) {
          if(!point.record.startsWith('SITARA-1 '+this.model+' '))throw Error('Model mismatch')
          flights.add({...point,when,lane:this.lane(!!point.before)})
        }
        // Insert and prune in the same transaction. Serial read/write
        // transactions also protect against two tabs saving together.
        for(const before of [false,true]) {
          if(!points.some(point=>!!point.before===before))continue
          const seen=new Set<string>()
          const rows=flights.index('lane').openCursor(this.lane(before),'prev')
          let remaining=before?4:2
          rows.onsuccess=()=>{
            const cursor=rows.result
            if(cursor) {
              // Repeating a flight from a boundary can produce the exact
              // same bytes. Keep the older distinct fallback as well.
              const record=cursor.value.record
              if(seen.has(record)||--remaining<0)cursor.delete()
              else seen.add(record)
              cursor.continue()
            }
          }
        }
      }catch(error){
        tx.abort()
        reject(error)
      }
    })
  }
  write(points?:Restart[]){
    if(!points?.length)return
    this.pending=this.pending.then(()=>this.store(points)).then(()=>{this.warned=false}).catch(()=>{
      if(!this.warned)this.warn('Checkpoint unavailable. Use Save on this device to keep a manual recording.')
      this.warned=true
      this.connection=undefined
    })
  }
  async previousModels():Promise<string[]>{
    // Scan distinct lane names only. Never read every historical flight into
    // memory or make a previous revision eligible for current rotation.
    await this.pending
    const db=await this.database()
    const index=db.transaction('flights','readonly').objectStore('flights').index('lane')
    return new Promise((resolve,reject)=>{
      const models=new Set<string>()
      const request=index.openKeyCursor(null,'nextunique')
      request.onerror=()=>reject(request.error)
      request.onsuccess=()=>{
        const cursor=request.result
        if(!cursor){resolve(Array.from(models));return}
        const model=typeof cursor.key==='string' && /^([a-f0-9]{64})\.(live|before)$/.exec(cursor.key)?.[1]
        if(model && model!==this.model)models.add(model)
        cursor.continue()
      }
    })
  }
  async list(model=this.model):Promise<Entry[]>{
    await this.pending
    const db=await this.database()
    const tx=db.transaction('flights','readonly')
    const index=tx.objectStore('flights').index('lane')
    const results=await Promise.all([false,true].map(before=>new Promise<Entry[]>((resolve,reject)=>{
      const request=index.getAll(this.lane(before,model))
      request.onsuccess=()=>resolve(request.result)
      request.onerror=()=>reject(request.error)
    })))
    // The last periodic sample can coincide with an edge. Prefer the
    // more informative transition label while retaining both disk lanes.
    const before=new Set(results[1].map(point=>point.record))
    return results.flat().filter(point=>point.before||!before.has(point.record)).sort((a,b)=>b.id-a.id)
  }
}

export function checkpointName(row:Restart){
  if(row.before)return 'Before '+row.before
  return row.work??row.phase[0].toUpperCase()+row.phase.slice(1)
}

// Ticks are range time. Liftoff can move during a hold, so do not label
// them MET. Preserve the 50 ms distinction on consecutive samples.
export function rangeTime(tick:string) {
  const n=Number(tick)
  const field=(v:number)=>String(Math.floor(v)).padStart(2,'0')
  return [n/72000,n/1200%60,n/20%60].map(field).join(':')+'.'+field(n%20*5)
}
