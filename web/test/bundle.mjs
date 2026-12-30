// Check the modules which will actually ship. No browser, GPU or sound device.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual} from 'node:util'
import {speaker} from '../src/speaker.mjs'
import {client} from '../src/wasm-client.mjs'

const [root,executable,model]=process.argv.slice(2)
const path=name=>resolve(root,name)
const open=async name=>(await import(pathToFileURL(path(name)).href)).default()
let errors=0
async function check(area,audit){
  try{console.log(area,await audit())}
  catch(e){console.error(area,e.message);errors++}
}
function requireThat(ok,message){if(!ok)throw Error(message)}
function functions(lib,names){
  const absent=names.filter(name=>typeof lib[name]!=='function')
  requireThat(!absent.length,'Rebuild missing functions '+absent.join(', '))
}

await check('Hangar',async()=>{
  const commands=['shop build 0 2 2 1 2 100 2 1 100','shop go','shop step 2760','shop step 11240']
  const run=execFileSync(executable,[],{encoding:'utf8',input:commands.join('\n')+'\n'})
  const native=run.trim().split('\n').map(line=>JSON.parse(line))
  const pilot=client(await open('pilot.mjs'))
  try{
    const replies=commands.map(line=>JSON.parse(pilot.send(line)))
    requireThat(replies.every(r=>r.type==='workshop'&&r.result===0),'Rebuild the pilot with the workshop')
    requireThat(isDeepStrictEqual(native,replies),'The two pilots disagree about the custom launcher')
    const [pad,,split,orbit]=replies.map(r=>r.state)
    requireThat(pad.twr>1&&split.solids===0&&split.debris.length===2&&orbit.inserted&&orbit.periapsis>150000,
      'The starter rocket did not reach orbit')
    return 'Modular launch, separation, insertion and native replay agree'
  }finally{pilot.close()}
})

