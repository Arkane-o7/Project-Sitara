// Standalone import-free C++ DSP. One fixed WebAssembly memory per listener.
// The worklet only receives a compiled module and small parameter messages.
export function speaker(module) {
  const w=new WebAssembly.Instance(module).exports
  w._initialize()
  const fields=w.si_synth_fields?.()
  if(fields!==44)throw Error('Rebuild the sound mixer and refresh the web data.')
  const id=w.si_synth_new()
  if (!id)throw Error('Could not allocate sound generator')
  const pointer=w.si_synth_buffer(id)
  const controls=new Float64Array(w.memory.buffer,pointer,fields+10)
  const out=new Float32Array(w.memory.buffer,w.si_synth_output(id),2048)
  return {
    set(params,seek=false){
      if(params.length!==controls.length)return false
      controls.set(params)
      return !!w.si_synth_pose(id,pointer,pointer+fields*8,+seek)
    },
    read(frames,rate) {
      if(!w.si_synth_render(id,frames,rate))throw Error('Unsupported device buffer')
      return out
    },
    close(){w.si_synth_free(id)}
  }
}
