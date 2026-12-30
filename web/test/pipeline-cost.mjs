// Only instrument an isolated test page. Count WebGPU pipeline creation,
// submitted work completion and WebGL program links separately.
export async function tracePipelines(page){
  await page.addInitScript(()=>{
    let count
    window.takeCosts=()=>{
      const r=count
      count={shaders:0,characters:0,longest:0,pipelines:0,targets:{},wait:0}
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
    trace(device,'createRenderPipelineAsync',link)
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
  })
}