await check('Pilot',async()=>{
  const commands=['starts','protect cmd 0 1 1 3 49 0','protect cmd 0 2 3 3 49 4',
    'protect advance 8625 0','protect cmd 8625 3 3 3 49 3','save']
  const run=execFileSync(executable,[],{encoding:'utf8',input:commands.join('\n')+'\n',maxBuffer:2*1024*1024})
  const native=run.trim().split('\n').map(s=>JSON.parse(s))
  const core=client(await open('pilot.mjs'))
  try{
    const replies=commands.map(command=>JSON.parse(core.send(command)))
    const [cards,start,release,lift,hold,record]=replies
    requireThat(cards.state.model===model,'Scenario inputs differ from the prepared model')
    requireThat(cards.state.moon?.length===3&&Math.abs(Math.hypot(...cards.state.moon)-363277157.39)<100&&
      Math.abs(cards.state.moonLit-.8743577)<.001,'Rebuild pilot for lunar lighting geometry')
    requireThat(cards.starts.length===13 && cards.starts.filter(c=>c.ground).map(c=>c.id).join(',')==='9,10,11' &&
      cards.starts[11].id===12 && cards.starts[11].practice && !cards.starts[11].ground &&
      cards.starts[12].id===13 && cards.starts[12].practice && !cards.starts[12].ground,
      'Expected ten flights including cutoff and insertion practice and three ground starts')
    requireThat(start.checkpoints?.[0]?.work==='Second booster' &&
      release.checkpoints?.[0]?.before==='assembly','Pre-start work order is missing')
    const y=lift.state.yard
    requireThat(y.live && y.step===2 && y.poses.length===33 && y.hoist.length===6 &&
      y.platforms.length===3 && y.views.length===3,'Missing carrier, crane, access decks or inspection poses')
    const assembly=JSON.parse(readFileSync(path('assembly.json'),'utf8'))
    const ids=new Set(assembly.parts.map(p=>p.id))
    const absent=[...y.poses,...y.hoist,...y.platforms].map(p=>p.id).filter(id=>!ids.has(id))
    requireThat(!absent.length,'Assembly has no pivot for '+absent.join(', '))
    // At this core rise the west leaves are fully deployed. The earlier
    // short leaves use the same IDs but turn the other way. Detect both
    // stale meshes and stale pilots, even with a matching flight model.
    const pin=id=>assembly.parts.find(p=>p.id===id).pivot_enu
    const east=pin('AP2.E')
    for(const [id,turn] of [['AP2.A',1],['AP2.B',-1]]){
      const [w,x,y,z]=lift.state.yard.platforms.find(p=>p.id===id).rotation
      const span=Math.hypot(...pin(id).map((v,i)=>v-east[i]))
      requireThat(Math.abs(span-Math.hypot(7.55,20.35+6.85))<.0001,
        'Refresh the west carriage geometry for '+id)
      requireThat(Math.hypot(w-Math.SQRT1_2,x,y,z-turn*Math.SQRT1_2)<1e-8,
        'Refresh the swing direction in the flight modules for '+id)
    }
    requireThat(hold.state.yard.stopped && hold.checkpoints[0].work==='Liquid core held' &&
      hold.checkpoints[0].record===record.save,'Interrupted lift was not preserved')
    for(const [i,reply] of replies.entries()){
      requireThat(reply.result===0 && isDeepStrictEqual(reply,native[i]),
        'Disagreement with the native pilot at '+commands[i])
    }
    const restart=JSON.parse(core.send('restore '+record.save))
    requireThat(restart.result===0 && isDeepStrictEqual(restart.state,hold.state) &&
      isDeepStrictEqual(restart.events,replies.flatMap(row=>row.events)),'Restart mismatch')
    const exercise=['prepare 13','work 17109','adopt','advance 17509 0','cmd 17509 6 1 2 64 2']
    const steps=exercise.map(line=>JSON.parse(core.send(line)))
    const burn=steps[2].state.upper
    requireThat(steps.every(r=>!r.result)&&burn?.manual&&burn.canCut&&burn.cutIn>19&&burn.cutIn<21&&
      steps[3].state.upper?.deltaV<0&&steps[3].state.rate===.25&&steps[4].state.thrust===0&&
      steps[4].events.some(e=>e.kind==='pilot-cutoff'),'Rebuild pilot for C32-G manual cutoff')
    const approach=['prepare 1','work 176595','adopt','cmd 176595 5 1 1 37 1','forecast 0']
      .map(line=>JSON.parse(core.send(line)))
    const track=approach.at(-1).forecast?.returnPath
    requireThat(approach.every(r=>!r.result)&&track?.source==='window'&&track.path.length>500&&
      track.at===approach[3].state.home.window.plan.at,'Rebuild pilot for return ground tracks')
    const pole=['prepare 1','work 176595','adopt','plane 60','plane -60','cmd 176595 5 1 1 26 7',
      'advance 180595 0','cmd 180595 6 1 5 65 10','advance 180795 0']
      .map(line=>JSON.parse(core.send(line)))
    requireThat(pole.every(r=>!r.result)&&pole[3].preview?.plane?.tilt>0&&pole[4].preview?.seconds===-60&&
      pole[7].state.manoeuvre?.running&&pole[7].state.manoeuvre.plane.currentTilt===0&&
      pole[8].state.manoeuvre?.plane?.actualTilt>0,
      'Rebuild pilot for both orbit pole directions and plane burns')
    return model.slice(0,12)+' native and Wasm agree through the hold, events and restore. Wasm cutoff, return track and plane burn passed.'
  }finally{core.close()}
})
let movingEar
await check('Effects',async()=>{
  const lib=await open('effects.mjs')
  functions(lib,['_si_plume_input_size','_si_listen_history','_si_listen_motion','_si_listen_room','_si_ear_vent','_si_plume_new','_si_plume_sun','_si_plume_free',
    '_si_ocean_render','_si_hall_count','_si_hall_lights','_si_hall_cover','_si_hall_fade',
    '_si_hall_stride','_si_pad_fill','_si_fabric_cover_start','_si_fabric_cover_count',
    ...['new','free','draw','stride','vertices','indices','count','capacity',
        'index_capacity','gas','skin'].map(name=>'_si_entry_light_'+name)])
  // A mixer from a previous package also advertises 44 fields. Run the
  // paired receiver and synth to catch a stale, silent chase channel.
  const receiver=lib._si_ear_buffer(),pose=lib._si_ear_pose()
  const ear=new Float64Array(lib.HEAPF64.buffer,receiver,18)
  ear.set([254000,1,81000,57,1,1,0,0,60000,1,0,0,0,0,0,0,0,0])
  requireThat(lib._si_listen_history(receiver,0,pose,0,0)&&lib._si_listen_motion(receiver,pose,6700,12),
    'Missing exterior flow receiver')
  movingEar=new Float64Array(54)
  movingEar.set(lib.HEAPF64.subarray(pose/8,pose/8+44))
  movingEar[44]=movingEar[45]=1
  requireThat(movingEar[32]>.3&&movingEar[32]<.7,'Invalid chase flow envelope')
  requireThat(lib._si_entry_light_stride()===10,'Incompatible entry vertex layout')
  requireThat(lib._si_plume_input_size()===1579,'Update the service jet and vent trail layout')
  const plume=lib._si_plume_new()
  requireThat(plume,'Missing exhaust scene')
  try{
    const at=lib._si_plume_sun(plume,6378136.6,70000,-.128,1)/8
    const [r,g,b]=lib.HEAPF64.subarray(at,at+3)
    requireThat(at>0&&r<1&&r>g&&g>b&&b>0,'Invalid transmission at sunrise')
  }finally{lib._si_plume_free(plume)}
  requireThat(lib._si_hall_stride()===10 && lib._si_hall_count(0)===9 && lib._si_hall_count(1)===4,
    'Wrong assembly lighting table')
  for(const low of [0,1]){
    const shell=lib._si_entry_light_new(low)
    requireThat(shell,'Missing entry surface')
    try{
      requireThat(lib._si_entry_light_capacity(shell)===(low?3112:12357) &&
        lib._si_entry_light_index_capacity(shell)===(low?5504:22320)*3,
        'Unexpected entry surface capacity')
    }finally{lib._si_entry_light_free(shell)}
    const index=lib._si_hall_lights(low)/8
    const values=lib.HEAPF64.subarray(index,index+lib._si_hall_count(low)*10)
    requireThat(index>0 && values.length===lib._si_hall_count(low)*10 &&
      values.every((x,i)=>Number.isFinite(x)&&(i%10!==6||x>0)),'Invalid beam table')
  }
  return '1579 inputs, moving receiver, sea, entry, pad, sunrise, nine High and four Low beam sources'
})
await check('Section',async()=>{
  const section=await open('section.mjs')
  functions(section,['_si_slice_new','_si_slice_input','_si_slice_prepare','_si_slice_apply','_si_slice_output','_si_slice_free',
    '_si_slice_indexed','_si_slice_elements','_si_slice_element_count'])
  return 'section module ready'
})
await check('Mixer',()=>{
  const wasm=new WebAssembly.Module(readFileSync(join(root,'mixer.wasm')))
  const names=new Set(WebAssembly.Module.exports(wasm).map(i=>i.name))
  for(const name of ['si_synth_fields','si_synth_new','si_synth_free','si_synth_buffer','si_synth_output','si_synth_pose','si_synth_render'])
    requireThat(names.has(name),'Missing mixer export '+name)
  const voice=speaker(wasm)
  try{
    requireThat(movingEar&&voice.set(movingEar,true),'Invalid moving receiver packet')
    const pcm=voice.read(1024,48000)
    requireThat(pcm.every(Number.isFinite)&&pcm.some(n=>Math.abs(n)>.005),'Chase audio missing from mixer')
    movingEar[45]=0
    requireThat(voice.set(movingEar,true)&&voice.read(1024,48000).every(n=>n===0),'Air mute failed')
  }finally{voice.close()}
  return 'seven entry points, 44 pose fields, audible moving air and clean mute'
})
if(errors)process.exitCode=1
