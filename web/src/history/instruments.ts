import {$,button,contents,distance,tag,text} from '../workshop/elements'
import {ended,type State,type Year} from './pilot'

export const label=(y:Year)=>y===2018?'Pad abort':'TV-D1'
const phase={ready:'Ready',boost:'Liquid stage',escape:'Escape',free:'Capsule',drogue:'Drogues',
  main:'Main chutes',torn:'Chutes lost',landed:'Recovered',impact:'Impact'}
export function control(s:State){
  if(s.phase==='boost')return {line:'escape',name:'Escape',open:s.tick>=120}
  if(s.phase==='escape')return {line:'separate',name:'Separate',open:s.tick-s.escapeTick>=(s.year===2018?144:60)}
  if(s.phase==='drogue')return {line:'mains',name:'Open mains',open:s.tick-s.dragTick>=20}
}
const waiting=(s:State)=>{
  const pad=s.year===2018
  switch(s.phase){
    case 'boost':return s.cue?'Mach reached. Fire the escape motors.':'Aim for Mach 1.2 at 11.65–12.8 km.'
    case 'escape':return s.cue?'At the top of the arc. Release the capsule.':
      'Wait for low air load near the top of the arc.'
    case 'free':return 'Watch for the two brake chutes.'
    case 'drogue':return s.cue?'Open the '+(pad?'two':'three')+' main chutes now.':
      'Wait for '+(pad?'1.87':'2.47')+' km. The lines can tear if you open early.'
    case 'main':return s.area<.999?'The fabric opens in stages to limit the load.':'Aim to touch the bay below 11 m/s.'
    case 'torn':return 'The lines failed. Check the log for the opening load.'
    default:return s.won?'Test complete. Open the log to continue.':'Open the log to review your landing.'
  }
}
const pressure=(v:number)=>(v/1000).toFixed(2)+' kPa'
const velocity=(v:number)=>v.toFixed(1)+' m/s'
export function instruments(s:State,paused:boolean){
  text('flightPause',paused?'Resume':'Pause')
  button('flightPause').disabled=ended(s)
  text('phaseName',phase[s.phase])
  text('time','T+'+s.time.toFixed(1)+' s')
  text('height',distance(s.height))
  text('vertical',velocity(s.vertical))
  text('mach',s.mach.toFixed(2))
  text('velocity',velocity(s.speed))
  text('range',distance(s.range))
  text('pressure',pressure(s.pressure))
  $('#attitude').hidden=$('#trim').hidden=s.phase!=='boost'
  text('pitch',s.pitch.toFixed(1)+'°')
  text('target',s.target.toFixed(1)+'°')
  text('centre','Trim '+(s.trim>0?'+':'')+s.trim+'°')
  button('pitchDown').disabled=s.trim>=16
  button('pitchUp').disabled=s.trim<=-16
  const c=control(s)
  const fire=button('command')
  fire.hidden=!c
  fire.disabled=!c?.open
  if(c)text('command',c.name+(c.open&&!s.cue?' ⚠':''))
  fire.title=c?.open&&!s.cue?'Outside the release window':''
  fire.classList.toggle('early',!!c?.open&&!s.cue)
  $('#commandBar').classList.toggle('now',s.cue)
  text('hint',waiting(s))
  button('nextCue').hidden=ended(s)
  button('nextCue').disabled=s.cue
  text('nextCue',['main','torn'].includes(s.phase)?'Touchdown':'Next cue')
  text('log',ended(s)?'Report':'Log')
}

export function brief(year:Year){
  const pad=year===2018
  contents.append(
    tag('h3',pad?'5 July 2018 · Sounding Rocket Complex':'21 October 2023 · First Launch Pad'),
    tag('p',pad?'A pad emergency leaves no time to build speed. Escape motors lift the capsule from the stand. Free it near the top of the climb, then let the brake chutes slow it before opening the mains.':
      'Climb on one liquid stage. Steer with W and S, or keep the automatic turn with G. Escape at supersonic speed. Release the capsule as the climb slows, then open the main chutes.'),
    tag('h3','Flying'),
    tag('p','The game can pause at each cue. Enter takes the next action. N runs the flight to the next opportunity or contact. A missed window can mean a hard landing. Use Space to pause or continue. Press 1–4 for speed.'),
    tag('p','Bring the capsule down at sea, over 400 m east of the stand, with a descent rate at or below 11 m/s. Meet every timing cue. Use eastward wind to help clear the shore. Complete 2018 before 2023 to collect both notes.'),
    tag('h3','See the flight'),
    tag('p','Drag or use the arrow keys to look. Scroll or use + and − to zoom. V changes camera. R resets the view. F2 freezes time for a photo. F3 starts and stops a recording. U hides the display. M mutes. Escape goes back.'),
    tag('h3','Reconstruction'),
    tag('p',pad?'ISRO’s 2018 test used automatic sequencing. Current Science, January 2021, reports a peak near 3 km and two 31 m main parachutes.':
      'The Department of Space 2023–24 annual report describes escape at about 12 km and Mach 1.2. The TV-D1 mission brochure places the capsule release later, near 17 km.'),
    tag('p','In this game you choose the commands. Pitch response, wind, motor curves, colours and the limits for safe release are estimates. Air load shows dynamic pressure. Speed is relative to the rotating Earth. Climb is positive upward. Range is horizontal from the stand.')
  )
}
function advice(s:State){
  if(s.log.some(m=>m.name==='canopy lost'))return 'Opening loads tore the chutes. Wait for less air load before separating and for the main chute cue on descent.'
  if(!s.abortOK)return 'Reach Mach 1.2 between 11.65 and 12.8 km on the way up. Reset trim with G for the standard turn.'
  if(!s.releaseOK)return 'Separate near the peak of the arc. Watch the climb rate and let the air load fall first.'
  if(!s.mainOK)return 'Open the mains on descent between '+(s.year===2018?'1,870':'2,470')+' and 700 m.'
  if(s.phase==='impact')return 'Open the mains earlier in the window to give them time to slow you down.'
  if(!s.inWater||!s.clear)return 'The capsule needs to reach the bay. Try a wind blowing to the east.'
  return 'All release windows met. The capsule reached the bay at a safe descent rate.'
}
export function report(s:State){
  if(ended(s))contents.append(tag('p',advice(s)))
  else contents.append(tag('p',waiting(s)))
  contents.append(tag('h3','Your flight · '+label(s.year)),tag('p','Peak '+distance(s.maxHeight)+' · Highest air load '+pressure(s.maxQ)+' · Peak '+s.maxLoad.toFixed(1)+' g'))
  const list=tag('ol')
  for(const mark of s.log){
    const line=tag('li','','event')
    const contact=ended(s)&&mark===s.log.at(-1)
    line.append(tag('time','+'+(contact?s.time:mark.tick*.05).toFixed(2)+' s'),
      tag('strong',mark.name+(mark.ok?'':' · review'),mark.ok?'':'caution'),
      tag('span',distance(mark.height)+' · '+velocity(mark.vertical)+' vertical · '+pressure(mark.pressure)))
    list.append(line)
  }
  contents.append(list)
  if(ended(s))contents.append(tag('p','Contact '+distance(s.range)+' from the pad · '+velocity(-s.vertical)+' down'+(s.nearShore?' · Shoreline approximate':'')))
  contents.append(tag('h3','Historical context'),tag('p',s.year===2018?
    'In the 2018 test the capsule reached about 3 km. The published flight sequence gives main deployment at 1,870 m and water contact after about 264 s.':
    'In 2023, ISRO demonstrated escape around Mach 1.2 at about 12 km. The planned splashdown time was about 532 s.'))
}
