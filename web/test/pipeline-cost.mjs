// Only instrument an isolated test page. Count WebGPU pipeline creation,
// submitted work completion and WebGL program links separately.
export async function tracePipelines(page,{serial=false}={}){
  await page.addInitScript(serial=>{
    let count,extension,pending
    window.takeCosts=()=>{
      const r=count
      if(r)r.parallel=!!extension
      pending=new WeakSet()
      count={queued:0,shaders:0,characters:0,longest:0,pipelines:0,targets:{},wait:0}
      return r
    }
    window.takeCosts()
    function trace(proto,key,visit){
      const api=proto?.[key]
      if(!api)return
      proto[key]=function(...args){visit(...args);return api.apply(this,args)}
    }
    function source(text){
      count.shaders++
      count.characters+=text.length
      count.longest=Math.max(count.longest,text.length)
    }
    const link=d=>{
      count.pipelines++
      const pass=d?.fragment?.targets?.[0],samples=d?.multisample?.count??1
      const label=(pass?.format??'depth')+'-'+samples
      count.targets[label]=1+(count.targets[label]??0)
    }
    const device=window.GPUDevice?.prototype,queue=window.GPUQueue?.prototype
    trace(device,'createShaderModule',d=>source(d.code))
    trace(device,'createRenderPipeline',link)
    trace(device,'createRenderPipelineAsync',d=>{count.queued++;link(d)})
    const gl=WebGL2RenderingContext.prototype,extensionFor=gl.getExtension,parameter=gl.getProgramParameter
    if(serial){
      const available=gl.getSupportedExtensions
      gl.getSupportedExtensions=function(){
        return available.call(this)?.filter(name=>name!=='KHR_parallel_shader_compile')??null
      }
    }
    gl.getExtension=function(name){
      const api=serial&&name==='KHR_parallel_shader_compile'?null:extensionFor.call(this,name)
      if(name==='KHR_parallel_shader_compile')extension=api
      return api
    }
    gl.getProgramParameter=function(program,name){
      if(extension&&program&&name===extension.COMPLETION_STATUS_KHR&&!pending.has(program)){
        pending.add(program)
        count.queued++
      }
      return parameter.call(this,program,name)
    }
    trace(WebGL2RenderingContext.prototype,'shaderSource',(_,s)=>source(s))
    trace(WebGL2RenderingContext.prototype,'linkProgram',link)
    if(queue){
      const wait=queue.onSubmittedWorkDone
      queue.onSubmittedWorkDone=async function(){
        const start=performance.now(),frame=count
        await wait.call(this)
        frame.wait+=performance.now()-start
      }
    }
  },serial)
}

// Count only graphics work between the actual click and first live view.
export async function traceOpening(page,button){
  await page.addInitScript(button=>{
    addEventListener('click',event=>{
      if(!event.target.closest(button))return
      const pressed=performance.now(),frames=[pressed],messages=[]
      window.takeCosts()
      const loader=document.getElementById('loading')
      const sample=now=>{
        const at=performance.now()
        frames.push(at)
        if(!loader.hidden||!document.getElementById('home').hidden){
          const message=document.getElementById('loadingMessage').innerText
          if(message&&message!==messages.at(-1)?.text)messages.push({text:message,after:at-pressed})
          requestAnimationFrame(sample)
          return
        }
        const {state:s,mode,backend,eye}=JSON.parse(window.render_game_to_text())
        const cost=window.takeCosts()
        window.opened={mode,backend,eye,phase:s.phase,tick:s.tick,access:s.access,rate:s.rate,
          model:s.model,r:s.r,v:s.v,queued:cost.queued,parallel:cost.parallel,cost,messages,frames,pressed,now,
          opened:at-pressed,worst:Math.max(...frames.slice(1).map((v,i)=>v-frames[i]))}
      }
      requestAnimationFrame(sample)
    },true)
  },button)
}
