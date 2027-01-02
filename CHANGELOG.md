# Sitara changelog

## Unreleased

- Fixed first-click audio activation and added ambient sound in the menu, hangar and First flight standby. Added workshop cues for docking, repair, main parachutes and touchdown. The game keeps interface sounds while the flight mixer reconnects.

- Added original countdown, hold, staging, button, assembly and camera sounds. The desktop speaker icon toggles sound, **F7** offers a test cue and separate interface volume, and pad ventilation is easier to hear.

- The shared website now opens the full game. First Signal remains available at /signal.html.

- Desktop First flight now keeps countdown and pad escape together in a small bottom strip. Slimmer toolbars, grouped flight options and a collapsible steering pad leave more of the vehicle visible. Touch steering remains available.

- First Signal shows the escape tower leaving after booster separation. The shot runs at real time and uses the simulated release time and altitude.

- Corrected the भा in भारत on both boosters. The full word uses filled, curved lettering at both graphics levels.

- SITARA and First Signal now open on [The handoff](documentation/first-signal.md#opening-studies), previously scene 5. The scene picker and other compositions are gone. Pause and reduced motion still work.

- Search saved rockets, examples, missions and flight history in **My rockets**. Inspect the actual design from four angles and compare launch mass, thrust and ideal Δv before opening it. The separate flight action preserves the original run.

- First flight and Quick launch have a desktop layout with a persistent attitude ball, speed frame switch, active fuel levels and a direct map button. The early chase view leaves room for the controls at normal zoom.

- The main menu accepts input before the simulator downloads. Escape backs out of a pending launch. A progress bar counts real flight resources, and interrupted transfers offer a retry.

- The desktop flight map now follows short arcs, separates the recorded trail from an estimated coast and fits a full orbit with live high and low markers. The control hints reflect the current input mode.

- The opening and hangar respond while flight scenery downloads. See the Earth and satellite reflected in the crew visors. A pending First Signal launch can be cancelled without advancing time.

- The [hangar](documentation/desktop-play.md#slow-connections) can assemble rockets before the launch site arrives. Cancel a pending launch, keep editing or retry a missing download with the same rocket.

- The [version log](https://sitara-first-signal.vercel.app/versions.html) links to a 74-second game film showing the builder, a fictional crew launch and a separate satellite deployment.

- [The desktop hangar](documentation/desktop-play.md#build-and-fly) has 47 illustrated parts, fuel and diameter hints, and separate hand and automatic launches. In flight, the throttle and stability switches flank the attitude ball. The [playable challenge](https://sitara-first-signal.vercel.app/) and full game are available from the same site.

- The [desktop opening](documentation/desktop-play.md) leads with four playable choices.

- The [standalone preview](documentation/challenge-package.md) preserves all seven elevation grids through lossless packing.

- [First Signal](documentation/first-signal.md) adds a three-shot flight challenge, real photo downloads, best score and a playable version log. The original missions and open sandbox remain available.

- [Four rocket sizes](documentation/construction.md#choose-a-size) bring small probes, satellite launchers, heavy cargo and mixed-diameter vehicles to the sandbox. Assemble 17 tanks, 12 engine models, 11 payloads, fins, rings and boosters. Edit five starter rockets and [move your designs](documentation/construction.md#move-a-design-between-builds) between builds.

- [Build rocket](documentation/construction.md) is first on the title screen. Pick up real 3D components, preview the attachment, drag stages, copy tanks with their fuel, undo a drop and frame selected hardware. Touchscreen users can drag the part icon.

- [Open construction](documentation/construction.md) begins in an empty, three-dimensional high bay. Explore the vehicle from either side and load a starter only when wanted. The return path preserves unfinished parts and flight saves.

- [Hand flight](documentation/airframe.md) in the parts bay now has body-relative pitch, yaw and roll, free spin, hold modes, propellant-consuming trim jets and a throttle ramp. Read the dial, switch speed reference, watch individual tanks and stage at burnout. Small screens have four touch panels.

- The [parts bay](documentation/airframe.md) opens from Build rocket. Click or drag tanks, engine clusters, separators, boosters, fins and payloads onto the vehicle. Undo a change or resume a draft. Propellant order, mass, thrust and fin moments affect the flight.

- [Rewind ascent](documentation/ascent-replay.md) lets a pilot seek to a past tick in a solo Hangar launch, inspect separation, keep a loss and save an alternative attempt. Closing the log immediately restores pilot keyboard focus.

- The [solo simulation](documentation/ascent-replay.md) can seek within a recorded ascent and return the controls for a new attempt from that moment.

- [Web 45 Aarambh](documentation/aarambh.md#web-45) lets players compare starts on their own design, edit a timer or fire with **I**. Compact Hangar views now frame the rocket above the open editor. The offline guide adds ignition and two-flight docking.

- The [Hangar simulation](research/ignition.md) can delay liquid ignition, let the pilot start it and compare alternative timings without advancing the fleet.

- [Web 44 Sangam](documentation/sangam.md#web-44) packages two-flight docking and the revised sensor camera. The local archive passed the offline browser suite.

- In the [development Hangar](documentation/sangam.md), build two launchers with docking satellites, meet, release, pilot an approach, share power and undock. The camera follows each launch and the flight journal restores both.

- The [Sangam flight core](research/sangam.md) can release one satellite from each of two rockets, settle at 15 m, rendezvous and dock or damage the ports. Both launchers stay on the fleet clock.

- [Web 43 Setu](documentation/setu.md#web-43) packages the two-launch mission, formation shots and ascent graph for local play. The [archive checks](documentation/setu.md#offline-results) passed on both renderers.

- The [formation camera](documentation/setu.md#formation-camera) shows both independently launched rockets with their actual remaining stages and attitudes. Press **5** to switch ends while recording.

- In the development Hangar, fly [Meet a spacecraft](documentation/setu.md). Launch twice, compare coast times and fuel, switch vehicles, interrupt a burn or follow both rockets through arrival. The roster checks the actual match after a reload.

- Added a [two-launch rendezvous solver](research/setu.md) to the flight core. It compares both vehicles at the arrival tick and preserves the actual fuel and orbit if a burn is cancelled.

- Use **Flight log → Review ascent** in the development Hangar to inspect the actual flight, including failed attempts. The map draws the sampled ascent separately from the predicted coast.
- [Web 42](documentation/play-42.md) packages manual piloting, stage timing, orbit cutoff and the attitude dial for local play. The extracted game passed both renderer paths, including a pilot taking it to orbit with 62 pitch adjustments.

- [Fly by hand](documentation/handflight.md) puts you in charge of pitch, heading, roll, throttle, stages and cutoff from ignition. A new attitude dial shows pointing and velocity. Advance to your next decision or fly continuously. Fixed a residual engine plume at the instant of burnout.

- [Web 41 Sagar](documentation/sagar.md#web-41) passed local extraction, offline launch, manual and assisted return, save, retry, video and adjacent flight checks. The annotated source tag is verified on GitHub.

- [Sagar 01](documentation/sagar.md) lets you bring a custom payload home. Compare land and sea passes, bank on entry, deploy the parachutes yourself, watch the floats inflate and retry from orbit.

- [Return capsule physics](research/sagar.md) now includes braking by the player's final stage, separation, lift and heating, manual or automatic parachutes, wave contact and uprighting.

- [Web 40 Indu](documentation/indu.md#web-40) passed local offline and flight checks on WebGPU and WebGL 2. The source tag is verified. The archive stays local.
- Inspect the predicted lunar site before release. A north-up map marks steep terrain. The revised landing view keeps controls clear of the gauges and shows shallow dust streaks near the surface.

- [Land Indu on the Moon](documentation/indu.md). Compare forecasts, release the lander, steer away from steep ground, control thrust and tilt, photograph the site and retry a solo approach.
- [Web 39 Lohit](documentation/lohit.md#web-39) passed extracted local flights on WebGL 2 and WebGPU. The local ZIP includes the Mars probe and its flight manual.
- High graphics uses a finer [Viking map](research/mars-flight.md#viking-colour-on-high) during the Mars approach. Both presets include cooler polar haze and terrain shading.
- [Rescue an unsafe Mars approach](documentation/lohit.md#save-a-flight). Change the pass height and angle, watch the trim jets, cut the burn or restore a partial adjustment. Orbit credit waits for cutoff. Both renderers now include measured variation in Mars radius.
- [Fly Lohit 01 to Mars](documentation/lohit.md). Build a survey launcher, set a departure, inspect the unfolding probe, time the braking burn, save and resume a Mars orbit or lose the probe to the atmosphere.

- The shared pilot now solves and flies a [fictional interplanetary probe mission](research/mars-flight.md). Launch plane, fuel, departure trims and braking commands determine the Mars encounter.

- [Web 38 Escape](documentation/history.md#web-38) is a local playable checkpoint with verified extraction, two guided historical recoveries and a free practice route.

- [Historical flights](documentation/history.md) adds two playable escape tests, pitch trim, wind choices, opening loads, individual saved attempts and earned flight notes. The test variants have their own hardware, canopies and viewpoints.

- The shared pilot now simulates the [2018 pad and 2023 in-flight escape demonstrators](research/historical-tests.md). Steering, wind and release timing affect the outcome.

- [Web 37 Vihari](documentation/spacewalk.md#web-37) adds the lab exercise and shared lunar coast improvements to the extracted local game.

- Fly [Vihari 01](documentation/spacewalk.md) outside the Anvesh lab, use jets or guidance to reach the breaker, restore the solar wing and get back inside. Take a clean photo or record a clip from the helmet.

- The [Anvesh workshop model](research/spacewalk.md) can release a lab fairing, translate and retrieve a suited operator and power a repaired array in sunlight.

- [Web 36 Chandra](documentation/chandra.md#web-36) packages the lunar mission alongside piloting, workshop construction, Fleet, docking, photo and live video modes. The locally extracted site passed its offline checks.

- [Chandra 01](documentation/chandra.md) adds a Moon mission to the workshop. Edit the departure, watch a burn, fly past mapped craters, brake into lunar orbit and reopen the same flight. The Moon camera supports clean photos and live recording.

- The shared workshop pilot can aim a powered departure at a moving Moon, miss or strike it, and brake into lunar orbit. The [numerical checks](research/lunar-flight.md) cover two rocket designs.

- [Web 35 Saathi](documentation/saathi.md#web-35) is a local offline checkpoint with orbital burns, Fleet, guided flight and docking. The earlier Daybreak and Hangar builds are preserved.

- Choose [Dock satellites](documentation/hangar.md#dock-a-pair) or Saathi 01 in My rockets. Fly the pair on the carrier's clock, look along the port from a moving camera, hold, dock, transfer power and release. Keep the whole exercise in a flight save.

- [Saathi](research/saathi.md) adds a twin satellite payload to the simulation. Guide an approach, fire translation jets, capture gently, exchange power and separate again.


- [Fleet](documentation/hangar.md#share-a-mission-clock) connects launches, compares the range and closing rate of spacecraft, marks other vehicles on the map and lets you take control without resetting time.

- [Daybreak Web 34c and Mac Daybreak-2](documentation/daybreak.md) are playable locally. Compare 29 moments from assembly to the recovery deck and follow the same simulated flight through two silent before-and-after films. Published the browser and Mac source tags. Long native returns still show frame stalls.

- The [programme simulation](research/workshop.md#a-common-mission-clock) keeps several launches moving together, including coasting, assisted steering and failures.

- [Change orbit](documentation/hangar.md#change-orbit) from the map. Adjust the timing, compare paths, watch a burn or interrupt it, and reopen the resulting flight. Added a two-burn objective.

- The [custom flight core](research/workshop.md#finite-burns) can forecast, arm, execute and interrupt finite burns. It uses the player's remaining fuel and actual attitude.

- Fixed a WebGPU depth mismatch during crew transfers and entry. The custom rocket camera now keeps the curved horizon in view during ascent and orbit. The cloud layer drifts east and north on the same scale as the crew flight.

- Close exterior views use 2 × 2 supersampling through 1080p on WebGPU High. Manual and film poses refresh their shadow maps even when several land in one display interval.

- [Web 33](documentation/web-33-hangar.md) brings the guided flight, latest orbital sunset and rocket workshop together in one local game. The offline test launches a custom vehicle before boarding the rehearsal.

- [Build and fly your own rocket](documentation/hangar.md). Change engines, tanks, stage order, propellant, payload and boosters. Try a mission, fly by hand, photograph separation, save video and resume earlier flights.

- Build and fly fictional modular rockets with the shared C++ pilot. [Simulation notes](research/workshop.md) cover fuel, pressure, assisted steering, stage releases and flight limits.

- [Daybreak](documentation/daybreak.md) adds lit three-pronged reinforcement to the shared flotation mesh. In the browser, aerated water disperses from the strike point and the receiving chairs shade the deck at their actual wheel positions.

- The automatic sunset shot now frames the lit end of the vehicle over the fading sky. Added blue atmospheric return on the hull and repeatable paired movie captures through crew transfer.

- Assembly shadows now follow the fixed structure. Display reflections track the three live panels on crew visors. Added dynamic duct illumination in the steam, directional cloud scattering, cloud reflections on open water and contact shading for close camera cuts.

- [Pilot the capsule through blackout](documentation/entry-piloting.md#from-the-cockpit). Operate the four switches beneath the screen, compare two predicted contacts, watch the measured angle follow your bank request and retry from your seat. The instrument stays in the picture when recording.

- Added a humidity layer that follows the lens between the relief mesh and satellite view, restored predawn vegetation in flight and stopped the pad lights shining through the sealed shroud on Unreal Low. Refresh the native planet with `SITARA_PLANET_ONLY=1 python3 tools/desktop.py --materials` after the editor build.

- Native camera branch · Draw the occupied couches in flight and add Shift+X for a wide lens, three portraits and two profiles. Mark the video cut, reset the sound receiver and recover the selected lens on replay exit. Verified all 25 cabin views per tier in the UE 5.9 editor. The working storage budget is now 150 GB including Unreal.

- First flight continues through orbit verification and recovery. Open Help for the current objective, resume with orbital readings or use Fast forward during coasts. The return panel highlights available recovery steps and keeps crew selection manual.

- [First flight](documentation/first-flight.md) adds a paused start, steering tips that follow actual inputs, a compact instrument panel, map and flight buttons and contextual Help. Keyboard settings put steering first. Clicking pause, steering mode or stage controls returns command keys to flight.

- [Gaganyaan capsule](documentation/capsule-cover.md) has a silver shoulder, paired fittings and a moving protective skirt. Fixed interference with the flotation bags and cover, gaps in Low wall bands and the cover's fabric-like reflection.

- [Transfer flight camera](documentation/transfer-view.md) follows the deployed arrays through insertion, adjusts to reflected light and leaves room for steering and Nav on small screens. Taking the stick keeps the spacecraft in the same place.

- [Web-32 Pointing](documentation/web-32-pointing.md) packages service steering, off-axis burn feedback, articulated handholds and faster launch preparation. The offline build passed a two-backend live burn, missed insertion, branch retry, manual staging and cabin window capture.

- [Steer the service burn](documentation/service-steering.md) in Assisted or Direct while choosing engine timing separately. The pitch, yaw and roll controls now fire fuel-limited jets during insertion. The cockpit shows the commanded and actual direction. The orbit readings and debrief flag substantial off-axis thrust. Rewind a miss to correct it. Fixed obstructed seat controls on short landscape screens.

- [First launch](documentation/first-input.md) can prepare the exterior on the title screen. A paused desk reload now prepares its live receiver and both crew angles for handover. The station warning clears when play resumes.

- The [orbital gloves](research/cabin.md#glove-shape-and-wrist-clearance) now have a fitted back and three sewn strips. Sleeve folds stay inside the blue wrist locks on Low and High. The grip checks cover each finger and the opposing thumb.

- [Orbital movement](documentation/m3-mobility.md#catch-the-rail) now turns the gloves toward the rail, opens them in flight and closes individual fingers at a catch. The shared pilot plants the wrists within reach of both outer grips.

- [Web-31 Cockpit](documentation/web-31-cockpit.md) brings the steering reference, manual staging and both timed burns to the local offline game. A live exercise now saves a photo and records the upper cutoff before the player takes command of insertion.

- [Reach orbit from the cockpit](documentation/cockpit.md#reach-orbit). Take over upper cutoff and service ignition and shutdown, or let guidance handle either burn. A missed attempt now offers rewind from your seat. The timing page and map share the same instrument logic.

- [Cockpit guidance](documentation/cockpit.md#fly-the-reference) puts the command, actual nose and next stage on the physical screen. Use 8 to change pages and Shift+Q to change seats while steering. The upper-stage controls leave space for the keys on a narrow display.

- Operate the [cockpit keys](documentation/cockpit.md) from the selected seat. You can secure a belt, seal the covers, hold a count, answer Crew systems, take flight control and stage. The first tracking feed now prepares before the simulation clock continues.

- Manual boarding now prepares the [turn into the seat](documentation/m1-ingress.md#keeping-the-turn-in-view) before starting it. The access arm, supervised pad and saved countdowns queue graphics work on supporting browsers.

- [Web-30 Drift](documentation/web-30-drift.md) adds the orbital crossing and revised boarding views to the offline game. The new ZIP option skips a second staging copy, verifies the archived files and includes updated keyboard instructions.

- The moving crew member now reaches toward the overhead rail. You can see your own sleeves from the helmet. Repositioned the stowage to open the view of Earth on both sides of the capsule.

- In the browser, [unbuckle in orbit](documentation/m3-mobility.md), push to the rail, catch, look out the window and return to the stick. Your save keeps the moving crew member and the mission clock together. Photo and video modes work during a crossing.

- **Fly HLVM3** shows pitch, yaw and roll controls while the game prepares the launch. The guide respects key swaps and touch. Both browser backends can prepare views in smaller batches before starting the flight clock.

- Slow graphics startup no longer consumes the beginning of a walk. New live views wait for their first presentation and ignore a stale frame timestamp.
- Manual boarding now clears the centre suit and turns towards your own panel. **T** looks over each seat’s headrest, so changing seats also changes the view through the hatch.

- [Web-29 Career](documentation/web-29-career.md) brings five connected astronaut exercises to the offline build. Hold a launch, board the capsule, abort, fly insertion and bring the crew home. Replay a failed attempt or compare first contact with the burn forecast.

- [Board the capsule](documentation/deck-performance.md#on-the-access-arm) without recompiling all visible materials on opening or sealing the hatch.

- Compare your [first contact](documentation/entry-piloting.md#flight-log) with the recovery zone and the forecast saved at ignition. **F6** shows the landing coordinates, time and speed. The last career exercise records both distances.

- [Recover the crew](documentation/deck-performance.md) with fewer lighting changes when the platform arrives. Opening the hatch no longer rebuilds every suit and deck shader on the tested routes.

- [Astronaut career](documentation/career.md) connects five optional exercises, from a countdown hold and manual boarding through escape, orbital insertion and three-person recovery. The shared pilot scores the flight. Debriefs, saved attempts, retry and earned qualifications live in a separate browser logbook. Fly HLVM3 and phase selection stay open.

- Dawn [cirrus](research/earth.md#dawn-cirrus) moves with the wind at its own height. The flight horizon keeps cloud detail with fewer thin stripes. Saved flights and optional camera exports use the same offsets.

- [Launch-site light](documentation/m2-groves.md#light-on-the-tree-line) follows the branches as you fly, reduces bright green clumps in the darkness and softens the blue cast over the inland trees by day.

- [Coast to a point in orbit](documentation/coast.md) lets you approach either equator crossing or a change in radial direction. The clock stops at a chosen tick, survives save and rewind, and yields to your controls.

- [Web-28 Tilt](documentation/web-28-tilt.md) combines both kinds of orbit burn, live sections and the new upper engine in the local game. The included flight manual covers the new controls.

- [Tilt your orbit](documentation/plane-change.md). Turn the module toward either orbital pole, compare inclination and cross-track forecasts, ignite and choose the cutoff. Watch the measured angle while thrusting and compare it with the plan. The Earth sight includes both new targets.

- [Slice HLVM3 in flight](documentation/live-sections.md). The browser reuses intact triangles, releases unused buffers and keeps lighting stable across rapid paused checks. **I** or **Esc** returns to flight with the slider focused.

- [Watch upper cutoff and ride the departing booster](documentation/upper-light.md). The upper engine now emits a faint spreading glow driven by simulated flow. Sunlit Earth reflects from the upper stage. In mounted views, small screens keep the instruments clear of the staging controls and captions.

- [Inspect the CE20 during a burn](documentation/ce20.md). Both vehicle meshes have a narrower hollow nozzle, offset duct, pipework and thrust mount. Filter the engine as one unit in flight and cut through its parts. Phone users can read the part assumptions in the lab.

- [Web-27 Pilot](documentation/web-27-pilot.md) brings manual upper cutoff and the return map into the local game. Both launch guides include the new pilot controls. The downloadable return photo matches the clean game frame pixel for pixel in both tested rendering modes.

- [Inspect a return before committing fuel](documentation/return-map.md). Follow the burn to the landing area, compare passes and see where the capsule touched down relative to the forecast. The map and the pilot use the same shoreline.

- [Fly the final seconds of upper-stage thrust](documentation/upper-cutoff.md). Chase and map now share a cutoff control. Manual cutoff slows near zero speed error. Rewind a miss and try again. The new exercise preserves the earlier phase keys, automatic burn and instructor faults.

- [Web-26b Return](documentation/web-26-return.md) opens with the flight and landing guide. Keep the full crew manual and advanced camera instructions beside it. During restore, the game exposes the HUD when keyboard controls become available.

- See the heat shield, parachutes and flotation bags by moonlight. The Moon follows the rehearsal clock. Chase adjusts to the entry glow and the sea reflects the moving sky.

- The live video recorder flags missing tracks and timing gaps in supported WebM captures. A saved flight waits for the first scene before resuming the clock.

- Read your actual landing error, contact speed and peak entry load at splashdown. Rewind to the start of entry, fly a different approach and restore your original flight. The log keeps the first contact as the capsule drifts. Entering replay saves a running clip.

- Hear the local rush of air build in a close chase view during entry. Airflow follows the atmosphere and the capsule's speed. The Airborne control affects the moving microphone and F3 recordings. Sound captions leave room for the bank controls on short screens.

- Compare where the capsule would touch down if you hold the requested bank or start leveling now. The pilot advances a copy through the turn, checks remaining heat capacity and estimates both outcomes without changing your flight.

- [Steer atmospheric entry](documentation/entry-piloting.md) from Chase. Change the bank with keys, a stick or the on-screen controls. Follow measured lift orientation, heating, load and remaining heat budget. Rewind to try a different landing.

- [Service exhaust](documentation/service-light.md) follows the five inner rims. Attitude pulses appear at paired outlets and use a separate share of service flow. The live and replay geometry uses the same tick and camera inputs.

- [Web-25 Orbit](documentation/web-25-orbit.md) brings Nav, steering in space and orbit changes into the local offline game with a new flight guide.

- **V** opens [Orbit burn](documentation/piloting.md#change-your-orbit) after qualification. Compare altitude curves, aim, fire, watch the engines from outside and check the actual result. Map photo mode can now switch cameras and restore the selected path.

- Added [finite orbit changes](documentation/piloting.md#orbit-change-model) to the shared flight simulation. The pilot can compare a proposed burn with coasting, ignite after attitude lock and cut thrust. The preview includes an immediate return reserve.

- [Fly in orbit](documentation/piloting.md#turn-in-orbit) with the service module jets, watch the propellant used and release the hold to drift. The chase camera keeps the wings in frame across seven checked layouts.

- [Web-24 Crew](documentation/web-24-crew.md) is verified locally on WebGPU High and WebGL 2 Low. The package predates the new Nav page. The recorded cockpit cut after staging now stays within 50 ms in both measured takes.

- Press **8** in pilot view to fly by the [local horizon](documentation/piloting.md#attitude-and-velocity) and see the angle between the nose and your motion. Tap the dial to change velocity frames.

- Reframe crew close-ups for narrow screens, soften lamp glare and replace triangular colour boundaries at the cap and lips. Eye movements, breathing and glove tension now use mission time and proper acceleration.

- Cycle through the occupied cabin, all three seats and both window profiles with Shift+X during flight or choose a crew shot in Photo mode. Prepare the cabin before the countdown so the first cockpit cut can stay in the recording.

- [Web-23 Insertion](documentation/web-23.md) packages the new instruments, retry paths, service controls and sunrise for offline browser play.

- Start [insertion practice](documentation/piloting.md#insertion-practice-checks) from the ninth flight choice. Reopen a mid-burn save and finish the orbit. Short screens keep **Start here** in view.

- [Fly the service burn](documentation/piloting.md#time-the-service-burn) from the exterior or orbit map. Take over during transfer, ignite and cut the engines, see the flight path change and retry a missed insertion. Fixed service exhaust disappearing beyond the launch site's tangent plane.

- Repeating a desktop capture now preserves earlier linked proof. A missing source leaves the previous copy intact.

- [Keep the countdown and booster separation visible](documentation/ascent-dawn.md#countdown-and-separation-retest). In the development build the five-second countdown starts after launch preparation. The chase lights stay ready through separation. Tested in-game recording on both browser graphics paths.

- [Sunrise on HLVM3](documentation/ascent-dawn.md) now warms the vehicle gradually as the atmosphere filters direct sunlight. The chase camera adapts to deep shadow.

- Read [flight, fuel and orbit](documentation/piloting.md#read-the-climb) as you fly. See why a vertical climb misses orbit. Rewind the ascent and try a different turn with the original flight preserved.

- [Web-22 Flight](documentation/browser-week.md#web-22-flight) packages the playable rocket and in-flight cameras together. Tested the local ZIP on both graphics paths and preserved the Web-21 fallback.

- Take [clean photos and video](documentation/piloting.md#photos-and-video) from the flight and replay cameras. Keep steering as you record. Added seeking to the tested Chromium VP8 and Opus clips.

- Fly HLVM3 from T−5 with assisted or direct steering, manual staging, a live guidance display, map and resumable pilot commands. Improved the compact chase view and [dawn city lights](documentation/piloting.md#adjacent-checks). The original pad and rehearsal remain available.

- Smoothed the first contact and turn back to the boat in the shared display poses. Reverse the whole swimmer camera with one undoable action. [Review](documentation/director.md#switch-sides-and-turn-back).

- Added a swimmer camera, reversible tracking position and nominal recovery insert. The phone transport now fits a seven-digit flight tick. [Review](documentation/director.md#alongside-the-swimmer).

- The browser's night recovery now has an articulated work lamp that lights the swimmer, the capsule and wave crests after a boat sighting. [Review](documentation/m2-boat-view.md#night-recovery).

- Web-21 India now opens the editable seven-shot film from the local launchers. Verified both rendering tiers and a synchronized 37-second 720p export. [Review](documentation/director.md#web-21-india).

- Film a sharper peninsula, night coast and independent eclipse. Reduce light maps for Low with a bounded decoder and preserve dim sources. Direct a Film now opens the seven-shot edit. [Review](research/earth.md#flight-rendering-checks).

- Track geographic targets from orbit and cut a 37-second flight over India. Keep the crew sightline intact, preserve the screening preference and avoid a stray lighting pass when restarting. [Review](documentation/director.md#india-from-orbit).

- Web-20 Window adds Direct a Film and Direct a Film Low to the local offline package. The existing rehearsal launchers keep their original routes. [Review](documentation/director.md#web-20-window).

- Clean screenings prepare the real camera views, keep the editor available on cancellation and reuse up to twelve replay snapshots without changing the recording. [Review](documentation/director.md#prepare-the-camera-views).

- Watch the live rehearsal without editor controls. Tap to return to the same frame. Use H to check a composition. [Review](documentation/director.md#screen-the-edit).

- Export a synchronized WebM without writing a PNG archive. Continue to use the full bundle for resumable frames and separate audio. [Review](documentation/director.md#direct-webm).

- Start with a 23-second film from the optical pier to the crew window. Edit each shot or remove the whole proposal with Undo. Keep Play visible on shorter screens. [Review](documentation/director.md#flight-to-orbit).

- Keep the engine glow outside a sealed capsule and admit sunlight and Earth reflection through the moving clearance at each side port. Invalidate old partial frame caches. [Review](documentation/director.md#window-light).

- Frame three seated crew, cut from the starboard profile to the actual orbital sightline and use either side window, three portraits or the wide shot. Corrected tapered cable spikes on both capsule details. [Review](documentation/director.md#crew-in-the-window).

- Pin a camera to a clip, replay a moment through another lens and carry the selected microphone into the movie. Added a measured Opus phase check and a stern recovery highlight. [Review](documentation/director.md#alternate-angles).

- Provide a local Web-19 Reel player and compare ground and orbital highlight previews with independent native poses. [Review](documentation/director.md#web-19-reel).

- Join short moments from across a flight, repeat and trim clips, then render the reel with event-aware shutter and synchronized sound. [Review](documentation/director.md#build-a-reel).

- Web-18 Campaign comes with direct links to the turnback and ignition. Both offline players passed the launch and scene checks. [Review](documentation/director.md#web-18-campaign).

- Open a fresh paused take at a recorded event with a selectable preroll. Long exercises can still be cancelled. [Review](documentation/director.md#open-an-event-with-preroll).

- Film assembly, rollout, propellant servicing, boarding and ignition in one editable rehearsal. The southern rail now has measured vegetation coverage and the range camera retains its sightline. [Review](documentation/director.md#ground-to-flight).

- Web-17 Shutter adds a local launch film build with integrated exposure sampling and independent radio levels. [Review](documentation/director.md#web-17-shutter).

- Combined the Cobalt daylight return with shutter-aware offline output. [Review](documentation/director.md#marine-light-integration).

- Choose shutter angle in Export. Reopen the take, resume a verified frame sequence and keep the movie, sound and pilot ledger in sync. [Review](documentation/director.md#shutter-timing).

- [Web-16b Cobalt](documentation/cobalt.md#web-16b-cobalt) includes the marine horizon and separate radio export. Added a repeatable assembly, suit and handover capture against a previous browser build.

- Added sunlit marine haze, a moving cloud bank and wind lanes under the main parachutes. Included a [standalone planet shader check](documentation/cobalt.md#a-marine-horizon).

- [Web-16 Cobalt](documentation/cobalt.md#web-16-cobalt) brings mission lighting, vehicle finish, crew animation, replayable camera grades and the onboard receiver together in the local browser build.

- Added fixture-based diffuse bounce in assembly, close motor fittings, frost, wind-driven foliage and an earlier cut on narrow screens to preserve booster separation.

- Added a separate crew radio track and fader. An instant automatic reply now retains the delivered cue. [Review](documentation/director.md#crew-receiver).

- Added a tower-clearance tracking shot and an aft insert to fresh full rehearsals. The live director gains Cobalt plume and surface lighting. [Review](documentation/director.md#cobalt-with-the-editor).

- Key colour changes, bypass the grade, and frame shots with thirds, safe area and widescreen guides that stay out of export. [Review](documentation/director.md#colour-and-framing).

- [Cobalt](documentation/cobalt.md#flight-and-return) adds a long-lens ignition, stage inserts, wind-aware jet motion, near-field heat refraction on High, orbital airglow, wave caps and a radio monitor for received crew requests.

- The variant editor now includes the Cobalt crew and shell work. Older picture caches stay isolated. [Review](documentation/director.md#cobalt-integration).

- Direct four independent flight variants, return to the parent and optionally add a chase cut after ground framing. [Review](documentation/director.md#flight-variants).

- The browser crew now blink, breathe and flex their gloves during pressure checks. The capsule carries its [heating history](documentation/cobalt.md) through descent and recovery.

- Web-15 Departure combines suit-room sound, the crew journey, Horizon illumination and movie export. Added a six-second shot recipe. [Review](documentation/director.md#web-15-departure).

- Included the escape lamp fix in the crew build and put the six-second departure recipe in the offline guide. [Review](documentation/director.md#escape-branch-integration).

- Preserved room and sea microphones across edits and checked three independent movies, including the transition from the suit room to the road. [Review](documentation/director.md#cut-from-the-suit-room-to-the-road).

- Film the pressure check, van, lift and boarding on one recording. Follow the crew with editable lenses, reconstructed fan and airflow audio, and smoother motion on export. [Review](documentation/director.md#film-the-departure-exercise).

- [Web-14d Horizon](documentation/mission-light.md#web-14d-horizon) keeps the four escape light sources ready during the hold. The first powered picture no longer requires four extra rendering programs on the tested Mac.

- [Web-14c Horizon](documentation/mission-light.md#web-14c-horizon) carries the sea wind, delayed splash and sheltered well through play, Director and the movie mix. A new check compares the decoded impact with the recorded contact and the six WAV tracks.

- Combine the full rehearsal Director and flight import with the seven Horizon bookmarks on Web-14b.

- [Web-14 Horizon](documentation/mission-light.md#web-14-horizon) adds seven cinematic phase links, the pad lamp shafts, wet exhaust reflections and continuous water coverage at parachute altitude. Retains Web-13's movie export and the playable approach through the hatch.

- Carry reflections and re-entry light onto the spacecraft, scatter spray at the actual impact, reflect the six inflation volumes and retain a wet deck after recovery. [Evidence](documentation/mission-light.md#return-and-retrieval).

- Light the orbital stack from the sunlit portion of Earth and resolve shadows across cloud banks on both browser renderers. [Measurements](documentation/mission-light.md).

- Jump from ignition to orbit, look through the starboard window, follow re-entry and recovery or open a saved flight in Director. Return to unfinished takes without losing their edit history. [Review](documentation/director.md#film-the-full-rehearsal).

- Render a synchronized WebM movie locally with separate WAVs and clean PNGs. Review it in Director or play it in another browser. Web-13 combines this workflow with DawnCut. [Review](documentation/director.md#web-13-movie).

- Keep keyframed exposure during deep-focus renders after the DawnCut update and separate cached output by lighting revision. [Review](documentation/director.md#dawncut-integration).

- Export clean numbered frames in a resumable ZIP with a portable edit, timing and event record. A 4K render can run independently of preview resolution and speed. [Review](documentation/director.md#offline-frame-sequences).

- Combine the arm rehearsal with the three-shot Director, focus and range microphone in Web-12-DawnCut. Reset the boarding camera and the audio clock together on replay seeks.

- Keep the exterior ignition lights in the shader during countdown. Verify delayed sound after an accelerated hold. Add reversible hatch and rollout checks and repeatable silent 720p captures of boarding and flight. See [Web-12-ArmSound](documentation/arm-light.md#web-12-armsound).
- Combine the editable Director take with the access arm rehearsal in Web-12-Arm.
- Add storm reflections, moving table contact and deflector lighting. Thin the distant canopy without a screen pattern and take the cinematic camera to the starboard window.
- Walk the lit arm with a suited hand and follow the strip of light across the closing hatch. [Compare both backends](documentation/arm-light.md).

- Added a direct start on the crew access arm, a move through the open covers and a rearward cabin view for closing the hatch.

- Director adds focus pulls, exposure, a reusable launch edit, portable film files and a microphone that stays at the range across cuts. The live clock now waits for the first ignition frame. [Review](documentation/director.md#focus-saved-shots-and-sound).

- Preview, name and duplicate cameras. Cut between them, move keys, adjust film speed, undo edits or return to the sequence. [Review](documentation/director.md#camera-cuts-and-speed).

- Web-12-Director opens at ignition from the title and supports a tracked or free take, two or more keys, local reopen, frame stepping and clean stills. [Review](documentation/director.md#web-12-director).

- Brought the reviewed Ground site and smoke into the seated crew build. [Review](documentation/director.md#ground-in-the-crew-checkout).

- Verified the offline [Web-11b-Ground package](documentation/ground-wake.md#web-11b-ground) with assembly hall shadows, weathered transport rails and a repeatable chase-camera recording.

- Added [ground textures, layered foliage, apron wear, pad shadows and a wind-driven smoke trail](documentation/ground-wake.md) to the browser flight.

- Revised the [production order](ROADMAP.md#direct-a-launch-film) to prioritize cinematic direction, editing and offline export. This planning change adds no runtime features.

- Verified the offline [Web-11b-Dawn package](documentation/visual-overhaul.md#web-11b-dawn-verification) and corrected stale exhaust glow after rapid camera changes.

- Reframed the browser launch sequence and separated the booster jets. Added depth to the steam, pad floodlighting and dawn sky. Press P in flight to see the [new view](documentation/visual-overhaul.md#launch-light-and-framing).

- Fit the rehearsal suits with independent leg joints, raised heel plates, webbing and a pressure line clear of the moving arms. Correct disappearing gloves in the room [Review](documentation/m3-prep.md#individual-legs-and-fitted-webbing).

- Connected Unreal to the same suit checks and shuttle trip as Web-11b. Added keyboard controls, instrument and pose tests, two-tier lighting comparisons and a warm preparation rerun forecast. [Review](documentation/m3-prep.md#unreal-preparation-route).

- Verified Web-11b with the full preparation route, control and recovery, cloud crossings and coastal lighting together on both graphics backends. [Review](documentation/browser-week.md#web-11b-integrated-rehearsal).

- Combined regional night lights and moving clouds with the crew route. Fixed the title test racing the renderer after a reload. [Review](documentation/visual-overhaul.md#coastal-light-and-the-crew-route).

- Packaged Web-11 with the crew exercise and instructions. The new real-time check compares displayed gauge, speed and progress to the rendered simulation and verifies the actors during motion. [Review](documentation/browser-week.md#web-11-crew-rehearsal).

- Applied the measured surface treatment and cabin exposure to the new crew route and retained the moving lift lighting. [Review](documentation/visual-overhaul.md#m3-merge-at-891df51-and-016581c).

- Walk up the Second Pad service stairs after leaving the van. Pause the guide with H and look around. The view now follows the steps through each turn. [Review](documentation/m3-prep.md#service-stairs).

- Ride the three-seat shuttle, switch among six views, ask the driver to brake and watch the door open at the apron. [Review](documentation/m3-prep.md#shuttle).

- Improved suit-check framing on small screens. Hands lift through charging and return on venting, including an interrupted test. [Review](documentation/m3-prep.md#moving-shoulders-and-contact-checks).

- Added three seated 3D suit stations, animated privacy screens, a mechanical pressure gauge per seat, movable visors and four room cameras. [Review](documentation/m3-prep.md#fitting-room).

- Added a keyboard, pointer, touch and controller route through preflight checks, delegation and a recorded van stop. Corrected caption overlap on compact screens. [Review](documentation/m3-prep.md#browser-controls).

- Added an optional recorded three-seat suit check, recoverable loose ring and 98.447 m final approach to the shared simulation. The default countdown remains available. [Review](documentation/m3-prep.md).

- Rebuilt the lift from the installation photograph. Added view-dependent panel reflections, the shaft lights and checks for aperture geometry and moving clearance in both clients. [Review](documentation/m3-lift.md).

- Added a [repeatable vertical gameplay capture](documentation/visual-overhaul.md#repeat-the-vertical-capture) for local review.

- 29 December 2026 · Web-10b-Sky combines the lighting work with coastal lights and cloud depth. [Play locally](README.md#play-the-browser-build).

- Browser clouds now have depth on ascent. The same wind field moves the cloud layer and its ground shadow. [Checks and limits](documentation/visual-overhaul.md#crossing-the-cloud-deck)

- Added [regional city lighting](documentation/visual-overhaul.md#coastal-ascent) during browser ascent on both graphics presets.

- 29 December 2026 · Web-10b-Light is a local browser package with seven duties and the revised [lighting and finishes](documentation/visual-overhaul.md). The original Web-10b remains available.

- The browser P camera now uses ACES and adds highlight glow on WebGPU High. Recovery visors reflect the overhead structure and the woven pressure suit has a finer finish. [Review](documentation/visual-overhaul.md#surface-and-light-checkpoint)

- The browser access covers now catch cooler walkway light. The cockpit sheds excess amber spill. High adds reflection lighting and WebGPU close-up ambient occlusion.

- 29 December 2026 · Surface branch adds generated brushed metal, woven cloth, foil, concrete, paint, rubber, deck and wood finishes to the browser, including cutaway views.

- Verified the Web-10b archive with both graphics paths, through crew recovery, replays, held polls, paired desks and live entry. The test Mac sustained 60 fps in the timed room, chart and entry samples. [Review](documentation/browser-week.md#extracted-route-checks--29-december).

- Repaired the live flight clock and recovery chart comparison when the worker completes a step between frames. The text view identifies the latest worker tick separately and preserves the event list that belongs to the drawn frame [Review](documentation/browser-week.md#web-10b-and-the-live-clock).

- The Mac editor now shows the wind-aligned entry wake and the cooling shield. The approach camera keeps the cover chutes in view and small phones reserve room for the flight panels [Review](documentation/m2-entry-light.md#mac-editor-checks).

- The browser follows the returning capsule after service separation. A curved wake responds to heating and air-relative flow while the shield cools on its own thermal history. U now hides the visible focus border for clean shots. [Review](documentation/m2-entry-light.md#browser-checks).

- Web-09 brings Dynamics, Communications and Recovery into the same playable room as the four existing duties. The browser and Mac editor passed paired tests at both detail levels. [Review](documentation/browser-week.md#web-09-from-an-extraction).

- The Mac editor adds the Recovery chair, a live search plot, orders at sea and separate crew transfers. Both clients retain the final chart and log after completing the recovery [Review](documentation/m3-room.md#night-recovery-comparison).

- The development browser has seven ground duties. Use the Recovery chair to compare a search prediction with delayed observations, launch a boat, haul the capsule aboard and assist the three crew in turn [Review](documentation/m3-room.md#search-checks).

- Run the Communications exchange in Unreal. Keep old digits from blending into live room monitors, show radio ages to hundredths and restore 1, 2 and 3 in the browser flight view. [Review](documentation/m3-room.md#matched-exchange).

- Operate the Communications chair with T and B in the browser after separation. Request a cabin report, change to the crew and see a delayed reply at a different station. Prevent a resize erasing the room on smaller screens. [Review](documentation/m3-room.md#communications-browser-checks).

- Use the Dynamics desk in the Mac editor build. Compare booster motion and confirm deviations with the same controls and source ticks as the browser. [Review](documentation/m3-room.md#tracking-on-desktop).

- Dynamics in the browser adds a ground track, selectable separated bodies and flight director readback. The camera now keeps the current frame across desk changes. [Review](documentation/m3-room.md#dynamics-and-tracking).

- Web-08 adds the cabin and weather desks, the shared squall and independent holds to the portable browser build. [Review](documentation/browser-week.md#web-08-from-an-extraction).

- Added weather operation to the Mac room, a finite optical rain path on both clients, separate proof directories and a measured storage estimate for repeated room tests. [Review](documentation/m3-room.md#weather-on-desktop).

- Added a weather station to the browser room with delayed profiles and an optional training storm that holds the count until safe review. [Review](documentation/m3-room.md#weather-desk).

- Coordinate a delayed [crew check](documentation/m3-room.md#crew-systems) from the 3D room and capsule, review pressure and load history and resolve overlapping crew and vehicle holds independently. Fixed crossed display edges in Unreal, keyboard station hints and short phone controls. [Review](documentation/m3-room.md#crew-systems).

- Play the [launch room](documentation/m3-room.md) in Web-07 on port 4194. Watch the target leave camera range with telemetry still arriving, then lose and regain the RF link. The desk and room share the same optical reading in Unreal and the browser. [Review](documentation/browser-week.md#web-07-from-an-extraction).

- Visit the staffed launch room in Unreal with K then B. The director and vehicle engineer can act on the same mission, including a veto visible to the crew. [Review](documentation/m3-room.md#unreal-room).

- Adjusted the mission room lighting and seated reach. Tested the clocks and screens during a radio outage. [Review](documentation/m3-room.md#diffuse-light-and-seated-fit).

- Added a staffed SHAR room, live optical and telemetry displays and six viewpoints in the browser development build. [Review](documentation/m3-room.md).

- Web-06 combines the walkable pads and recorded engineering survey with the tested mission loop. [Review](documentation/browser-week.md#web-06-from-an-extraction).

- Added the two-pad survey to Unreal with a walking plan, saved readings and six direct travel keys. [Review](documentation/m3-field.md#unreal-survey).

- Added an optional six-point engineering survey on both pads. The walking boundaries, indicated positions and event log share the flight core. Fixed a duplicate stop when loading a saved walk. [Review](documentation/m3-field.md#browser-and-core-evidence).

- Verified Web-05 from a fresh extraction through crew recovery with ground operations, role switching, file transfer and the seven First Pad viewpoints. [Review](documentation/browser-week.md#web-05-from-an-extraction).

- Added First Pad work lights to the predawn visit and verified their day transition against independent survey frames. [Review](documentation/m3-first.md#night-work-at-first-pad).

- Added the unloaded First Pad trench and retracted enclosure inspection to the camera menu, F cycle and controller route. [Review](documentation/m3-first.md#unloaded-inspection-in-the-game).

- Added the 52 m fixed tower, the empty launch table, three registered exposed views and a real opening through pavement and terrain. [Review](documentation/m3-first.md#exposed-launch-end).

- Look up at the blue mobile service tower and inspect its lower galleries. The fifth station closes the loop. On Mac the help panel leaves the wheels in view. [Review](documentation/m3-first.md#mobile-service-tower).

- See the separate First Pad lightning towers and cables on approach. The browser now culls unresolved wires at distance. [Review](documentation/m3-first.md#three-lightning-towers).

- Visit the First Pad integration hall and transfer track from the live rehearsal before boarding. Use F from the exterior and C to return to Second Pad. The phone fits the roof and pavement between the controls. [Review](documentation/m3-first.md#visit-before-boarding).

- Rebuilt the transporter's wheel faces, covers and pivot housings against P10 and D1. Integrated diffuse light in the assembly hall on Mac and adjusted exposure at the doors. Kept running diameter, control and rail contact. [Review](documentation/m2-carrier.md#running-gear-and-reflected-light).

- Added three matched First Pad research cameras to both survey suites. Corrected the orbital observer lighting error, the Low shadow reach near the hall and warm gallery lamps on Mac. [Review](documentation/m3-first.md#b7--player-registration-and-hall-lighting).

- Added the graded First Pad transfer path, integration hall and sixteen sliding leaves to both detail levels. Camera tests check three different door states. [Review](documentation/m3-first.md).

- Web-04d clears a support post from the [transporter wheel camera](documentation/m2-ground-optics.md#web-04d--rollout-wheel-view). On phones the wheel stays between the instrument panel and the controls. Ground captions now sit with the instruments.

- First Pad has a separate measured approach and camera comparison for C56 and C60. The dated image checks protect against fitting a route on bare dunes [Review](research/first-pad.md#comparing-the-two-aerial-views).

- Web-04 runs the revised hall, checks three preparation starts and eight later phases and preserves 03b. Its offline extraction and the updated Mac ground tour passed [Review](documentation/m2-prepared.md#web-04--long-western-arms).

- The west work platforms now park along the railway and expose the core lifting points. Both presets check the actual export through the swing. Staging rejects a pilot or platform from the older mechanism [Review](documentation/m2-platforms.md#registered-comparison).

- Fixed the overlap between escape propellant and peak readings on Mac. Tested the inspection and replay shortcuts after leaving sliders. [Review](documentation/m2-prepared.md#inspection-branch-recovery-and-the-report).

- Added a playable assembly-to-pad route to the offline rehearsal. Corrected High bay framing, Home in replay, touch target sizes and validation of ground starts and registered terrain. Restored identical eye coordinates after replay in the Mac player. [Review](documentation/m2-prepared.md).

- Guarded all 44 browser suites with the same local quiet timer and muted their unattended output. [Review](documentation/browser-week.md#unattended-browser-checks).

- Registered both sites to a common datum and constrained the First Pad grade on High and Low. Retained the conflicting integration hall heights and the independent imagery checks. [Review](research/first-pad.md).

- Added shared browser letter assignments, Tab-accessible settings, tap movement and guards against a held confirmation, browser chords and a slider also commanding the vehicle. [Review](documentation/m1-controller.md#keyboard-and-tap-movement--28-december).

- Added browser controller settings, remappable buttons, stick and trigger controls, focus navigation and input handover. Fixed reversed inspection zoom. Device and browser checks pending. [Review](documentation/m1-controller.md).

- Restoring a live walk now releases stale movement, preserves the original recording and faces the hatch above the pad. Independent inputs release separately. [Review](documentation/m1-ingress.md#on-foot-continuation--28-december).

- Added independent outline measurements for the three mains across four lenses and both detail levels. Recorded the unresolved discrepancy in spacing. [Review](documentation/m2-flyout.md).

- Before bundling, load the selected WebAssembly modules and compare an assembly hold against native. The next local launcher will name incomplete or changed site files before opening a browser. [Review](documentation/browser-week.md#input-and-extraction-checks--28-december).

- Download a flight without replacing the manual save, inspect a local recording and retain earlier model copies. Flight files remain reachable without a saved browser session. [Review](documentation/m2-flight-files.md).

- Integrated the local browser launchers with the pad work. Web-02 remains the tested download until the rebuilt clients pass their mission checks. [Review](documentation/browser-week.md).

- Return to the checks just before an operation starts. Automatic saves identify the current job and held equipment through the handoff to the pilot. [Review](documentation/m2-checkpoints.md#before-the-equipment-starts).

- Lighting from the reconstructed assembly galleries and roof follows the working bay and opening doors. The warm launch flood no longer reaches the hall during preparation. The entry card identifies the rig and lighting as estimates. [Review](documentation/m2-bay-light.md).

- Keep the operator’s chosen camera on return from replay. Add a desktop controller rehearsal covering assembly, carrier braking, a saved stop, interrupted filling and the handover to the pilot. [Review](documentation/m2-ground-input.md).

- A dry tank stops producing vapour while existing mist drifts away and previously emitted sound travels to the listener. Refill follows the actual new loss and survives rewind. [Review](documentation/m2-vent.md).

- Replaced four assumed high-bay guides with the six described by R07, added work-deck motion in the second level and moved the core cameras clear of the platforms. [Review](documentation/m2-platforms.md).

- Added a travelling bridge, opposed drums, changing cable lengths and five temporary lifting frames to the authoring and player sources. The core supplies placement for both clients. [Review](documentation/m2-hoist.md).

- Added three virtual cameras to each preparation task and measured the high-bay lifting reference. Live views still need inspection. [Review](documentation/m2-ground-optics.md).

- Added the three Prepare launch entries and shared ground readings and commands on the development branch. Fixed crew handback while the unloaded carrier is moving. Runtime verification is pending. [Review](documentation/m2-ground-starts.md).

- Added the moving ground scene contract, pending stage state and cold-stage effect timing. The earlier command pilot remains the last tested way into ground work. [Review](documentation/m2-carrier.md#moving-the-exported-parts--28-december).

- Ground 3 adds the transporter return, realigns the seated deck and exposes the hydraulic and wheel motion to both players. Earlier saves require their original builds. [Review](documentation/m2-carrier.md).

- Added a [local browser package](documentation/browser-week.md) with standard and low graphics launchers. Explore vehicle keeps the requested WebGL 2 renderer. Returning from the lab can reuse the flight worker when the browser caches the page.
- Updated the standalone Mac Development build through pad escape and crew recovery.

- Verified the fitted suit harness on the graded route branch in the two representative Unreal settings and both browser backends. [Review](documentation/m2-crew-yard.md#jacket-fit-in-the-graded-route-build).

- Added both assembly halls and graded rail approaches, corrected the junction and kept the track visible at orbital camera offsets. Model 384680e3 uses ground revision 2. Retain earlier builds to load their recordings. [Review](documentation/m2-bay.md).

- Combined the regraded rail approach with the seven-part recovery rigs and closed visors. Verified both clients and the connected pilot exercise. [Review](documentation/m2-crew-yard.md).

- Follow the reconstructed corridor in the transport solver and reserve space below the rails and around both assembly buildings in the site data. [Review](documentation/m2-track.md).

- Fixed jacket folds covering the flag, round emblem and seat bars on the three recovery suits. Both detail levels now include the wheel and emblem. The [chest check](documentation/m2-transfer.md#chest-markings-revision-6) runs during asset preparation.

- All three astronauts now wear [curved tinted visors](documentation/m2-transfer.md#recovery-visor-revision-5). Ship lights move across the glass as the camera and chairs move. Both graphics settings use the same lighting model.

- Astronauts now turn their heads and lower their hands onto their laps as the receiving chairs rise. Knee panels follow the bend of each leg. [Watch the transfer](documentation/m2-transfer.md#receiving-motion-revision-4) in the development build or browser.

- The new optional ground sequence follows prepared stages through a measured rollout corridor, loading and boarding. The same pilot commands drive both cores. Older save readers remain separate. [Review](documentation/m2-yard.md).

- Added a shared two-level coastal forest, modeled canopy heights with uncertainty and three calibrated views of the second pad in both development clients. [Review](documentation/m2-groves.md).

- Moved the six postflight readings below the crew and added direct replay and report controls. The completed log now fits landscape phones down to 568 × 320 in the tested browser. [Review](documentation/m2-receipt.md).

- Brought the pressure garments, open helmets, transfer lights and current escape grid motion into one build. All six seat orders now follow the present hatch schedule in the geometry checks. [Review](documentation/m2-crew-merge.md).

- Registered the second launch pad and restrained vehicle to the rail corridor. Fixed a canopy crossing on the tested inland descent and rechecked both escape paths, all phase starts and the delay to the tower and remote microphones. Earlier recordings need their matching physical revision. [Review](documentation/m2-registration.md).

- Save a failed pad escape and return to the hold before firing. Both development clients now show capsule centre height over local terrain at impact. [Review](documentation/m2-inland.md).

- The escape now lights the actual bells and casts warm light. Wind carries the smoke. The microphone follows the sound of the departing tower. [Review](documentation/m2-escape-light.md).

- The pad escape now unfolds four grid fins and paired dampers from live flight poses. The physical model changed and requires matching recordings. [Review](documentation/m2-grids.md).

- Fly the pad escape from a T−7 hold with P, 8, Enter. Use N to order escape. The rehearsal now supports recovery, the inland outcome, reload and review [Review](documentation/m2-escape-controls.md).

- Added the powered pad-escape core, conditional reorientation and descent, two physical clearance guards and a reproducible flight trace. The narrow collar remains on the carrier to clear stowed arrays. [Review](documentation/m2-pad-escape.md).

- The tower now spends its jettison charge and accelerates away from the stack. Fixed the recovery boat heading control at north. [Review](documentation/m2-jettison.md).

- Recomputed the rehearsal transfer with a heavier escape system. The boat now loses direct sight when the capsule crosses the stern. This comparison predates the full motor allocation. [Review](documentation/m2-escape-mass.md).

- Pressure suits have gathered knees, shaped boot treads, webbing, functional-looking cuff and service fittings, and baked shading on the fabric. The [standing study](documentation/m2-transfer.md#standing-model-study) uses a separate reflective shield for visual review. Refresh both recovery packets and the Unreal module together.

- The recovery team now wears deck helmets and flotation vests. The three seated crew have visible faces, communications caps, folded suits and separate glove poses. The receiving platform has a work light, chair fittings and access panels. See the [visual review](documentation/m2-transfer.md#receiving-deck-revision-2).

- Keep the last two live recordings and four earlier decisions across restarts on Mac and in the browser. Find them with J on Earth. Manual recordings remain separate. [Review](documentation/m2-checkpoints.md).

- Follow each of three people through the side port into a waiting reclining chair. The game now shows the actual assist order, so the first transfer changes how later occupants clear the centre seat. [Review](documentation/m2-transfer.md).

- Follow the tow through a moving stern gate and pump down onto the load-bearing cradle. The rehearsal reconstruction uses live line positions, support load and water depth. [Review](documentation/m2-ship-view.md).

- The rescue boat now changes trim, rise and spray with its motion relative to the water. Recovery pack 4 requires recordings from the matching model. [Review](documentation/m2-trim.md).

- Follow the response boat as it finds the capsule. Watch the swimmer fit a buoy, then transfer the tow to five lines. Added original models, a wake based on the simulated speed and an offscreen mesh check. [Review](documentation/m2-boat-view.md).

- Follow the real wave surface at splashdown. Deploy a second set of orange uprighting floats with N. Correct overlapping displacement volumes. Use matching builds for older flight files. [Review](documentation/m2-water-view.md).

- Follow the cover, paired drogues and three main parachutes in the Mac development game or browser. The camera turns broadside and the landing readouts switch to vertical and ground speed. [Review](documentation/m2-fabric.md).

- Choose one of seven rehearsal starts on Earth. The game replays ordinary orders into a fresh simulation, shows progress, and can cancel without replacing the active flight or manual recording. [Review](documentation/m2-phase-starts.md).

- Fly home from orbit, direct the recovery team and review individual crew receipts and mission events in the Unreal development game and browser. The desktop log now covers boarding through recovery. Distinguish a canopy in transit from a failed one and keep the mobile sight centred. [Review](documentation/m2-return-interface.md).

- Reconciled post-insertion inertia and long-run math across the native and browser cores. The three-day command rehearsal now completes crew recovery with identical saves and events on both. Older development recordings require their original build. [Review](documentation/m2-flight-agreement.md).

- Added a live mission driver with restorable bookmarks and shared guidance, readings and commands from return planning to crew recovery. [Review](documentation/m2-throughflight.md).

- Manual hatch pressure relief, real restraint state and the individual assisted handover now lead to a terminal crew receipt in the flight core. [Review](documentation/m2-egress.md).

- Bring a drifting module through the stern, ease or resume hauling, secure it in a fixture and watch support replace buoyancy as the well drains. [Review](documentation/m2-well.md).

- Send a swimmer, rig a separate recovery buoy, adjust tow speed and bring the module to the ship with a live elastic line. A weakened link can release under load. [Review](documentation/m2-tow.md).

- Search for the capsule from the recovery desk, change course, hold position, recall or follow incoming fixes. Delays and missed contacts affect the run. [Review](documentation/m2-boat.md).

- Give the rehearsal vessel travel time, a preflight assignment, an uncertain visible sighting and delayed battery-powered radio reports. Missing the ship can fail the search. [Review](documentation/m2-beacon.md).

- Added a rotating-Earth search for return windows, separate pilot approval, timed turn and a fresh check before ignition. Retained manual deboost. [Review](documentation/m2-window.md).

- Added offline relief to the return forecast, land collision and final descent rate guards. Corrected the saved incoming load at sea. [Review](documentation/m2-terrain.md).

- Coupled the descending capsule to waves, pressure, cutaway, six valves and power-dependent uprighting. The command interface reports relative contact speed, drift and unsupported impact loads. [Review](documentation/m2-splash.md).

- Add wave-relative hull contact, distributed impact and buoyancy, individual primary and secondary floats, and measured changes to the launch-through-return checks. [Review](documentation/m2-buoyancy.md).

- Extend the burn preview to surface time, position, descent speed and a shoreline warning. Include the offline coastline and an off-target ocean regression. [Review](documentation/m2-shore.md).

- Added actual cover and canopy bodies, tension-only lines, independent pilot extraction, reefing, opening faults and backup deployment. Recorded air and load comparisons. [Review](documentation/m2-parachutes.md).

- Added wind-relative lift, physical bank control, atmosphere and shield estimates, a carrier interruption and a replayable damage exercise through 7 km. [Review](documentation/m2-atmosphere.md).

- Matched capsule inertia and drag area to the shield, and fed accumulated sideways thrust error back into the control jets. Added a twelve-case return comparison. [Review](documentation/m2-inertia.md).

- Added a guarded deboost with a finite-burn preview, automatic or crew-commanded separation, independent capsule propellant, power transfer, shield orientation and a measured entry crossing in the simulation. [Review](documentation/m2-return.md).

- Added the crew pointing panel, sight readings, hold trim, exterior switch and shared experiment controls in source. Both launch epochs have independent light threshold checks. Desktop and browser runs are pending. [Review](documentation/m2-guide.md).

- Added orbital drift, six orientation choices, powered trim and an Earth observation that requires ten continuous seconds of stable daylight pointing. Checked pulse mass and control loss. Gravity-gradient torque remains an optional sensitivity test. [Review](documentation/m2-attitude.md).

- Added the radio consoles and interrupted reply exercises in desktop and browser source. Packet and panel logic checked. Interactive verification pending. [Review](documentation/m2-radio-controls.md).

- Added local quiet hours for the development launchers, builds, asset generators and flight benchmarks.

- Implemented direct ground passes, delayed telemetry, interrupted calls and a crew readback in the native and WASM pilots. Checked contact and prediction against a separate trajectory calculation. [Review](documentation/m2-network.md).

- Added a working cabin breaker panel, power and atmosphere warnings, deployment, solar tracking and moving sections on both platforms. Preserved earlier recordings for their own builds. [Review](documentation/m2-systems.md).

- Measured 30 packaged Mac flights, separated input and save costs from flight and added a six-minute orbital camera run. Caught one frame over 100 ms during a save. [Review](documentation/m1-performance.md).

- Recorded the missing solar arrays, service structure discrepancy and capsule shoulder residuals. Added a calibrated-view comparison for both GLBs. [Review](documentation/m2-service-survey.md).

- Added a flight-linked power, gas, thermal and humidity model with seasonal sunlight, crew demand, switchable loads, alarms, reserve power and a three-day independent comparison. [Review](documentation/m2-habitat.md).

- Added four unattended Unreal controller flights, native and WASM replay checks, exact render-size tests and an independent orbit and mass review. The runner supports offscreen Metal capture. [Review](documentation/m1-demonstrations.md).

- Optional Cinematic direction in Unreal and the browser. Continuous staging keeps the crew in frame. Build and run a standalone Mac development game with local sandboxed saves. [Review](documentation/m1-director.md).

- Open on a georeferenced India at sunrise, stop camera motion or resume a flight. Corrected cloud streaks, city light compression and the view on wide displays [Review](documentation/m1-title.md).

- Inspect the folded grid fins, hollow escape outlets, tricolour and bilingual ISRO markings on both vehicle detail levels. The crew bridge canopy clears the new hardware.

- Replay and navigate the actual flight in both clients. Change cameras, inspect a release, preserve the original and try a cutoff branch. Added the high arc exercise and report to the browser. [Review](documentation/m1-replay.md).

- Use U on Mac for immutable local recordings, loading, a flight report, restart and the high-arc instructor exercise. Reserve F5 and F9 in the development game [Review](documentation/m1-recordings.md).

- Press 4 for the live browser globe, preview a coast, follow a detached part, pinch to zoom and check geometric station passes. Render the flight atmosphere and cloud layer at map scale [Review](documentation/m1-map-web.md).

- Explore the live globe in Unreal with L. Switch paths, follow detached stages, preview coast and check geometric station passes. Compare actual orbit completion with a failed high cutoff [Review](documentation/m1-map.md).

- Model booster release with six firing nozzles per side, mass loss and torque. Inspect live discharge by motor group in the browser. Earlier flight saves remain tied to their original scenario [Review](documentation/m1-ejection.md).

- Fly over a continuous Sriharikota coast and see a thinner atmospheric rim in the morning shadow. Both clients use a four-scene Sentinel-2 mosaic and historical NASA cloud cover with moving detail. Fixed rectangular exhaust glow, bright distant vegetation, Low shadow speckling and development module loading. [Review](documentation/m1-limb.md).

- Follow either departing booster from the cryogenic stage or ride on the booster, with live altitude, speed, range and opening rate. Return automatically at the surface. [Review](documentation/m1-track.md).

- Operate the director and vehicle desks in the browser. Check a 60-second history and delayed signals, authorize and hold a launch, and recover a partial poll on reload. [Review](documentation/m1-control-web.md).

- Take the director or vehicle desk on Mac, call for readiness, inhibit launch, compare delayed signals with the live camera and resume or scrub. A frozen plot leaves the mission running. [Review](documentation/m1-control.md).

- Launch and cabin audio now follow release, distance, wind, propulsion and crew actions. Added independent levels, mute, mono, quiet and captions on both clients. [Review](documentation/m1-sound.md).

- Added the J camera, moving vent cloud, four water banks, rising side clouds and pressure-dependent jets on both clients. Verified that Unreal relinks changes to the native library. [Review](documentation/m1-plume.md).

- Added separate crew, service and lower lead motion, a hold interlock and three virtual close views. Kept earlier browser recordings when saving across a model change. [Review](documentation/m1-services.md).

- Rebuilt the four protection towers and added shared SHAR approach roads, equipment stands and site lettering at both detail levels. [Review](documentation/m1-apron.md).

- Added live browser inspection with a dedicated camera, tap selection, layer measurements and the same section code used by Unreal. [Review](documentation/m1-web-inspect.md).

- Added live Mac vehicle inspection with reversible display copies, cuts, isolation, spacing, X-ray, filters, model dimensions, source IDs and current flight readings. [Review](documentation/m1-inspect.md).

- Added the shared material-preserving section kernel and arbitrary oblique cuts with model-area measurements in the standalone lab. [Review](documentation/m1-section.md).

- Added manual access and restraint interlocks, three live instrument stations and two windows in both games. Fixed the final approach view, browser twilight, cloud drift and wire handling of signed zero. [Review](documentation/m1-ingress.md).

- Rebuilt the crew module, hatch, shroud access and seat geometry. Added a real triangle sweep and matched comparisons. [Review](documentation/m1-capsule.md).

- Added relief and georeferenced Earth, sunrise, cloud shading and lit hardware to the Mac rehearsal. Both clients use the same pad and beach controls. [Review](documentation/m1-earth.md).

- Added a walkable launch deck and working lift, assisted boarding at the hatch, protected interlocks and frame-independent movement. [Review](documentation/m1-walk.md).

- Added Mac Unreal flight and in-browser WebAssembly, movable calibration and controller tests, matched native event and pose checks and long recording support. [Review](documentation/m0-desktop.md).

- Reconstructed the Second Launch Pad, including four protection towers, lift, launch mount and two moving arms. Corrected the obstructed inspection view. [Review](documentation/m1-pad.md).

- First live browser rehearsal using local native flight, held count, seven camera modes, save and five-second branch. Added a checked Sentinel-2 site recipe. [Review](documentation/m1-browser-flight.md).

- Added isolated mission sessions, portable input recording, branching, time interlocks and a time-dependent Sun. [Review](documentation/m0-session.md).

- Integrated a rotating pad, six-degree-of-freedom primary, release events and independent orbit checks including a high suborbital failure. [Review](documentation/m1-ascent.md).

- Added checked inputs, geographic frames, drag, changing mass, body torques and conservative separation. [Review](documentation/m0-mechanics.md).

- Corrected the booster profile, interstage, aft mounts and lettering using a [comparison with ISRO photographs](documentation/m0-contours.md).

- Added a read-only [disk budget check](STORAGE.md) and free-space checks before Blender exports, web data preparation and Earth imagery downloads.

- Inspect the reconstructed stack in Three.js with component focus, sections, exploded view and an independent recorded orbit. See the [browser review](documentation/m0-browser.md).

- Added a native ideal-orbit test and independent trace checks. See the [orbit review](documentation/m0-orbit.md).
- Added the initial HLVM3, launchpad and calibration assets for inspection. See the [assembly review](documentation/m0-assembly.md).
- Defined the checkpoint and remote verification workflow for [Project-Sitara](https://github.com/Arkane-o7/Project-Sitara).
