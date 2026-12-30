import * as T from 'three/webgpu'

export const selector = <E extends HTMLElement = HTMLElement>(css: string, scope: ParentNode = document) => {
  const element = scope.querySelector<E>(css)
  if (!element) throw Error('Missing interface element ' + css)
  return element
}
export const options = new URLSearchParams(location.search)
// Optional User Timing events for profiling a real launch in the browser.
// No flight data, clock adjustment or persistent log.
export const openingMark = options.has('startup')
  ? (step:string)=>{performance.mark('sitara.'+step)}
  : (_step:string)=>{}
export const low = options.get('quality') === 'low' ||
  (!options.has('quality') && (innerWidth <= 800 || navigator.hardwareConcurrency <= 4))

export async function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGPURenderer({canvas, antialias:!low, alpha:false,
    forceWebGL:options.get('backend')==='gl', powerPreference:low?'low-power':'high-performance'})
  await renderer.init()
  const backend = renderer.backend instanceof T.WebGPUBackend ? 'WebGPU' : 'WebGL 2'
  let width=0,height=0,density=0
  let locked=false
  function outputSize(w?:number,h?:number){
    locked=!!w&&!!h
    if(w&&h)renderer.setDrawingBufferSize(w,h,1)
    else{width=height=density=0;resize()}
  }
  function resize() {
    if(locked)return
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight
    const d=Math.min(low ? 1 : 1.5, devicePixelRatio, Math.sqrt((low ? 921600 : 3686400)/(w*h)))
    // A late observer can clear the first camera frame even if the canvas
    // already has exactly these dimensions. Use one atomic update per size.
    if(w===width&&h===height&&d===density)return
    renderer.setDrawingBufferSize(w,h,d)
    width=w;height=h;density=d
  }
  resize()
  addEventListener('resize', resize)
  return { renderer, backend, resize, outputSize }
}

export async function file(url:string) {
  const res = await fetch(url)
  if(!res.ok) throw Error('Unavailable '+url)
  return res
}

export async function fullscreen() {
  if(document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}

export function problem(e:unknown) {
  const status = selector('#loading')
  status.hidden=false
  status.textContent='Unable to open the scene. '+String(e)+' · Check WebGPU or WebGL 2 and the local data pack.'
  console.error(e)
}

declare global {
  interface Window {
    render_game_to_text: () => string
    advanceTime: (ms:number,waitForFrame?:boolean) => Promise<void> | void
  }
}
