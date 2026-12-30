import {action,clock,contents,distance,row,tag,tell} from './elements'
import type {Archive,Mission} from './programme'
import {missions} from './programme'
import {designs,type Design} from './vehicle'
import {examples,blueprintFiles} from './blueprint'
import type {Catalogue} from './airframe'
import type {Plate} from './rocket-plate'
import {rocketShelf,type Choice} from './rocket-shelf'

export function library(archive:Archive,d:Design|null,open:(d:Design)=>void,resume:(r:Mission)=>void,catalogue:Catalogue,plate:Plate){
  let close:(()=>void)|undefined
  function refresh(){
    close?.()
    close=display(archive,d,open,resume,catalogue,plate,refresh)
  }
  refresh()
  return ()=>close?.()
}

function display(archive:Archive,d:Design|null,open:(d:Design)=>void,resume:(r:Mission)=>void,catalogue:Catalogue,plate:Plate,refresh:()=>void){
  const picks:Choice[]=[]
  const p=archive.data
  contents.replaceChildren()
  contents.append(tag('p','Save here or export a rocket to fly in another build. Flight history stays in this browser.'))
  const store=action(d?'Save “'+d.name+'”':'Finish assembly to save',()=>{
    if(!d)return
    archive.store(d)
    refresh()
    const confirmation=contents.querySelector('#libraryMessage')
    if(confirmation)confirmation.textContent=archive.problem||d.name+' saved on this device.'
    else tell(archive.problem||'Rocket saved.')
  },'bright')
  store.disabled=!d
  const history=tag('a','Fly historical tests ↗')
  history.href='/history.html'+location.search
  const saveRow=row(store,history)
  saveRow.id='rocketActions'
  contents.append(saveRow)
  function takeCopy(design:Design){
    const used=new Set(p.craft.map(t=>t.name))
    if(d)used.add(d.name)
    let name=design.name,n=2
    while(used.has(name)){
      const suffix=' '+n++
      name=design.name.slice(0,32-suffix.length)+suffix
    }
    p.goal=3
    open({...design,name})
  }
  blueprintFiles(d,catalogue,takeCopy)
  const records=tag('h3','Flight history')
  records.id='flightRecords'
  records.tabIndex=-1
  if(p.runs.length){
    const jump=action('Flight history',()=>{
      records.focus({preventScroll:true})
      records.scrollIntoView({block:'start'})
    })
    jump.id='flightHistory'
    jump.append(tag('small',p.runs.length+' '+(p.runs.length===1?'launch':'launches')))
    contents.append(row(jump))
  }
  if(p.craft.length){
    contents.append(tag('h3','Saved designs'))
    for(const design of p.craft){
      const restore=action(design.name,()=>open(design))
      restore.append(tag('small',design.stages.length+' stage'+(design.stages.length===1?'':'s')))
      contents.append(row(restore))
      picks.push({button:restore,ship:design,group:'Saved'})
    }
  }
  contents.append(tag('h3','Editable rockets'))
  for(const {key,caption,ship} of examples(catalogue)){
    const use=action(ship.name,()=>takeCopy(ship))
    use.id='example-'+key
    use.append(tag('small',caption))
    contents.append(row(use))
    picks.push({button:use,ship,group:'Examples'})
  }
  contents.append(tag('h3','Mission starters'))
  const descriptions=['Survey · orbit','One stage · suborbital','Capsule · orbit','Heavy lift · lab','Twin satellites · dock','Evening · Moon','Spacewalk · repair a lab','Survey probe · Mars','Moon lander · touchdown','Capsule · return to Earth','Docking · two launches','Core start · T+111 s']
  for(const [index,design] of designs.entries()){
    const goal=[1,0,1,2,5,6,7,8,9,10,12,1][index]
    const use=action(design.name,()=>{
      p.goal=goal
      open(design)
    })
    use.append(tag('small',descriptions[index]))
    picks.push({button:use,ship:design,group:'Missions',mission:missions[goal].title})
    contents.append(row(use))
  }
  if(p.runs.length){
    contents.append(records)
    const numbers=new Map(p.runs.map((run,i)=>[run.id,p.runs.length-i]))
    for(const run of p.runs){
      const replay=action(run.ship.name,()=>{p.goal=run.goal;open(run.ship)})
      replay.append(tag('small','Flight '+numbers.get(run.id)+' · '+distance(run.maxHeight)))
      const choose=row(replay)
      if(run.phase==='flying')choose.append(action('Resume',()=>resume(run)))
      if(run.phase==='recovered'&&!run.slot)choose.append(action('View splash',()=>resume(run)))
      if(run.phase==='landed'&&!run.slot)choose.append(action('View site',()=>resume(run)))
      if((run.phase==='breakup'||run.phase==='impact')&&!run.slot&&run.tick)
        choose.append(action('Review loss',()=>resume(run)))
      const parent=run.branch&&numbers.get(run.branch.parent)
      const from=run.branch?'From '+(parent?'flight '+parent:'earlier flight')+' · T+'+clock(run.branch.tick*.05):''
      const result=(run.winner?'Goal met · ':'')+missions[run.goal].title+
        ' · '+(run.phase==='flying'?'In flight':run.phase)+' · '+new Date(run.started).toLocaleDateString()
      const caption=tag('p')
      if(from)caption.append(tag('strong',from),tag('br'))
      caption.append(result)
      contents.append(choose,caption)
      picks.push({button:replay,ship:run.ship,group:'Flights',note:caption,mission:missions[run.goal].title})
    }
  }
  if(matchMedia('(min-width:1000px) and (min-height:600px)').matches)return rocketShelf(picks,plate)
}

