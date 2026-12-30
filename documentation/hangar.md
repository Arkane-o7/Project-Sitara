# Build your own rocket
[Build from individual parts](airframe.md) from the title screen or use **Quick setup** for the stage editor described below.

Try [Rewind ascent](ascent-replay.md) in a solo Flight log to keep a loss and retry an earlier decision.

Try [Aarambh](aarambh.md) to compare core ignition times or start the liquid engines yourself while the boosters burn.

Try [Fly by hand](handflight.md) for a paused start, manual steering, stage release and a cutoff you command. Press **C** to go to your next decision or fly continuously with **Space**.


[Launch the workshop](http://127.0.0.1:4185/hangar.html) · [WebGL 2 Low](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low)

From the project root run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force` for the local development build. Choose Build rocket from the flight home. Each launch is an uncrewed test. The [other flight](entry-piloting.md) is a separately simulated fictional Gaganyaan rehearsal.

## Dock spacecraft from separate launches

Choose [Dock two flights](sangam.md) to carry one satellite per rocket. [Meet a spacecraft](setu.md) lets you fly a wider range of orbital transfers. [Dock satellites](saathi.md) carries both satellites on one launch.

## Come home

Choose [Sagar 01](sagar.md). Brake in orbit, separate your payload and fly the capsule through reentry. Aim for a stable splashdown. Retry from orbit in a solo flight.

## Land on the Moon

Try [Indu 01](indu.md). Fit the lander, fly to the Moon, brake and select **Land**. Preview a site, steer at 150 m, take a photo and compare another attempt.

## Orbit the Moon

For [Chandra 01](chandra.md), start with the evening survey rocket. Use 100× to reach orbit and N for the Moon planner. The trajectory, pass height and remaining fuel come from your flight. Try Approach before braking to see the highlands in sunlight.

## Try a flight

1. Leave Aaroh 01 selected. Pick **Make orbit** and **Launch**. The two solid boosters and liquid engines fire together. **V** switches from the vehicle to a distant tracking camera. Listen for the delay. **V** again looks down the hull.
2. Tap **W** to tip the rocket toward the horizon. **S** raises the nose. **A/D** change heading. **Q/E** roll. **G** hands steering back to guidance. **[** and **]** change the liquid throttle. Solids keep firing until exhausted.
3. Switch off automatic staging. Use **3** for 20×. At booster burnout use **Enter** to release the pair. Wait for the first liquid tank to empty before another **Enter**. Releasing it early costs you fuel. Switch automatic staging on again whenever you want.
4. Press **4**. The white marker is the vehicle. The blue and green markers are the high and low points when above ground. Each new position and velocity defines a new two-body forecast. The line stops at Earth's surface. A negative low point means a ballistic return. The map omits future thrust, drag and oblateness.
5. **Space** pauses. **F2** freezes your view and opens the lens. Drag, zoom and save a PNG. **F2** returns to flight. **F3** starts or stops an in-flight video with the stereo mix when available. Captions and buttons stay out of the files. Recording ends at 128 MB, on leaving the page or at loss of the vehicle. Finish a recording before leaving the page.
6. Open **Flight log**. Retry starts a new record. Back to hangar keeps the previous one. Open **My rockets** to resume a flight, load a saved design or start from a different example. A restored flight is paused. Use the same browser, profile and port.

## Review ascent

In the development build after Web 42 press **4**. The blue trace follows the inertial positions you already flew. Blue dots mark separations. The orange curve forecasts the orbit if thrust stops. Use **Flight log → Review ascent**. Pick a channel, then move the slider or use arrow keys. **Next separation** jumps to each recorded release. On the pitch chart the orange dashes show your request and blue shows the actual pointing.

The core records one sample every two seconds through minute four, then every ten seconds through minute thirty. It also records the state just after a stage drops and includes the latest position on request. This is an ascent record. It ends before a separate planetary or descent integrator takes over. The slider uses exact observations without interpolated telemetry. Reading it leaves the flight untouched. Peak values in the report use every integration step.

Run `python3 tests/ascent_trace.py --wasm build/wasm/pilot.mjs`. In web set BASE and ART, then use `ONLY=gl,gpu,small,short node --experimental-strip-types test/ascent-trace.mjs`. Check the graph, flight after closing it, restore and retry.

## Change orbit

In the 4185 build choose **Raise the orbit** and launch Aaroh 01. Select 100× and leave guidance and automatic staging on. Guidance cuts power and returns to 1× at insertion. Press **P** or choose **Change orbit**.

1. **Raise** aims for a forward burn near the low point. Read the current orange line and the dashed green forecast. White marks your position and mint marks the predicted cutoff. **Fly now** runs every step to cutoff and pauses. Close the panel instead to discard the forecast.
2. Press **P** again. **Round** estimates how much speed to add near the new high point. Compare both apses. **Watch burn** returns to flight at 1×. For a wait longer than one minute, the simulator runs ahead to 12 seconds before ignition. Use **X** to stop early. Once the low point clears 400 km, you have met this mission's goal.
3. **Lower** slows you down. If the path enters the atmosphere you may lose the vehicle. Use the four fields to set the earliest firing time and signed changes along the horizontal direction of travel, away from Earth or perpendicular to the orbit. You can also use manual steering and throttle after cutoff.

Presets use a two-body estimate. For long transfers beyond the two-hour input limit the suggested delay is zero. Check the actual [finite-burn preview](../research/workshop.md#finite-burns) before committing. The map draws the osculating conic at cutoff. The active stage supplies all thrust and fuel. Earlier trial designs and the rehearsal remain separate.

## Share a mission clock
For a guided two-launch exercise, choose [Meet a spacecraft](setu.md). The new mission shares a clock automatically. You can also fly any eligible pair from **Fleet → Meet**.


1. Open **Fleet** in the hangar, then **Launch with fleet**. Launch Aaroh 01 and leave it in orbit. Ordinary solo flights and the crew rehearsal stay on separate clocks.
2. Open **Flight log → Back to hangar**. In **My rockets** choose Pragati 01. Its launch starts at the programme time, even between whole seconds. Your first craft will keep moving while you fly the second. The hangar itself holds time.
3. **4** opens the map. Violet marks another flying vehicle when above the limb. **L** opens the roster with the distance and whether it is opening or closing. Select **Fly** to take control at the same instant. **Space** resumes. The old craft keeps its last commands, including burns. It can run out of fuel or break up in the background.
4. To try a separate design choose **Switch to solo** in the hangar's Fleet menu. To go back, open Fleet and pick a spacecraft. The programme journal remains in this browser profile at this site. On reload the worker replays the accepted commands and verifies the resulting roster. Long histories can take time.

`python3 tests/programme.py --wasm build/wasm/pilot.mjs` compares the two [simulation clients](../research/workshop.md#a-common-mission-clock). Run `ONLY=gl,gpu,small,short node --experimental-strip-types test/programme.mjs` in web against the development server. The browser flight switches from Pragati to Aaroh, burns, restores both after reload, flies solo and returns to the unchanged fleet.

## Dock a pair

In the hangar choose **Dock satellites** to fit the pair on your design, or open **My rockets → Saathi 01**. Fly to orbit and choose **Deploy twins**. Watch from outside as the two shell halves leave. Switch to **20×** to reach the 15 m hold.

- **V** visits target B. Press **V** again to see it from chaser A. **4** shows the carrier's orbit.
- **Enter** guides A to B. **H** interrupts to brake and hold. Use **W/S** to close and back away, **A/D** to slide and **Q/E** to move up and down. Each tap applies a short impulse. Tap the opposite key to brake. Keep the two target offsets near zero. Aim for 10 mm/s when the ports meet. A fast strike can damage the mechanism.
- At capture the two rings draw together over four seconds. **A → B** and **B → A** transfer charge. **Stop** isolates both buses. **Undock** opens the link and eases apart. Open Flight log for the measured contact speed, energy delivered and fuel left.

The [Saathi review](saathi.md) covers what the hardware and contact tests establish. This is an exercise for a pair released together. Other spacecraft in your fleet cannot use these ports.

## Take a spacewalk

[Restore the array](spacewalk.md) with **My rockets → Vihari 01**. Enter opens the airlock in orbit. Tap W to push off. Press H to brake. Enter guides you to the panel and reconnects the array when you are in reach. Bring the operator back to the hatch and board to finish.

## Change the design

Select a part directly on the rocket or from the stage list. Drag to reorder stages or use the arrows. The list follows the rocket from top to bottom, with stage 1 firing first. Add an upper stage, change the tank and engine family, choose one to four engines and vary the fuel load. Try removing both boosters and using just one engine on the bottom stage. The launch interlock will explain what to fix. Undo restores the previous design. **My rockets** stores named designs. Reusing a name updates that slot.

Choose one of thirteen goals, seven payloads, zero to two symmetric pairs of solid boosters and up to six axial stages. The declared launch time changes the physical site position, light, cloud motion and wind. The simulation, estimates and exclusions are detailed in [Workshop dynamics](../research/workshop.md). Custom stacks use original launch hardware, with new interstages and payload envelopes. Multiple-engine installations, fairings and the design table are fictional. The model lacks full mating and collision checks.

## What was tested

Run `python3 tests/workshop.py --wasm build/wasm/pilot.mjs` with both pilot targets built. After preparing the web inputs, run the browser checks from web using Node 22 and the server on port 4185. Set ART to a fresh evidence directory on each run.

- `node --experimental-strip-types test/workshop.mjs` flies the stack, checks launch refusal, picks the actual fairing in 3D, saves a clean PNG, opens the map and checks full state equality after reloading and replaying the command journal. Use `ONLY=small,phone,wide,tablet,gl,gpu` for all six checked sizes.
- `node --experimental-strip-types test/workshop-orbit.mjs` covers the forecast, cost refusal, rapid reopening, round orbit, a watched turn, interruption and complete state recovery. Set `ONLY=small,short,phone,gl,gpu,mid,tablet,wide` to check layout.
- `node --experimental-strip-types test/workshop-control.mjs` tests a 100 km objective followed by a breakup, retry, a changed stage order, manual release and engine cut-off and restart.
- `node --experimental-strip-types test/workshop-live.mjs` runs a live take with input, camera changes and the atmosphere microphone. Decode both files using `python3 tests/workshop_movie.py PATH/gl-flight.webm PATH/gpu-flight.webm` from the project root.

The local evidence lives in artifacts/verify/yard10-workshop-live, yard11-workshop and yard12-workshop-control. Before the portrait fix in yard09-workshop, the panel obscured the rocket. The repeated runs also validate a direct tap on the exposed nose. Two live 1280 × 720 WebM recordings had nonzero sound and moving frames. FFmpeg independently measured last packet timestamp differences of 8 ms and 29 ms. This checks a short live recording, without certifying frame-locked export. Web 33 contains construction and launch. Orbital controls and Fleet require the newer build.

## Current limits

Programme flights share one journal. Separate solo launches keep individual journals. Fleet vehicles have independent dynamics, without mutual collisions or launch turnaround yet. Reload depends on compatible simulation inputs. Photo and live capture are separate from the rehearsal's offline export. Vehicle breakup ends the flight without a fracture animation. No autonomous payload deployment or orbital encounter is implied by reaching a goal. Phone checks use emulated touch and screen sizes on this Mac. No other machine or native workshop is certified here.