export function manual(flying:boolean,twins=false,lunar=false,walking=false,planet=false,landing=false,capsule=false,pilot=false){
  const tips=capsule?[
    ['Reentry','N pauses at the next event. Space resumes. Use 1× or 5× at deployment. V cycles through the views.'],
    ['Bank','A and D steer in 15° steps. G brings the lift back up. A large bank can shorten your flight and increase the load.'],
    ['Parachutes','Auto opens two drogues near 7 km and three mains near 2.5 km. For manual opening toggle Auto and press Enter for each set. Wait until the drogues slow you below 65 m/s before the mains.'],
    ['Splashdown','Aim for water at 11 m/s or less. F2 opens photo mode. In solo flight, use Flight log to retry from orbit.']
  ]:landing?[
    ['Descend','N pauses at each step. Space flies in real time. The last step ends at contact. Watch the clearance under the feet, vertical speed and sideways drift.'],
    ['Pick your spot','At 150 m use Steer. Tap W/S for forward or back and A/D to move sideways. Hold height with H, rise with Q, sink with E. The command stays active until changed. G resumes automatic descent.'],
    ['Direct flight','Switch to Direct or use [ and ] for thrust. W/S and A/D change tilt. Each tap adds 3°. X cuts power. Watch for delayed response. G returns to guidance.'],
    ['Soft touchdown','Descend below 2 m/s and drift at most 0.5 m/s. Keep tilt within 7° and terrain slope within 12°. Look for the slope under your feet before landing.'],
    ['See the Moon','V cycles cameras. Drag or use arrow keys to frame the shot. F2 freezes the view. F3 records. Indu is a fictional vehicle. Small rocks and dust are visual detail.']
  ]:walking?[
    ['Move in short pulses','W moves up toward the nose, S toward the engines. A and D move sideways. Q pushes out, E moves in. Tap the opposite direction to slow down or press H to brake.'],
    ['Find the panel','Enter guides you to the amber socket. A manual pulse takes over. Within 18 cm and slower than 6.5 cm/s, press Enter to reconnect the array. The panels unfold in sunlight or shade. Only sunlight generates power.'],
    ['Get home','Press Enter to guide back and Enter again to board. Reel in uses the tether even with no gas. Boarding early ends this attempt. A hard strike triggers retrieval.'],
    ['Look around','V cycles Follow, Suit, Helmet and Map. F2 pauses for a picture. F3 records. 1 flies at normal speed, 2 at 5×. Space pauses and resumes.'],
    ['Training equipment','The lab, suit and task are fictional. The airlock and suit orientation are assisted. The gas and tether forces come from the simulation.']
  ]:planet?[
    ['Aiming','On the last stage in a low parking orbit choose Fly to Mars. Travel time and pass height change the burn. Fine adjustments in mm/s can move the path by thousands of kilometres.'],
    ['Coasting','Halfway pauses on the crossing. Approach stops one hour before the forecast pass. Braking point allows for the turn and burn. Space stops a coast.'],
    ['Correction','Choose Correct on the crossing to adjust pass height and rotate the encounter. The jets consume probe fuel. An interrupted burn gives you a new forecast.'],
    ['Arrival','Choose Brake at the braking point. Inspect the new high and low points. Brake now runs to cutoff. Watch burn lets you stop with X. Fly past skips braking.'],
    ['Orbit','The probe needs a closed orbit above 125 km. Atmospheric entry ends this flight. V changes view. Use 4 for the map, F2 for a photo and F3 to record.'],
    ['On board','Commands act on the probe. Signal time is the one-way light time to Earth. This is a fictional solo mission.']
  ]:lunar?[
    ['Landing','With a Moon lander aboard, brake to enter lunar orbit. Land previews the site. Change the planned low point to shift the touchdown location.'],
    ['Coast to the Moon','Halfway and Closest pass advance the actual flight. Both pause. A second craft in the fleet also advances. The predicted pass comes from your last departure burn.'],
    ['Slow down','At the pass choose Brake. A short burn can leave you on a flyby. Too much braking can bring the low point below the ground. Check the map and choose a speed before firing. X stops a burn in progress.'],
    ['Look outside','V switches between Follow, Moon, Onboard and Orbit map. Drag to aim. F2 takes photos and F3 records. Space resumes. In orbit, One orbit advances by the current period.'],
    ['Fictional mission','The upper stage can restart after several days. Surface contact uses the mean lunar radius. Terrain, fuel boiloff and thermal effects do not alter the result.']
  ]:twins?[
    ['Two launches','After a paired release, N advances to the next distance or hold. H brakes and holds at your current gap. Enter begins the final approach. Space lets you watch at normal speed.'],
    ['Fly chaser A','V twice puts you on board. Look at target B. W closes and S backs away. A and D slide left and right. Q and E move up and down. Each tap gives a short impulse. Use the opposite key to brake.'],
    ['Meet the port','H holds position and lines up. Enter guides the approach. For manual capture, reduce closing speed to 10 mm/s and keep the side error under 40 mm. A fast strike damages the port.'],
    ['After capture','A → B supplies the target from your chaser. B → A reverses flow. Stop isolates both buses. Undock releases the springs and backs away.'],
    ['Change the view','V changes camera. 4 shows the carrier orbit. Drag or use arrow keys to reframe. F2 freezes a photo and F3 records live flight. Space pauses. 1, 2 and 3 select 1×, 5× and 20×.'],
    ['Saathi exercise','This fictional pair draws on ISRO’s SpaDeX mission. Each satellite starts at 220 kg. Port tolerances, battery size and control authority are estimates.']
  ]:pilot?[
    ['Launch and stage','Space launches or resumes. Press P to pause. When boosters run out, Space drops them. On a liquid stage, Space can drop unused fuel too. I starts a delayed core.'],
    ['Steering','W/S pitch, A/D yaw and Q/E roll in the rocket’s frame. Roll changes which way you tip. Tap briefly or press F for fine adjustments. G delegates steering. Stage assistance is separate.'],
    ['Power','Shift raises the throttle. Ctrl lowers it. You can also use [ and ], or grab the slider. X cuts liquid power. Z commands full power. The solid fuel burns until exhausted.'],
    ['Attitude','T toggles stability hold. With hold off, releasing the keys leaves the rocket spinning. R switches reaction jets, which use fuel even with the engine off. A lone engine needs those jets to roll.'],
    ['Orbit','M or 4 shows the map. Aim for a low point above 150 km, cut power with X and press O to plan a burn. Watch both ends of the orbit. A negative low point intersects Earth.'],
    ['Time and cameras','1, 2 and 3 select 1×, 5× and 20×. V cycles cameras. C switches to the mount. F2 opens photos. F3 records your flight. U toggles sound.'],
    ['Try again','Open Flight log. In solo flight choose Rewind ascent, pick an earlier tick and fly a new attempt. The first flight stays in My rockets.']
  ]:flying?[
    ['Steer your rocket','W lowers the nose and S raises it. A and D turn. Hold Q or E to roll. Steering takes over from guidance. Select Guidance to hand control back.'],
    ['Fly by hand','C runs to a decision and pauses. R sets the suggested pitch once. W and S set it yourself. Enter releases the spent boosters or stage. Use X to cut liquid power once the low point clears 150 km. Space resumes real time.'],
    ['Read the dial','White wings mark your nose. The orange diamond marks commanded pitch and heading. The mint ring follows surface velocity, switching to orbital velocity at 100 km. A rim arrow points behind. Heading is undefined when pointing straight up or down.'],
    ['Core start','I lights the liquid engines ahead of the timer, or on demand in pilot mode. The lever sets requested power. For a pilot start, time pauses at 111 s. Use I and resume, or fly on with the core off.'],
    ['Change power','Use the liquid throttle or [ and ]. Solid boosters burn until empty. Enter releases a stage. A discarded tank takes its remaining fuel with it.'],
    ['Read the orbit','4 opens the map. White is your craft. The blue trail shows your first thirty minutes in inertial space. The orange curve forecasts an unpowered coast. Blue and green mark the high and low points. A negative low point means the path goes inside Earth.'],
    ['Change orbit','Coast above 100 km. P forecasts a burn in the current stage. Raise lifts the far side, Round lifts the low point, and Lower can put you back into the atmosphere. Fly now advances the simulation to cutoff. Watch skips waits over a minute until 12 seconds before ignition. X stops the manoeuvre.'],
    ['Change time','Space pauses. 1, 2 and 3 select 1×, 5× and 20×. Choose 100× in the time menu. Accelerated time suspends sound.'],
    ['Go outside','Launch Vihari 01 from My rockets. In orbit choose Spacewalk. Enter guides you to the service panel. H brakes.'],
    ['Land on the Moon','Launch Indu 01, fly to the Moon and brake to enter orbit. Land forecasts the slope, speed and fuel remaining.'],
    ['Visit Mars','Try Lohit 01 in My rockets. Fly to Mars opens a departure forecast in low Earth orbit. This long trip uses a solo clock.'],
    ['Visit the Moon','Start Chandra 01 or choose Orbit the Moon. Fly to Moon opens a forecast in parking orbit. Choose a pass height and see how small speed corrections change it. N opens the plan.'],
    ['Dock a pair','Launch the Twin satellites to an orbit with a low point of 150 km or higher. Deploy separates both satellites from the carrier. Press ? again for chaser controls.'],
    ['Rendezvous','L opens Fleet. Meet plots two burns. N goes to each manoeuvre. X stops the transfer. Both rockets keep their new orbits.'],
    ['Fly a fleet','From the hangar choose Fleet, then Launch with fleet. Press L during a programme flight to switch spacecraft. Both keep flying when you resume. Solo practice has its own clock.'],
    ['Film a flight','V changes camera. Drag to reframe and scroll to zoom. F2 freezes a photo and F3 records the view at live speed. M mutes the game.'],
    ['Rewind ascent','In a solo Flight log, choose Rewind ascent. Slide to the time you want and select Fly from here. This creates a separate attempt. Both flights stay under My rockets.'],
    ['Try again','Open Flight log to review or change your design. The workshop keeps the command record of each launch.']
  ]:[
    ['Build from parts','Drag a Survey probe into the hall, an L22 tank below it and a Pravah 85 under the tank. Release when the hardware turns green. You can also select a part once to install it. On touchscreens drag the icon and swipe the name to scroll.'],
    ['Move hardware','Drag a component on the rocket or in Assembly. Hold Alt to copy. Drag a stage heading, or hold Shift on a part to move the stage. Drop back into Parts to remove it. Esc cancels. Ctrl or Cmd + Z undoes. Add Shift to redo.'],
    ['Change your view','Drag the background or use the right mouse button to orbit. Scroll to zoom. Middle drag, Shift with the wheel or Page Up and Page Down move along the rocket. Select a part and press F or choose Focus. Home or Fit resets the camera.'],
    ['Add another stage','Select the engine above the new stage. Fit a separator, tank and motor. Click a stage title to move it. Boosters and fins fit in symmetrical sets. Choose Quick setup for the stage editor.'],
    ['1. Choose a goal','Try the supplied two-stage rocket for orbit, or pick Udaan under My rockets for a shorter flight. Your tests are uncrewed.'],
    ['2. Make it yours','Select a stage on the rocket or the list. Change its fuel or number of engines. Drag stages to reorder them, or use the arrow buttons. The bottom stage fires first.'],
    ['3. Check lift','Thrust / weight must exceed 1 to lift off. More fuel can make a rocket too heavy. A light payload helps both lift and range. Ideal Δv estimates a speed change before gravity and drag losses.'],
    ['Choose when to start','With solid boosters fitted, open Stage 1 or the boosters. Compare starts flies copies of your rocket without advancing the fleet. Choose a time or start the core yourself with I.'],
    ['4. Launch','Fly by hand pauses with steering and staging in your hands. On a parts rocket use Space to launch and stage, P to pause and T to toggle stability. In Quick setup C advances to your next decision. Launch starts with both assists. Use W and S to take over. Press ? for flight controls and 4 for the orbit map.'],
    ['Spacewalk','Choose Vihari 01 for a lab mission. In orbit open the airlock, restore the array and bring the operator back.'],
    ['Return to Earth','Sagar 01 carries a return capsule. In orbit choose Return, plan a burn over water and separate. N advances through reentry.'],
    ['Lunar landing','Indu 01 carries an uncrewed lander. Brake at the Moon and choose Land. Fly each phase with N. At 150 m you can steer to another site.'],
    ['Orbit Mars','Choose Lohit 01. Launch solo, use 100× to park above Earth and select Fly to Mars. Depart, go to Braking point and brake to stay.'],
    ['Orbit the Moon','Choose Chandra 01 in My rockets for an evening launch with a light survey probe. Coast to Earth orbit on guidance, then plan a lunar pass and brake.'],
    ['Meet in orbit','Choose Dock satellites to fit a pair on your rocket. Launch to orbit, deploy and guide the two ports together. My rockets includes Saathi 01, a ready-to-fly example.'],
    ['Dock two flights','Launch a docking satellite on each rocket. Choose Meet and aim 225 m behind the first flight. N advances to the next event. Enter aligns the rockets, then releases the satellites.'],
    ['Meet a spacecraft','Choose this mission and launch Aaroh 01 twice. In orbit, select Fleet and Meet. You choose the time and distance.'],
    ['More than one craft','Open Fleet to launch several rockets on a shared clock. A second launch starts where the first left off. Solo flights wait for you to return.'],
    ['Fictional hardware','Modular variants, payloads and load limits are estimates. The Gaganyaan rehearsal has its own vehicle, crew and recovery systems.']
  ]
  for(const [head,copy] of tips)contents.append(tag('h3',head),tag('p',copy))
}
