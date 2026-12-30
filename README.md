# SITARA
### Fly an Indian spacecraft from launch through recovery

Pilot a fictional Gaganyaan rehearsal from Sriharikota. Choose assistance, steer the rocket, shed spent stages and see whether your trajectory clears Earth. Explore the vehicle, take a crew seat or run a control desk. Review a recording and fly a different branch. [SITARA](PROJECT_VISION.md) is a working title. Both the local browser and desktop clients use the C++ flight model. New controls arrive in the browser first.

## Local playable package

[Play Web 42](http://127.0.0.1:4392/flight.html) · [Fly by hand](http://127.0.0.1:4392/hangar.html) · [Low graphics](http://127.0.0.1:4392/hangar.html?backend=gl&quality=low) · [Controls](documentation/play-42.md). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-42-Handflight/serve_web.py --port 4392`. Choose **Aaroh 01 → Fly by hand**. **C** advances to a decision and pauses. **W/S** change the pitch target or **R** sets the suggested pitch once. **Enter** drops the empty boosters and later the spent first stage. When the low point clears 150 km press **X** to cut power and **4** for the orbit. **Space** runs the clock. **F2** and **F3** open photo and video modes.

[Play Web 41](http://127.0.0.1:4391/flight.html) · [Fly Sagar](http://127.0.0.1:4391/hangar.html) · [Low graphics](http://127.0.0.1:4391/hangar.html?backend=gl&quality=low) · [Return guide](documentation/sagar.md). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-41-Sagar/serve_web.py --port 4391`. Choose **My rockets → Sagar 01 → Launch → 100× → Return**. Compare **Soon** and **+30 min**. Aim for water, then **Burn to cutoff → Separate**. Press **N** twice for the hot shield. **A/D** bank and **G** levels. **N** advances through the parachutes and stops at 150 m. Press **Space** to watch splashdown. **F2** opens a photo and **F3** records video.

[Play Web 40](http://127.0.0.1:4390/flight.html) · [Fly Indu](http://127.0.0.1:4390/hangar.html) · [Low graphics](http://127.0.0.1:4390/hangar.html?backend=gl&quality=low) · [Flight guide](documentation/indu.md#web-40). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-40-Indu/serve_web.py --port 4390`. Choose **Build rocket → My rockets → Indu 01 → Launch → 100× → Fly to Moon → Depart → Closest pass → Brake → Brake now → Land**. Compare the predicted sites and release. **N** advances to the next phase. At 150 m try **Steer → Space**, **WASD**, **H** to hover and **G** to resume descent. **V** changes view. **F2** opens a photo and **F3** records.

[Play Web 39](http://127.0.0.1:4389/flight.html) · [Build a rocket](http://127.0.0.1:4389/hangar.html) · [Low graphics](http://127.0.0.1:4389/hangar.html?backend=gl&quality=low) · [Lohit flight and checks](documentation/lohit.md#web-39). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-39-Lohit/serve_web.py --port 4389`. Choose **Build rocket → My rockets → Lohit 01 → Launch → 100× → Fly to Mars → Depart**. **Space** shows the probe opening. Use **Halfway → Correct** to choose a new pass or **Approach → V** twice for the wing camera. Press **F2** for a still or **F3** to record. For orbit choose **Braking point → Brake → Brake now**.


[Play Web 38](http://127.0.0.1:4388/flight.html) · [Escape tests](http://127.0.0.1:4388/history.html) · [Low graphics](http://127.0.0.1:4388/history.html?backend=gl&quality=low) · [Offline checks](documentation/history.md#web-38). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-38-Escape/serve_web.py --port 4388`. Choose **History → 2018 → Launch**. **N** advances to a cue. **Enter** acts. In TV-D1 use **W/S** to trim pitch. Press **V** twice to watch the pad fall away. **F2** opens photo mode and **F3** records.


[Play Web 37](http://127.0.0.1:4387/flight.html) · [Take a spacewalk](http://127.0.0.1:4387/hangar.html) · [Low graphics](http://127.0.0.1:4387/hangar.html?backend=gl&quality=low) · [Offline checks](documentation/spacewalk.md#web-37). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-37-Vihari/serve_web.py --port 4387`. Choose **First flight** for a lesson or **Build rocket → My rockets → Vihari 01 → Launch → 100× → Spacewalk**. Tap **W** to move, **H** to brake and **Enter** to guide, connect, return and board. Press **V** twice near the lever to see your gloves.


[Play Web 36](http://127.0.0.1:4386/flight.html) · [Fly to the Moon](http://127.0.0.1:4386/hangar.html) · [Low graphics](http://127.0.0.1:4386/hangar.html?backend=gl&quality=low) · [Offline checks](documentation/chandra.md#web-36). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-36-Chandra/serve_web.py --port 4386`. Choose **First flight** for a lesson or **Build rocket → My rockets → Chandra 01 → Launch**. Use **100×** to orbit. Choose **Fly to Moon → Depart → Approach**. Press **V** to look down, **F2** for a photo and **F3** to record. At **Closest pass**, choose **Brake → Brake now**.

[Fly to the Moon in the development build](http://127.0.0.1:4185/hangar.html) · [Controls and checks](documentation/chandra.md). From main with prepared inputs run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **My rockets → Chandra 01 → Launch**, then **100×** to Earth orbit. Pick **Fly to Moon → Depart → Approach**. Try **V** near the sunlit craters. Choose **Closest pass → Brake → Brake now** for lunar orbit.
[Play Web 35](http://127.0.0.1:4385/flight.html) · [Dock satellites](http://127.0.0.1:4385/hangar.html) · [Low graphics](http://127.0.0.1:4385/hangar.html?backend=gl&quality=low) · [Offline checks](documentation/saathi.md#web-35). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-35-Saathi/serve_web.py --port 4385`. Choose **First flight** for a lesson or **Build rocket → My rockets → Saathi 01 → Launch**. Use **100×** to orbit. Deploy and watch the nose open, then **20×** to reach the hold. **W/S** move closer or away, **H** brakes and **Enter** docks. Try **V** for a close view, **F2** for a photo and **F3** for video.


[Play Daybreak](http://127.0.0.1:4383/flight.html) · [Low graphics](http://127.0.0.1:4383/flight.html?backend=gl&quality=low) · [Build a rocket](http://127.0.0.1:4383/hangar.html) · [Review before and after](http://127.0.0.1:4382/) · [Scene notes and test results](documentation/daybreak.md)

Launch Web 34c from the main checkout with `python3 artifacts/package/Sitara-Web-34c-Daybreak/serve_web.py --port 4383`. From the extracted ZIP use `python3 serve_web.py --port 4383`. Keep the same port and browser profile for local saves. **First flight** offers guidance. Press **A** on the title for assembly or use the [orbital bookmark](http://127.0.0.1:4383/flight.html?shot=orbit).

For the separate local Unreal Development build on this Mac, run `open "artifacts/package/Sitara-Mac-Daybreak-2/Mac/Launch SITARA.command"`. It includes the revised flotation mesh and uses the Unreal renderer. The workshop is in the browser edition.

### Previous package

[Play Web 33](http://127.0.0.1:4373/flight.html) · [Build rocket](http://127.0.0.1:4373/hangar.html) · [Low graphics](http://127.0.0.1:4373/flight.html?backend=gl&quality=low) · [Offline notes](documentation/web-33-hangar.md). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-33-Hangar/serve_web.py --port 4373`. Start **First flight** and press **Space**, or **Build rocket**, launch Aaroh 01 and look back along the stack with **V** twice. Use **4** for the map, **F2** for a photo and **F3** to record.

## Fly two historical tests

[Fly the historical tests](http://127.0.0.1:4185/history.html) · [Low graphics](http://127.0.0.1:4185/history.html?backend=gl&quality=low) · [Controls and evidence](documentation/history.md). Run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force` from main. Choose **History → 2018 → Launch**. **N** advances to a cue. **Enter** separates, then opens the mains at the next cue. Fly **TV-D1** with **W/S** for trim. Use **V** twice to look down the stack.

## Build and fly your own rocket

[Dock two satellites](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Control guide](documentation/hangar.md#dock-a-pair) · [Comparison](documentation/saathi.md). Run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force` from main. Choose **My rockets → Saathi 01 → Launch**, then **100×**. At orbit deploy the twins, use **20×** to reach the hold, **V** to see B, **W/S** to close or back away and **H** to brake. **Enter** guides the approach. Try **F2** for a still just before contact or **F3** for a recording. Transfer power and undock.

[Build a rocket](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Hangar guide](documentation/hangar.md). From the project root run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Launch Aaroh 01. Press **W** to nose forward and **G** to hand back to guidance. Use **3** for 20×, **1** for 1×, **4** for the map and **Space** to pause. Press **V** to change views, **F2** to take a photo or **F3** to record. See both boosters leave at T+135. Choose **Raise the orbit** and press **P** at engine cutoff to [plan two burns](documentation/hangar.md#change-orbit). Choose [Fleet](documentation/hangar.md#share-a-mission-clock) to launch another craft and switch with **L**.

## Fly reentry from the cockpit

[Play with the new light](http://127.0.0.1:4380/flight.html) · [Sunset](http://127.0.0.1:4380/flight.html?shot=orbit) · [Before and after](http://127.0.0.1:4382/). From main use `npm --prefix .local/mission-light/web run dev -- --port 4380 --force` with this prepared worktree. The local review runs from `python3 -m http.server --bind 127.0.0.1 --directory artifacts/review/Sitara-Daybreak 4382`.

[Fly reentry from your seat](http://127.0.0.1:4185/flight.html?practice=entry) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=entry&backend=gl&quality=low) · [Flight guide](documentation/entry-piloting.md#from-the-cockpit). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → X**. Tap **LEFT** three times. Choose **2** for 10×. At blackout compare the two estimated misses and choose **LEVEL**. **8** changes instruments. Use **F2** for a photo, **F3** to record and **F5** to save. Web-32 predates this display.

## Fly the revised capsule

[Fly the new capsule](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Cover and flight checks](documentation/capsule-cover.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **P → 5 → Enter**, then **1** to watch the cover lift away at real speed. Try **P → 2 → Enter** from the title for night reentry. Use **U** for a clear view, **F2** for a photo and **F3** to record. Web-32 retains the earlier geometry.

## Learn to fly

[Open First flight](http://127.0.0.1:4491/flight.html) · [Low graphics](http://127.0.0.1:4491/flight.html?backend=gl&quality=low) · [Controls and verification](documentation/first-flight.md)

From a prepared checkout run `python3 tools/quiet.py --check && cd web && node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort --port 4491`. Choose **First flight**, start with **Space**, hold **W** briefly after liftoff and release. Try **4** for the orbit map. **?** pauses for help. **Full panel** restores detailed instruments. **Quick launch** starts at T−5 without tips. During automatic transfer, choose **Fast forward** to request up to 1000×. After splashdown, follow highlighted recovery actions or choose a different available order.

## Play Web-32 Pointing

[Play Web-32 Pointing](http://127.0.0.1:4368/flight.html) · [Low graphics](http://127.0.0.1:4368/flight.html?backend=gl&quality=low) · [Steer into orbit](http://127.0.0.1:4368/flight.html?practice=burn) · [Offline guide](documentation/web-32-pointing.md). From main run `python3 .local/crew-loop/artifacts/verify/launch32-02/Sitara-Web-32-Pointing/serve_web.py --no-open --port 4368`. Press **F** to launch. Use **W/S**, **A/D** and **Q/E** for pitch, yaw and roll. Try **P → 9 → Enter → R → X** from the title to fly the service module from your seat. At zero seconds press **Enter** to ignite. Press **8** twice, hold **W** for five seconds and release. Check the jets bring the nose back on course. Press **8** for timing, **3** to speed up and **Enter** at zero speed error to cut. **F2** frames a photo and **F3** records while flying.

## Previous build · Web-31 Cockpit

[Play Web-31 Cockpit](http://127.0.0.1:4367/flight.html) · [Low graphics](http://127.0.0.1:4367/flight.html?backend=gl&quality=low) · [Practise cutoff](http://127.0.0.1:4367/flight.html?practice=upper) · [Offline guide](documentation/web-31-cockpit.md). From main run `python3 .local/crew-loop/artifacts/verify/launch31-03/Sitara-Web-31-Cockpit/serve_web.py --no-open --port 4367`. Press **F** to fly and **X** to sit at the controls. Once airborne tap **W + A** and release. Watch the nose follow the command. Select **MAN SEP** and press **STAGE** when the boosters are spent. Use **8** to change instruments. To fly the last 20 seconds of the upper burn, choose **P → 0 → Enter → X** at the title. Aim for zero speed error and press **CUT**. **F2** pauses for a photo and **F3** records while you fly.

## Previous build · Web-30 Drift

[Play Web-30 Drift](http://127.0.0.1:4366/flight.html) · [Low graphics](http://127.0.0.1:4366/flight.html?backend=gl&quality=low) · [Offline guide](documentation/web-30-drift.md). From main run `python3 .local/crew-loop/artifacts/verify/launch30-01/Sitara-Web-30-Drift/serve_web.py --no-open --port 4366`. Press **F** to fly HLVM3. Once airborne tap **W** to pitch. Press **V** to stage manually and **Enter** to release the spent boosters. **X** takes you to your seat. Try **P → 1 → Enter** from the title, then **B** to unbuckle, **W** to push off and **A** at the rail to cross the cabin. Use **Z** to look out, **B** to return and **R** to steer once secured. **F2** opens photo mode. **F3** records while you fly.

## Try the development build
[Meet a spacecraft](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Setu controls](documentation/setu.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Meet a spacecraft → Launch → 100×**. At orbit choose **Build second rocket**, launch again and select **Choose target → Meet**. Try **+5 min** and **225 m**. Start the transfer and tap **N** through arrival. **X** stops the transfer. **Space** lets time run, **4** toggles the map, **F2** takes you to photo mode and **F3** records. Use **5** to reverse the [formation view](documentation/setu.md#formation-camera).


[Fly the transfer](http://127.0.0.1:4185/flight.html?practice=burn) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=burn&backend=gl&quality=low) · [Flight camera checks](documentation/transfer-view.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → R**, stay outside and press **Enter** when the ignition clock reaches zero. Hold **W + D** briefly. Release to see the nose settle. Use **8** for Nav and **5** for Flight. Select **3** to speed up and press **Enter** at zero speed error. **F2** frames a photo and **F3** records as you fly. Web-32 has the earlier exterior view.

[Steer into orbit](http://127.0.0.1:4185/flight.html?practice=burn) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=burn&backend=gl&quality=low) · [Flight guide](documentation/service-steering.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → R → X**. At zero seconds press **Enter**. Press **8** twice and hold **W** for five seconds. Release to align the nose with the orbit. Press **8** for timing and **3** to speed up. At zero speed error press **Enter** to cut. **F2** frames a still and **F3** records during flight. Web-31 predates this steering mode.

[Fly HLVM3](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Opening and handover checks](documentation/first-input.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F → X** from the title. After ignition tap **W** and watch the nose follow the white command marker. **Shift+X** shows the crew. **F2** opens photo mode and **F3** records. On a fresh start the game can prepare the pad while you read the title. You can press **F** straight away.

[Catch the rail](http://127.0.0.1:4185/flight.html?practice=orbit) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=orbit&backend=gl&quality=low) · [Cabin controls](documentation/m3-mobility.md#catch-the-rail). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → B → W**. At the rail use **A** to push off, **F** to catch halfway and **H** to finish crossing. **Z** looks out. **B** returns to your seat. **F2** opens photo mode and **F3** records. Web-31 predates the new gloves and finger movement.

[Fly the last 20 seconds of the upper burn](http://127.0.0.1:4185/flight.html?practice=upper) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=upper&quality=low&backend=gl) · [Orbit from the seat](documentation/cockpit.md#reach-orbit). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Use **Enter → X**. Cut at zero speed error. In Transfer, press **V** for manual control and **3** to speed up. Press **Enter** at zero seconds and again at zero speed error. To replay a missed attempt choose **Rewind burn → Branch → Fly from here**.

[Try cockpit guidance](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Read the instrument](documentation/cockpit.md#fly-the-reference). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F → X**. Once airborne, briefly hold **W + A**. Watch the white command move ahead of the amber nose. **8** cycles the instrument pages, **Shift+Q** changes seats and **Q/E** roll under pilot control. **F2** opens photo mode and **F3** records the flight. Web-30 predates these cockpit changes.

[Fly from the cockpit](http://127.0.0.1:4185/flight.html) · [Start at the hatch approach](http://127.0.0.1:4185/flight.html?arm=1) · [Instrument guide](documentation/cockpit.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**, then **X**. Use **HOLD** under the display to stop the countdown. **RESUME** continues. Tap **W** after release, select **MAN SEP** and wait for **STAGE** at booster burnout. **F2** opens photo mode. **F3** records your flight. The offline Web-30 package predates the clickable keys.

[Fly HLVM3](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Flight controls](documentation/piloting.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**. The launch guide shows the current controls. After liftoff tap **W** to pitch forward and release to follow guidance. Use **V** to stage by hand, **Enter** to release the boosters once spent and **X** for your seat. **F2** opens photo mode. **F3** records during flight.

[Move in First orbit](http://127.0.0.1:4185/flight.html?practice=orbit) · [Cabin guide](documentation/m3-mobility.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, then **B** to unbuckle. **W** pushes off. At the rail, **A** sends you across to 03. Try **F** to catch, then **H** for assistance. **X** changes the view, **Z** looks out above the seats and **B** brings you back. When secured, use **R** to steer the module. **F2** takes you to photo mode and **F3** starts or stops recording.

[Play Web-29 Career](http://127.0.0.1:4365/flight.html) · [Low graphics](http://127.0.0.1:4365/flight.html?backend=gl&quality=low) · [Checks](documentation/web-29-career.md). From main run `python3 .local/crew-loop/artifacts/verify/launch29-01/Sitara-Web-29-Career/serve_web.py --no-open --port 4365`. Use **F** to fly HLVM3 at dawn, **C** at the title for five exercises or **P** to practise a phase. Try **P → 2 → Enter**. Tap **Q** three times and use **R** at blackout. After landing press **F6** to compare your flight with the forecast. Use **F2** for photo mode or **F3** to record while flying.

[Walk the access arm](http://127.0.0.1:4185/flight.html?arm=1) · [Low graphics](http://127.0.0.1:4185/flight.html?arm=1&quality=low&backend=gl) · [Checks](documentation/m1-ingress.md#keeping-the-turn-in-view). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Begin mission**. Hold **W** to approach the hatch and release. Press **O** and wait until the inner cover clears. Press **F** and follow the turn over the headrests into the seat. Press **B** to fasten and **O** to seal the hatch. **X** changes cameras, **F2** opens photo mode and **F3** records while flying. The offline Web-30 copy predates this timing change.

[Try a banked entry](http://127.0.0.1:4185/flight.html?practice=entry) · [Read your landing](documentation/entry-piloting.md#flight-log). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, tap **Q** three times, then **2** for 10×. At blackout press **R** to level. After splashdown **F6** compares your first contact with the target and the forecast made at ignition. **Rewind entry → Branch → Fly from here** lets you try another bank. Web-28 predates the new log.

[Astronaut career](http://127.0.0.1:4185/flight.html) · [Five exercises](documentation/career.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **C**, start **Launch watch**, then press **Enter** three times. Press **H**, wait at least three simulated seconds, then press **H** again. Each qualification opens another exercise. **F** still puts you at T−5 immediately and **P** opens all practice flights. Use **F2** for a still and **F3** to record while flying. Web-28 predates career.

[Bring the crew aboard](http://127.0.0.1:4185/flight.html) · [Recovery checks](documentation/deck-performance.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **P → 4 → Enter**. Transfer to ship, haul in and latch the fixture. Close the gate, drain the well and equalize pressure. Open the hatch, choose the seats in any order and wait for each transfer. **F8** opens replay. **F** at the title still launches HLVM3.

[Climb through dawn](http://127.0.0.1:4185/flight.html) · [High cloud checks](research/earth.md#dawn-cirrus). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**, tap **W** after liftoff and release to let guidance recover. Press **F2** for a still against the horizon. **Esc** returns you to the rocket. For the climb, **C** changes the view and **U** clears the HUD. Web-28 predates this sky.

[Fly in the new light](http://127.0.0.1:4185/flight.html) · [Launch-site comparisons](documentation/m2-groves.md#light-on-the-tree-line). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Fly HLVM3** or press **F**. Hold **W** briefly at T+2, release, then press **F2** to frame the stack, the floodlit arms and the dark grove beyond. **Esc** returns to flight. **F3** records a clip in supported browsers.

[Fly to the equator](http://127.0.0.1:4185/flight.html?practice=orbit) · [Coast controls and checks](documentation/coast.md). From the main checkout run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → 1 → 4 → J**. Choose **Equator ↓** with **A/D**, then **W** for a four-minute approach. Press **Enter** to coast, or again to cancel. On approach choose **Orbit burn**, align **Normal**, return to the map with **V**, then use **J** and **S** to coast to the crossing. You decide when to ignite and cut. Web-28 below predates this control.

## Play Web-28 Tilt

[Fly](http://127.0.0.1:4364/flight.html) · [Low graphics](http://127.0.0.1:4364/flight.html?quality=low&backend=gl) · [Upper stage](http://127.0.0.1:4364/flight.html?practice=upper) · [First orbit](http://127.0.0.1:4364/flight.html?practice=orbit) · [Entry](http://127.0.0.1:4364/flight.html?practice=entry)

Run `python3 .local/crew-loop/artifacts/verify/launch28-01/Sitara-Web-28-Tilt/serve_web.py --no-open --port 4364` from main. For offline play extract `.local/crew-loop/artifacts/package/Sitara-Web-28-Tilt.zip` and follow [the launch guide](documentation/web-28-tilt.md). Keep the terminal running during play.

Press **F** to launch. Steer with **W/S**, **A/D** and **Q/E**, choose assistance with **R** and select manual staging with **V**. Press **Enter** when ready to separate. **I** opens inspection, **3** cuts through the rocket and **I** returns to the controls. **F2** pauses for photos and **F3** toggles video.

Try **P → 1 → Enter → V → Q** from the title. Pick a direction with **A/D**, align with **Enter**, then press **Enter** again when locked to [change your orbit](documentation/plane-change.md). Use **4** to watch the burn outside. Cut early with **Enter** and compare your tilt with the plan.

## Play Web-27 Pilot

[Fly](http://127.0.0.1:4363/flight.html) · [Low graphics](http://127.0.0.1:4363/flight.html?quality=low&backend=gl) · [Practice cutoff](http://127.0.0.1:4363/flight.html?practice=upper) · [First orbit](http://127.0.0.1:4363/flight.html?practice=orbit) · [Entry](http://127.0.0.1:4363/flight.html?practice=entry) · [Manual and verification](documentation/web-27-pilot.md)

Press **F** to fly. Steer with **W/S**, **A/D** and **Q/E**. Use **R** for assistance, **V** for manual staging and **Enter** to separate a ready stage. After upper ignition, **V** selects manual engine cutoff. **F2** takes you into Photo. **F3** records while you fly.

Try **P → 0 → Enter** to practice the final seconds of thrust. Open the map with **4**, cut with **Enter** near zero speed error and see whether your orbit holds. For a return from orbit use **P → 1 → Enter**, then **1**, **N**, **Plan day three** and **4**. Compare Route with Landing before committing. **P → 2 → Enter** practices entry.

From main run `python3 .local/crew-loop/artifacts/verify/launch27-01/Sitara-Web-27-Pilot/serve_web.py --no-open --port 4363`. The local ZIP in .local/crew-loop/artifacts/package includes both guides. Browser saves are separate on each port.

## Play Web-26b Return

[Fly](http://127.0.0.1:4362/flight.html) · [Low graphics](http://127.0.0.1:4362/flight.html?quality=low&backend=gl) · [Practice entry](http://127.0.0.1:4362/flight.html?practice=entry) · [Controls and test results](documentation/web-26-return.md)

Press **F** to pilot HLVM3. Fly with **W/S**, **A/D** and **Q/E**. **R** changes assistance and **V** selects manual staging. Press **Enter** for a ready stage. Use **4** for the map and **8** for Nav. **F2** frames a photo. **F3** records while you fly.

To land, use **P → 2 → Enter** on the title. Tap **Q** three times, then try **R** at blackout. Read your miss at splashdown. Try **Rewind entry → Branch → Fly from here** to compare the other approach.

Run `python3 .local/crew-loop/artifacts/verify/launch26b-01/Sitara-Web-26b-Return/serve_web.py --no-open --port 4362` from the main checkout. The local ZIP in .local/crew-loop/artifacts/package contains a launcher, short guide and full flight manual. Each port has separate saves.

## Play Web-25 Orbit

[Play Web-25 Orbit](http://127.0.0.1:4360/flight.html) · [Low graphics](http://127.0.0.1:4360/flight.html?backend=gl&quality=low) · [First orbit](http://127.0.0.1:4360/flight.html?practice=orbit) · [Package checks](documentation/web-25-orbit.md)

- Press **F** to fly HLVM3. Use **W/S**, **A/D** and **Q/E** to pitch, turn and roll. **R** changes the assistance. **V** takes over staging. Use **8** for Nav and **4** for the map.
- [Practice insertion](http://127.0.0.1:4360/flight.html?practice=burn) starts in Transfer under manual control. Press **3** for fast time and **Enter** when each cue reaches zero.
- [Start in orbit](http://127.0.0.1:4360/flight.html?practice=orbit) with **Enter**. Press **R** to fly with jets or **V** to [change your orbit](documentation/piloting.md#change-your-orbit). Compare a prograde burn with a retrograde burn. Watch the fuel and check the plan against your result.
- **Shift+X** visits the cabin. **X** returns to instruments. **F2** frames a picture and **F3** records while you fly.

Extract the full ZIP from `.local/crew-loop/artifacts/package/Sitara-Web-25-Orbit.zip`. In its folder run `python3 serve_web.py` or add `--low`. The default port is 4179. On this Mac the tested extraction restarts from main with `python3 .local/crew-loop/artifacts/verify/launch25-01/Sitara-Web-25-Orbit/serve_web.py --no-open --port 4360`. Each port has separate saves. [Web-24 Crew](documentation/web-24-crew.md), [Web-23 Insertion](documentation/web-23.md) and [Web-22 Flight](documentation/browser-week.md#web-22-flight) remain available. Chrome on this Mac is the tested platform.

For the live crew cameras run `npm --prefix web run dev -- --port 4350` in the source checkout and [open Flight](http://127.0.0.1:4350/flight.html). Choose **Fly**, press **Shift+X** for the cabin, **X** for instruments, **F2** to frame a photo or **F3** to record. Camera choices are also on the flight display.

## Play the browser build

[Tilt your orbit](http://127.0.0.1:4185/flight.html?practice=orbit) · [Controls and tests](documentation/plane-change.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, then **V → Q**. Choose **Normal** or **Anti-normal** with **A/D**. Press **Enter** to align, **2** to turn faster, **1** for real time and **Enter** again to ignite. Press **Enter** to cut early. Compare your measured tilt with the planned one.

[Slice the rocket](http://127.0.0.1:4185/flight.html) with [faster live sections](documentation/live-sections.md). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **F**, **Space**, **I**, **3**. Drag the cut through the propellant tanks, use the arrows on the slider, press **I** or **Esc** to return and **Space** to resume. Steer with **W/S** after ignition.

[Watch the CE20 cut off](documentation/upper-light.md) in the [development flight](http://127.0.0.1:4185/flight.html?practice=upper). Press **Enter**, drag to see the nozzle against space and use **Enter** at zero speed error. To ride a booster, start with **F**, choose **West booster**, press **V** and use **Enter** at T+136 s. The four readings switch to the departing stage. Web-27 retains the earlier effect.

[Practice upper cutoff](http://127.0.0.1:4185/flight.html?practice=upper) with the [revised CE20](documentation/ce20.md). From main use `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, then **I**. Pause for a closer look. Choose **Cryogenic stage → Isolate → CE20 engine → Filter** and select **Section**. **I** returns you to the ship. Resume and cut near zero speed error. The ship keeps flying in inspection unless paused.

[**Plan the return**](http://127.0.0.1:4185/flight.html?practice=orbit) in the development build. Press **Enter**, **1** for real time, then **N** for Return to Earth. Choose **Plan day three** and **4** for the [return map](documentation/return-map.md). Pick **Landing** to see the recovery area. **N** returns to the orders. Compare the earlier pass before choosing. This needs the current Wasm pilot and `shore.bin` in the [web inputs](tools/web_data.py).

[**Practice C32-G cutoff**](http://127.0.0.1:4185/flight.html?practice=upper) runs in the development build. From main use `npm --prefix .local/crew-loop/web run dev -- --port 4185`. Press **Enter** to start or use **P → 0 → Enter** from the title. Cut with **Enter** as speed error reaches zero. Try **4** to watch the trajectory, **3** to speed through the coast and **Rewind cutoff** after a miss. [Piloting, assumptions and tests](documentation/upper-cutoff.md).

[**Fly the entry**](http://127.0.0.1:4185/flight.html?practice=entry) in the development game. Press **Enter**, tap **Q** three times for 45° left, then use **R** to level at blackout. **E** banks right. Watch the amber arrow follow your request. Compare **Hold** with **Level** on the landing plot as the capsule turns. Press **1** for real-time airflow in Chase or **X** for the seat. **F3** starts and stops a recording. Use **U** for a clear view of the [moonlit descent](research/moon.md) and tap it again to check **Miss** at splashdown. Choose **Rewind entry → Branch → Fly from here** to try again. The [entry guide](documentation/entry-piloting.md) shows both outcomes.

The [development service jets](documentation/service-light.md) use 16 small outlets for steering and five main engines for orbital burns. Choose First orbit, **Enter**, **R**, then hold **W**. The local Web-25 ZIP predates this effect.

[**Fly HLVM3**](http://127.0.0.1:4185/flight.html) · [Low graphics](http://127.0.0.1:4185/flight.html?backend=gl&quality=low) · [Skip to T−5](http://127.0.0.1:4185/flight.html?fly=1) · [Practice insertion](http://127.0.0.1:4185/flight.html?practice=burn) · [Controls and verification](documentation/piloting.md)

On the development Mac, run `npm --prefix .local/crew-loop/web run dev -- --port 4185` from the main checkout. Open the link above and select **Fly HLVM3** or press **F**. Choose **Begin mission** to play from the pad. Browser addresses have separate local saves.

- **W / S** pitch forward or back. **A / D** steer left or right. **Q / E** roll. In assisted flight, release to return toward guidance. **R** cycles direct, automatic and assisted control. These are game controls for a fictional sandbox.
- In the [development build](documentation/piloting.md#read-the-climb), use **5 / 6 / 7** for flight, fuel and orbit. Press **8** for [Nav](documentation/piloting.md#attitude-and-velocity) and **8** again to switch between surface and inertial motion. Tap the blue tab on small screens. After missing orbit, choose **Rewind ascent** and then **Branch → Fly from here** to try a different turn.
- **V** toggles manual stages. **Enter** executes a ready stage. Try releasing the two boosters after burnout, then return to automatic staging. **4** opens the orbit map. **Space** pauses. **F5** saves. **F8** opens review.
- For a one-minute exercise in the development build press **P**, **9**, **Enter** and then **3**. Follow the burn prompts. During Transfer in a full flight, press **V** for a [manual service burn](documentation/piloting.md#time-the-service-burn). Check **4** for the map. **Enter** starts at your chosen time and cuts when pressed again. Aim for zero on each cue.
- [Turn in orbit](http://127.0.0.1:4185/flight.html?practice=orbit) in the development build. Choose **First orbit**, **Enter**, then **R**. Hold **W** for four seconds and release. Watch the jets brake and hold, check fuel with **6**, then use **R** again to drift. See [the steering guide](documentation/piloting.md#turn-in-orbit).
- [Change your orbit](documentation/piloting.md#change-your-orbit) in First orbit. Press **V** to compare a coast with a 60-second burn. Use **Enter** to align, again to ignite when ready, and again to cut early. **4** moves out to see the engines.
- Watch the [sunrise](documentation/ascent-dawn.md) on the stack between T+110 and +135 in the development build. For a [staging video](documentation/ascent-dawn.md#countdown-and-separation-retest), start **F3** near +107. After the boosters separate, use **X** to switch from the quiet exterior to the audible cockpit. Stop with **F3**.
- **C** changes cameras. **X** switches to the crew. **U** hides or restores the display.
- **F2** freezes the view. Drag to reframe, use **+ / −** to zoom, then **Save photo**. **Esc** returns to play. **F3** starts or saves a live video of your flight. You can keep flying while it records. The [capture notes](documentation/piloting.md#photos-and-video) explain sound, formats and limits. The optional **Film editor** on the title screen opens a separate rehearsal.

## Optional camera and replay builds

[**Direct Web-21 India**](http://127.0.0.1:4338/flight.html?film=india&reel=flight) · [Low](http://127.0.0.1:4338/flight.html?film=india&reel=flight&quality=low&backend=gl) · [Build and checks](documentation/director.md#web-21-india)

Choose **Play reel**. Watch for the delayed roar, booster release, a daylight view over the strait, the observer at the window and Indian cities after dark. Press **Esc** to pause. Use **Edit → Build a reel → Cue** to adjust a shot and **Export reel → WebM only → Render movie** for a clean copy. Choose **WAV mix + separate tracks** for the audio ZIP.

From the main checkout on the development Mac, restart with `python3 .local/crew-loop/artifacts/verify/launch21-01/Sitara-Web-21-India/serve_web.py --film --no-open --port 4338`. For a separate extraction, run `python3 serve_web.py --film` in its directory. Add `--low` for WebGL 2. Keep the same port to reopen browser saves, or export a project file first.

[**Follow the swimmer**](http://127.0.0.1:4185/flight.html?film=swim&preroll=5) · [Low](http://127.0.0.1:4185/flight.html?film=swim&preroll=5&backend=gl&quality=low) · [Shot and checks](documentation/director.md#alongside-the-swimmer)

Press **Play** for the cut from boat to swimmer. Pause with **Space**. Under **Camera**, choose **Switch sides for all swimmer keys** for a reverse angle. Save the project or undo the change. Restart this preview from the main checkout with `npm --prefix .local/crew-loop/web run dev -- --port 4185`. The packaged Web-21 above predates this camera.

[**Night recovery preview**](http://127.0.0.1:4185/flight.html?film=boat&preroll=3) · [Low](http://127.0.0.1:4185/flight.html?film=boat&preroll=3&backend=gl&quality=low) · [Light and measurements](documentation/m2-boat-view.md#night-recovery)

Start from the development checkout with `npm --prefix web run dev -- --port 4185`. From main use `npm --prefix .local/crew-loop/web run dev -- --port 4185` for that checkout. Press **Play**. The rehearsal work light follows the boat as the swimmer approaches the capsule. Press **H** for a clean view or **Space** to pause.

[**Direct Web-20 Window**](http://127.0.0.1:4337/flight.html?film=window&reel=flight) · [Low](http://127.0.0.1:4337/flight.html?film=window&reel=flight&quality=low&backend=gl) · [Launch and checks](documentation/director.md#web-20-window)

Choose **Play reel** for 23 seconds from ignition to the observation window. Tap or press **Esc** to pause. Use **Edit → Build a reel → Cue** to change a shot, or **Export reel → WebM only → Render movie** to save a take. From main restart with `python3 .local/crew-loop/artifacts/verify/launch20-04/Sitara-Web-20-Window/serve_web.py --film --no-open --port 4337`. From a new extraction run `python3 serve_web.py --film` in the launcher folder. Add `--low` for WebGL 2. Each port has separate browser saves.

[**Direct the India cut**](http://127.0.0.1:4185/flight.html?film=india&reel=flight) · [Low](http://127.0.0.1:4185/flight.html?film=india&reel=flight&quality=low&backend=gl) · [Frame the coast](http://127.0.0.1:4185/flight.html?film=india) · [Night pass](http://127.0.0.1:4185/flight.html?film=longpass)

Start development from the main checkout with `npm --prefix .local/crew-loop/web run dev -- --port 4185`. Choose **Play reel** with **Hide editor** checked. In 37 seconds the tracker follows ignition, the crew watches Earth between two passes over India, then Chennai and Bengaluru light up. **Scenes** jumps to either pass. Use the virtual orbital camera to track latitude and longitude on the spinning Earth. [Shots and verification](documentation/director.md#india-from-orbit).

[**Play the 23-second flight**](http://127.0.0.1:4185/flight.html?film=window&reel=flight) · [Low](http://127.0.0.1:4185/flight.html?film=window&reel=flight&backend=gl&quality=low) · [Shorter launch](http://127.0.0.1:4185/flight.html?film=launch&reel=flight). Choose **Play reel**. The first screening briefly prepares the camera views. Tap the picture or press **Esc** to pause and return. Use **H** for a clean view from the editor. The range lens holds long enough for the roar to arrive. Cut inside, watch the boosters separate and look out with the starboard crew member. Choose **Edit → Build a reel**, select a clip and **Cue** to change its keys. Restart from main with `npm --prefix .local/crew-loop/web run dev -- --port 4185`.

From the flight link choose **Export reel → WebM only → Render movie**. Select 1280 × 720, 24 fps and 180° to match the High take. Try 960 × 540, 20 fps and Instant exposure on Low. The video-only option starts over after Stop. Choose **WebM movie + PNGs + WAVs** to keep editable sources and allow verified frame reuse. [Export checks](documentation/director.md#direct-webm).

[**Frame the crew in orbit**](http://127.0.0.1:4185/flight.html?film=window&preroll=5) · [Low](http://127.0.0.1:4185/flight.html?film=window&preroll=5&backend=gl&quality=low). In a running development checkout, press **Play** to go from the starboard portrait to the window sightline. **Camera → Mount** offers a wide view, three portraits and both side windows. Restart the prepared crew checkout from main with `npm --prefix .local/crew-loop/web run dev -- --port 4185`. Rebuild the pilot, meshes and web data first in a fresh checkout. The cockpit stays shielded until the escape cover clears the individual windows. These crew angles use reconstructed interiors. The Web-19 package below predates them.

[**Direct Web-19 Reel**](http://127.0.0.1:4336/flight.html?film=junction&preroll=3) · [Low](http://127.0.0.1:4336/flight.html?film=junction&preroll=3&quality=low&backend=gl) · [Window scene](http://127.0.0.1:4336/flight.html?film=window) · [Reel controls](documentation/director.md#build-a-reel)

Restart Web-19 from main with `python3 .local/crew-loop/artifacts/verify/film217/Sitara-Web-19-Reel/serve_web.py --no-open --port 4336`. Start at the junction. Choose **Edit → Build a reel → Add 7 highlights → Play reel**. Select a clip and choose **Earlier** or **Later**, then **Export reel**. Try a short section at 960 × 540 before committing to a larger output. Use Flight files to transfer work between ports.

[**Direct Web-18 Campaign**](http://127.0.0.1:4335/flight.html?film=junction&preroll=3) · [Low](http://127.0.0.1:4335/flight.html?film=junction&preroll=3&quality=low&backend=gl) · [Start at ignition](http://127.0.0.1:4335/flight.html?film=launch) · [Package checks](documentation/director.md#web-18-campaign)

Restart the Web-18 extraction from main with `python3 .local/crew-loop/artifacts/verify/film197/Sitara-Web-18-Campaign/serve_web.py --no-open --port 4335`. Press **Space** to cross the turnback. Choose **Scenes → Suit room** or **Ignition** on the same recording. The ground timing, telescope site and loading choreography are estimates. For a short cut try **Export → WebM movie**, ticks 114899–115019, active camera sound, 960 × 540 at 24 fps and a 180° shutter. Use Flight files to move saves between ports.

[**Open the development preview**](http://127.0.0.1:4185/flight.html?film=junction&preroll=3) · [Low preview](http://127.0.0.1:4185/flight.html?film=junction&preroll=3&quality=low&backend=gl) · [Edit a reel](documentation/director.md#build-a-reel) · [Alternate camera takes](documentation/director.md#alternate-angles)

Choose **Edit → Build a reel → Add 7 highlights → Play reel** to jump from the booster lift to the junction, crew and ascent. Use **Export reel** for a movie with separate tracks. Press **Space** on the main timeline to play the last three seconds before the turnback and cut to the elevated camera. Preview **Ground · Reverse** at **Approach to the pad** for the view over the deck. Choose **Scenes → Suit room** or **Ignition** to jump ahead on that recording. Ground timings and the pier are estimates. Restart from the main checkout with `cd .local/crew-loop/web && npm run dev -- --port 4185`. Save before page reloads.

[**Direct Web-17 Shutter**](http://127.0.0.1:4334/flight.html?film=launch) · [Use WebGL 2 Low](http://127.0.0.1:4334/flight.html?film=launch&quality=low&backend=gl) · [Export checks](documentation/director.md#web-17-shutter)

Restart the Web-17 extraction from the main checkout with `python3 .local/crew-loop/artifacts/verify/film168/Sitara-Web-17-Shutter/serve_web.py --no-open --port 4334`. Choose **Shots → Use three-shot launch**, then **Sound → Range microphone**. Render ticks 1198–1530 as WebM at 960 × 540, 23.976 fps with a 180° shutter. Try 1198–1314 at 24 fps for a short test. Keep the tab open during export.

[**Play Web-16b Cobalt**](http://127.0.0.1:4356/flight.html) · [Film the launch](http://127.0.0.1:4356/flight.html?film=launch) · [Rehearse the return](http://127.0.0.1:4356/flight.html?shot=descent) · [View the footage and checks](documentation/cobalt.md#web-16b-cobalt)

Restart the Web-16b extraction with `python3 artifacts/package/Sitara-Web-16b-Cobalt/serve_web.py --no-open --port 4356`. Ports use separate browser saves. Transfer saves with Flight files.

[Fly Web-16 Cobalt](http://127.0.0.1:4355/flight.html) or [direct a rehearsal](http://127.0.0.1:4355/flight.html?film=launch). Press **P** for automatic cameras in flight and **U** to hide or restore the instruments. Restart the verified extraction with `python3 artifacts/package/Sitara-Web-16-Cobalt/serve_web.py --no-open --port 4355`. [Capture notes](documentation/cobalt.md#web-16-cobalt).

[Render a launch](http://127.0.0.1:4185/flight.html?film=launch) with **Shots → Use three-shot launch**. Select the range microphone. For the movie use ticks 1198–1530, 960 × 540, 23.976 fps and 180° shutter. [Camera timing and tested limits](documentation/director.md#shutter-timing).

[Isolate the receiver](http://127.0.0.1:4185/flight.html?film=launch) from **Scenes → Orbit confirmed**. Select **Sound → Crew seat** and export the WAVs at ticks 195518–195548. [Radio controls and verification](documentation/director.md#crew-receiver).

[Watch the launch](http://127.0.0.1:4185/flight.html?film=launch) with **Scenes → Ignition** and **Space**. **Scenes → Booster release** leads into an aft view. See [film controls](documentation/director.md#cobalt-with-the-editor) and the development launch command below.

[Grade a shot](http://127.0.0.1:4185/flight.html?film=launch) in **Camera → Colour & framing**. Save Monochrome at 1200 and Neutral at 1240 with **Add key**, then scrub. Use the launch command below. [Controls and evidence](documentation/director.md#colour-and-framing).

[Try flight variants](http://127.0.0.1:4185/flight.html?film=launch) from the main folder with `npm --prefix .local/crew-loop/web run dev -- --port 4185`. In **Scenes → Flight variants** compare **Nominal burn** with **Early cutoff** from the same parent. **Projects** keeps the films separate. [Controls and test results](documentation/director.md#flight-variants).

[Direct Web-15 Departure](http://127.0.0.1:4333/flight.html?film=launch) or [use WebGL 2 Low](http://127.0.0.1:4333/flight.html?film=launch&quality=low&backend=gl). Restart the extraction from the main checkout with `python3 .local/crew-loop/artifacts/verify/film120/Sitara-Web-15-Departure/serve_web.py --no-open --port 4333`. Select **Scenes → Ready to leave**, press **Space**, then try **Export → WebM** at 960 × 540, 24 fps, In 2100, Out 2220. [Checks, controls and limitations](documentation/director.md#web-15-departure).

[Board Web-14d Horizon at dawn](http://127.0.0.1:4354/flight.html?arm=1) or use [WebGL 2 Low](http://127.0.0.1:4354/flight.html?arm=1&quality=low&backend=gl). From the main checkout run `python3 artifacts/package/Sitara-Web-14d-Horizon/serve_web.py --no-open --port 4354`. Choose **Begin mission** and use the boarding controls below.

[Direct the full flight](http://127.0.0.1:4354/flight.html?film=launch) with **Scenes**. Pick Earth observation, Radio blackout, Splashdown or Crew recovered. For the sound of the water choose **Camera** in Sound and leave Ambience on. The earlier Web-14, Web-14b and Web-14c packages remain on 4351, 4352 and 4353.

Go straight to [orbit](http://127.0.0.1:4354/flight.html?shot=orbit), [entry](http://127.0.0.1:4354/flight.html?shot=entry), [descent](http://127.0.0.1:4354/flight.html?shot=descent), [day](http://127.0.0.1:4354/flight.html?shot=splashdown) or [night](http://127.0.0.1:4354/flight.html?shot=night) splashdown, [tow](http://127.0.0.1:4354/flight.html?shot=tow) or [recovery](http://127.0.0.1:4354/flight.html?shot=recovery). Choose **Start here** for a clean view. Press U for controls and P to release the camera, or tap the picture to do both. These use separate rehearsal starts including a daylight practice return. [Lighting review and limitations](documentation/mission-light.md#web-14d-horizon).

[Film the full rehearsal](http://127.0.0.1:4185/flight.html?film=launch) in the development preview. From the main checkout run `npm --prefix .local/crew-loop/web run dev -- --port 4185` or use `npm --prefix web run dev -- --port 4185` from a prepared feature checkout. Choose **Scenes → Earth observation**, then **Radio blackout** or **Splashdown**. For the [separate crew exercise](documentation/director.md#film-the-departure-exercise) use **Scenes → Pressure check** or **Access arm**. Switch the microphone to **Active camera** for the suit room. The full flight runs in the background during preparation. Cancel to keep your current take. [Controls and test notes](documentation/director.md#film-the-full-rehearsal).

[Make a movie with Web-13](http://127.0.0.1:4332/flight.html?film=launch) or [use Low](http://127.0.0.1:4332/flight.html?film=launch&backend=gl&quality=low). From the prepared crew checkout use `python3 artifacts/verify/film66/Sitara-Web-13-Movie/serve_web.py --no-open --port 4332`. In the extracted ZIP open **Start Sitara.command** or **Start Sitara.cmd** and choose **Direct a film**. Use **Shots → Use three-shot launch** and **Sound settings → Range microphone**. In **Export** choose the WebM movie, ticks 1198 to 1530, 960 × 540 and 23.976 fps. Choose **Render movie**, **Watch** and **Save movie**. The PNG and WAV buttons download the separate files. [Film and verification notes](documentation/director.md#web-13-movie).

[Play Web-12-DawnCut](http://127.0.0.1:4330/flight.html?arm=1) or [start in Low](http://127.0.0.1:4330/flight.html?arm=1&backend=gl&quality=low). This build also includes the [three-shot editor with sound](http://127.0.0.1:4330/flight.html?film=launch). Restart the extracted package from the main checkout with `python3 artifacts/package/Sitara-Web-12-DawnCut/serve_web.py --no-open --port 4330`. Use the boarding controls below. The earlier builds stay on their original ports. [Measurements](documentation/arm-light.md#web-12-dawncut).

[Board at dawn](http://127.0.0.1:4329/flight.html?arm=1) or [use WebGL 2 Low](http://127.0.0.1:4329/flight.html?arm=1&quality=low&backend=gl). Restart Web-12-ArmSound from the main checkout with `python3 artifacts/package/Sitara-Web-12-ArmSound/serve_web.py --no-open --port 4329`. Choose **Begin mission**. A and D sidestep. T turns. Walk toward the hatch with W, open with O, wait four seconds and enter with F. When seated, look back with T, fasten with B, seal with O and turn back with T. See the [lighting measurements](documentation/arm-light.md#web-12-armsound). Saves are local to each port.

[Play Web-12-Arm](http://127.0.0.1:4328/flight.html?arm=1) or [start on Low](http://127.0.0.1:4328/flight.html?arm=1&quality=low&backend=gl). Restart the extracted package with `python3 artifacts/package/Sitara-Web-12-Arm/serve_web.py --no-open --port 4328`. Use Flight files to move saves between ports.

[Work light preview](http://127.0.0.1:4327/flight.html?arm=1) uses `npm --prefix web run dev -- --port 4327`. [Lighting review and controls](documentation/arm-light.md).

[Crew arm preview](http://127.0.0.1:4326/flight.html?arm=1) uses `npm --prefix web run dev -- --port 4326` with verified input files. Press Begin mission. The crew member stands at 5.30 m on the centreline of the 37.53 m deck. A/D sidestep, T turns and W approaches the hatch. O opens both covers. After four seconds press F to enter, then T to face the opening, B for the belt and O to close. T returns to the instruments. This uses the real pilot's walk and lift commands. The short camera move on entry respects reduced motion.

[Try three shots with sound](http://127.0.0.1:4185/flight.html?film=launch). From the main checkout start `npm --prefix .local/crew-loop/web run dev -- --port 4185` with prepared assets. Select **Shots → Use three-shot launch** and **Sound settings → Range microphone**. Press Play to hear the delayed arrival across the first cut, then ride onboard. Choose **Focus & exposure** to pull focus between keys. **Projects → Download film file** keeps the edit with its recording. [Measurements and limits](documentation/director.md#focus-saved-shots-and-sound).

[Render a numbered sequence](http://127.0.0.1:4185/flight.html?film=launch) with **Export**. Try ticks 1198 to 1204 at 3840 × 2160 and 20 fps. Choose **Render frames → Save ZIP**. [How to stop, resume and verify](documentation/director.md#offline-frame-sequences).

[Try camera cuts in the development editor](http://127.0.0.1:4185/flight.html?film=launch). From the main checkout use `npm --prefix .local/crew-loop/web run dev -- --port 4185` with prepared assets. At tick 1300 choose **+**, preview the tracking angle and choose **Cut here**. Repeat at 1520 for the onboard view. **Edit** shows the cut list and speed changes. [Controls and checks](documentation/director.md#camera-cuts-and-speed).

[Direct a launch](http://127.0.0.1:4331/flight.html?film=launch) or [try Low](http://127.0.0.1:4331/flight.html?film=launch&quality=low&backend=gl) with Web-12-Director. In the prepared crew checkout, run `python3 artifacts/verify/film15/Sitara-Web-12-Director/serve_web.py --no-open --port 4331`. For the extracted ZIP choose **Start Sitara.command** or **Start Sitara.cmd** and **Direct a film**. Pick **Range tracker**, add a key, set tick 1360 with Enter, change the lens to 350 mm and add another key. Click the first key and Play. Use **Save**, **Projects** and **Save still**. [One editable take](documentation/director.md#one-editable-take) has silent preview and browser-local projects. Use the same port and browser profile to return.

[Play Web-11b-Ground](http://127.0.0.1:4325/flight.html) or [use Low graphics](http://127.0.0.1:4325/flight.html?quality=low&backend=gl). The [launch site and exhaust trail](documentation/ground-wake.md) use the live simulation. Try the on-foot survey before boarding. After liftoff, select **Chase**, zoom out with **−** and use **↑** to look back at the pad. Press **U** for a clean frame. After extracting the ZIP in artifacts/package, run `python3 artifacts/package/Sitara-Web-11b-Ground/serve_web.py --no-open --port 4325` from the main checkout. Each port has its own saves. Use Flight files to transfer a flight.

[Play Web-11b-Dawn](http://127.0.0.1:4323/flight.html) or [use Low graphics](http://127.0.0.1:4323/flight.html?quality=low&backend=gl). Start the mission and follow the boarding prompts. In the flight view, press **P** for the [cinematic launch](documentation/visual-overhaul.md#launch-light-and-framing) and **U** for a clean view. Press either again to return. To restart the server from the main checkout, run `python3 artifacts/package/Sitara-Web-11b-Dawn/serve_web.py --no-open --port 4323`. Each port has its own saves. Transfer an existing flight through Flight files.

[Play Web-11b](http://127.0.0.1:4202/flight.html) or [try Low graphics](http://127.0.0.1:4202/flight.html?quality=low&backend=gl). Choose **Begin mission → Suit up** to work through a pressure check, board the van and follow the stairs to the lift. Press **C** for the gauge or **D** to delegate. You can also board directly. Watch the moving cloud layer and coastal lights on ascent. From the main checkout run `python3 artifacts/package/Sitara-Web-11b/serve_web.py --no-open --port 4202` if the local server is off. See the [tested extraction and controls](documentation/browser-week.md#web-11b-integrated-rehearsal). The ZIP and launcher are local outputs.

[Web-11 crew rehearsal](http://127.0.0.1:4201/flight.html) and [Low graphics](http://127.0.0.1:4201/flight.html?quality=low&backend=gl) include the fitting room, van, service stairs and updated lighting. Choose **Begin mission → Suit up** or board directly. If the server is off, extract `artifacts/package/Sitara-Web-11.zip` to a fresh folder and run `python3 serve_web.py --no-open --port 4201` from Sitara-Web-11. Use [these controls and checks](documentation/browser-week.md#web-11-crew-rehearsal). Local ZIPs are outside Git.

Open [Web-10b-Sky](http://127.0.0.1:4320/flight.html), [Crew walk](http://127.0.0.1:4320/flight.html?walk=1) or [Low graphics](http://127.0.0.1:4320/flight.html?quality=low&backend=gl). From the project root with the local ZIP extracted under artifacts/package, run `python3 artifacts/package/Sitara-Web-10b-Sky/serve_web.py --no-open --port 4320`. The sky build includes the lighting changes below and adds [coastal night lights and cloud depth](documentation/visual-overhaul.md#coastal-ascent). Choose **Begin mission**, board and confirm, then press **P** in pilot view for the automatic cameras. **U** hides the display. Watch the coast at T+50 s and the booster at T+136 s. Saves are separate on each port.

Try [Web-10b-Light](http://127.0.0.1:4319/flight.html), [Crew walk](http://127.0.0.1:4319/flight.html?walk=1) or [Low graphics](http://127.0.0.1:4319/flight.html?quality=low&backend=gl). From the project root with the local package installed, use `python3 artifacts/package/Sitara-Web-10b-Light/serve_web.py --no-open --port 4319`. Choose **Begin mission** and press **P** in pilot view for the cinematic camera. **U** hides the instruments. The lighting package uses Web-10b flight data. It has a separate save location from 4198.

For the [visual overhaul](documentation/visual-overhaul.md), run `npm --prefix web run build` after web data preparation, then `npm --prefix web run preview -- --port 4318`. Open [Crew walk](http://127.0.0.1:4318/flight.html?walk=1), choose **Begin mission**, and follow the walkway to the lift. Compare **O** at the cover with the seated view. This preview uses its own browser saves.

Play [Web-10b](http://127.0.0.1:4198/flight.html) or [low graphics](http://127.0.0.1:4198/flight.html?quality=low&backend=gl). If the local server is off, run `python3 artifacts/package/Sitara-Web-10b/serve_web.py --port 4198` from the project root. Choose **Begin mission**, then press **F** before boarding to explore the First Pad. **C** brings you back to the crew. For a short exercise, select **Choose phase → Pad escape → Start here**, then **N**, **Enter** twice and **N** again. Press **Space** to pause.

For [night entry](documentation/m2-entry-light.md) in Web-10b, choose **Choose phase → Atmospheric entry → Start here**. Use **3** to speed up when allowed, **N** for bank and heat flux, **U** for a clean view and **Space** to pause. Watch the luminous wake subside while the shield stays hot. The brightness and colours are estimates. Try **Parachute descent** for daylight cover separation, or **Night splashdown → Recovery team** and the [Search plot](documentation/browser-week.md#web-10b-and-the-live-clock) for the timing update. [Web-10](http://127.0.0.1:4197/flight.html) and [Web-09](http://127.0.0.1:4196/flight.html) retain their own browser storage.

For [preparation](documentation/m2-prepared.md), choose **Prepare launch → Vehicle assembly**. Enter checks a lift, Enter again starts it, H holds or resumes, C changes the camera and D delegates the phase. Use F8 to replay and Home to rewind. For [the wheel camera](documentation/m2-ground-optics.md#web-04d--rollout-wheel-view), start **Rollout** and choose **Bogie** during the lift or drive. The [Web-08 fallback](http://127.0.0.1:4195/flight.html) uses port 4195. The double-click launchers use 4179 by default. Each port has separate browser saves. Use **Recordings → Open or download a file** on Earth to move a recording.

The local ZIP needs Python 3.9+ and a browser with WebGL 2. Extract the whole folder first. Generated packages stay out of Git. From a fresh checkout follow [browser preparation](#fly-in-the-browser), then [build and test a package](documentation/browser-week.md). This is a playable rehearsal in development.

For the [mission room](documentation/m3-room.md) in Web-10b, choose **Begin mission**, press **K**, then **B**. Select **Aisle**, look around with the arrow keys or drag and use **U** for a clear view. **B** returns to the desk, **P** calls a poll and **K** returns to the pilot. Watch the vehicle pass beyond camera range while telemetry still arrives. For the [Unreal development build](documentation/m3-room.md#unreal-room), run `python3 tools/desktop.py --mute --pad` after preparing the desktop assets and materials. Enter with **K** then **B**, use **J/L** for the eleven views and **Tab** for a clear view. The [Web-06 fallback](http://127.0.0.1:4193/flight.html) and standalone Mac archives predate the 3D room.

The [crew systems station](documentation/m3-room.md#crew-systems) is in Web-10b and the desktop development build. From **Begin mission** press **Enter** twice to board and confirm ready. Use **K**, **B**, then **C** to see the monitors. **N** asks for a check and stops a running count. Return with **K**, press **Enter** to reply, then **K**, **C** and **R** after the reply arrives. **D** returns to the director for a fresh poll.

Try the [weather exercise](documentation/m3-room.md#weather-desk) in [Web-10b](http://127.0.0.1:4198/flight.html) or the Mac editor build after `SITARA_PLANET_ONLY=1 python3 tools/desktop.py --mute --materials` and `python3 tools/desktop.py --mute --pad`. Choose **Begin mission** in the browser, press **Enter** three times, then **K → W → I** before the service arm starts moving. **B** opens the room. Use **3** to shorten the wait. Review with **R** when conditions improve, then **D → P**. Once all five desks answer GO use **H** to release. The passing storm and its launch limits are training assumptions. Web-07 predates this station.

The [Dynamics desk](documentation/m3-room.md#dynamics-and-tracking) is in the [Web-10b browser build](http://127.0.0.1:4198/flight.html) and [Mac editor](documentation/m3-room.md#tracking-on-desktop). Choose **Begin mission → Enter → Enter → K → G**. Use **I** for the +2° training error, **D → P** for the launch poll, **Enter** after clearance and **G** to follow ascent. **N** reports a deviation. **D → R** acknowledges it. Use **Q** after release for a booster, **V** for orbital readings and **A** for the primary track. The Web-08 archive predates this exercise.

For [Communications](documentation/m3-room.md#communications-chair) on the same [Web-10b build](http://127.0.0.1:4198/flight.html) or in the [Mac editor](documentation/m3-room.md#communications-on-desktop) with `python3 tools/desktop.py --mute --pad`, choose **Begin mission** and press **Enter** three times, then **3** for accelerated flight. After upper-stage separation press **T → B**. Use **Q** to choose a station, **Enter** to request cabin status and **K** to switch to the crew. After receiving the call use **Enter** to send the reply, then **B** to sit back at Communications. During loss of contact, look for the age of the last packet. The original reply can arrive via a different station.

Try [Recovery](documentation/m3-room.md#recovery-chair) in the [Web-10b build](http://127.0.0.1:4198/flight.html) or in the prepared [Mac editor](documentation/m3-room.md#recovery-on-desktop) with `python3 tools/desktop.py --mute`. Open **Choose phase** and start **Night splashdown**, then press **N**, select **Recovery team** and press **B**. Watch the estimate give way to flash and radio fixes. **A** toggles the search plot. Use **Q** for orders, **Enter** to apply one and **B** for the helm and log. The last three transfers count people aboard the ship individually.

For the [suit exercise](documentation/m3-prep.md#browser-controls) in the prepared development checkout, run `npm --prefix web run dev -- --port 4185` and open [the development flight](http://127.0.0.1:4185/flight.html). Choose **Begin mission → Suit up**. Follow **Enter** for each step. **Q** selects a seat, **D** delegates or takes over and **O** adds a loose ring before the test. **H** interrupts a test or stops and resumes the journey. Use **C** for the gauge, the side view and all three seats. In the [individual leg update](documentation/m3-prep.md#individual-legs-and-fitted-webbing) in the development preview and editor, press **D**, then **U** and **C** twice during charging for the calibrated side camera. Inspect the glove lift, knee straps, boot supports and pressure line. Press **U** again for the controls. Once all three are ready, choose **Join the van**. Use **C** for six views during the [final approach](documentation/m3-prep.md#shuttle). **H** applies the brake. Wait for the door, then choose **Leave van**. Follow the [service stairs](documentation/m3-prep.md#service-stairs) through the front door. Use **H** to pause the guide and drag to look around, then **H** to continue. At the lift, **Enter** returns control to you. The lower route is estimated. Use Web-11 or newer for this exercise.

The [bubble lift revision](documentation/m3-lift.md) is in the development checkout after preparing fresh assets and web data. Run `npm --prefix web run dev -- --port 4185` there if needed. Open [the launch deck](http://127.0.0.1:4185/flight.html), choose **Begin mission** and press **V**. Hold **W** to enter, look at the windows and press **F** to ride. Turn with **T** before walking to the capsule. The Web-10b archive and packaged Mac fallback retain the previous car.

In the [walking survey](documentation/m3-field.md), choose **Begin mission → Camera → Engineer**, or press **E** before boarding. Walk with **WASD** and look with the arrow keys. Press **F** to log a horizontal distance or advance, choose a point in the lower left for direct travel, or use **C** to return. Point 5 overlooks the empty First Pad trench. For the current Unreal source build run `python3 tools/desktop.py --mute` after building, press **E** and use **1–6** for direct travel. The [Web-05 fallback](http://127.0.0.1:4192/flight.html) and packaged Mac build predate this walk.

## Fly on Mac

To try the [native preparation route](documentation/m3-prep.md#unreal-preparation-route) in this prepared workspace, run `cd .local/crew-loop && python3 tools/desktop.py --mute` from the project root. With a fresh checkout, prepare the assets, build the editor as described below and use `python3 tools/desktop.py --mute` in the prepared tree. Choose **Begin mission**, press **A** for suit-up and **Enter** to do each check. **C** changes the camera. On the launch deck **Enter** hands control to the walking route. The earlier standalone archive predates this exercise.

For uninterrupted computer use, `python3 tools/quiet.py --hours 4` defers Sitara launches, benchmarks, heavy builds and asset jobs in the project tools. Run `python3 tools/quiet.py` for status or add `--hours 0` to end early. Scripts can use `python3 tools/quiet.py --check` to exit with an error during quiet hours. [Browser checks](documentation/browser-week.md#unattended-browser-checks) defer automatically, then run headless and muted when allowed. The timer is local and expires automatically. It does not stop running processes or control other apps.

From this project folder run `python3 tools/desktop.py --packaged --archive artifacts/package/mission-4c7c3b5` for the latest local standalone game, or `python3 tools/desktop.py` with the development editor. On the [Earth opening](documentation/m1-title.md), **Enter** begins the Gaganyaan rehearsal, **I** opens the inspector, **V** starts the walk and **Space** stops camera motion. Press **R** here to resume the last recording. During a flight press **U**, then **Home** to suspend it on the title screen. Resume returns to that flight. Use `--steady` to start without title motion, `--size 1680x720` for a wide window or `--pad` to start at the exterior.

For [night entry in the Mac editor](documentation/m2-entry-light.md#mac-editor-checks), on an existing prepared checkout run `SITARA_ENTRY_ONLY=1 python3 tools/desktop.py --mute --materials` and `python3 tools/desktop.py --mute --build` once. Start `python3 tools/desktop.py --mute`, then press **P, 2, Enter**. **N** opens the return desk and **Tab** hides the display. Try **P, 5, Enter** from Earth to watch the cover chutes deploy in daylight.

To try the [combined recovery build](documentation/m2-crew-yard.md), run `python3 tools/desktop.py --mute`, press **P, 6, Enter** and use **N** to select the recovery team. Both clients now show the [two assembly halls and corrected junction](documentation/m2-bay.md). Run the [ground sequence](documentation/m2-yard.md) with `python3 tests/yard.py --full` after rebuilding the native pilot. [Ground revision 3](documentation/m2-carrier.md) uses model `62b83e90`. The pilot now retracts the four rams and withdraws the transporter before loading. Player controls for those steps are in development. Saves from earlier models require their original builds.

In [Web-06 and the current development build](documentation/m3-first.md#visit-before-boarding), choose **Begin mission**, then use **F** before boarding. Visit the First Pad integration hall, the transfer curve and approach, then look up at the mobile service tower and its lower galleries. The [last two views](documentation/m3-first.md#unloaded-inspection-in-the-game) show the [floodlit trench](documentation/m3-first.md#night-work-at-first-pad) and the parked tower. Use **F** or **Enter** to advance, arrows to look around, **+ / −** to zoom, **Home** to reset and **C** to return to Second Pad. Touch players can use **Camera → First Pad → Hall**, **Next view** and **Second Pad**. This visit stays with the running mission. The [exposed hardware survey](documentation/m3-first.md#exposed-launch-end) requires freshly built terrain and pad data. Web-05 includes these files. Web-04d and the archived Mac game predate this visit.

In the development game, turn toward the [coastal groves](documentation/m2-groves.md) from the pad or try the inland approach below. To update an earlier checkout, rebuild the editor and run `python3 tools/desktop_data.py` followed by `python3 tools/desktop.py --materials` once. The [First Pad development survey](documentation/m3-first.md#b7--player-registration-and-hall-lighting) requires fresh pad streams (STRM 4) and a new hardware material for the hall lamps. After regenerating the assets and rebuilding, use `python3 tools/desktop.py --mute --offscreen --survey` to inspect the last three frames. The same refresh creates MPC_Rail for [transporter lighting](documentation/m2-carrier.md#running-gear-and-reflected-light). In the development build choose **Prepare launch → Rollout** and press **C** for **Bogie** as the transporter leaves the hall. The standalone archive predates these updates.

For the [onshore escape and retry](documentation/m2-inland.md) in the development build, choose **Begin mission**, board, confirm ready and start the count. At T−7 press **H**, **N**, then **Enter** twice and **N**. Use **3** to speed up. After impact, open **F6** on the Mac and press **R**, then **Enter**. In the browser choose **Flight log → Return to the escape decision** and confirm. The original is saved. Release the new hold with **H** for normal ignition. The [registered pad](documentation/m2-registration.md) clears the previous tower crossing on both tested routes. Contact and snagging on other trajectories remain unmodeled.

To fly the [pad escape exercise](documentation/m2-escape-controls.md), run `python3 tools/desktop.py --mute` in the current development checkout or open the matching browser flight. From Earth press **P**, **8**, **Enter**. At the T−7 hold press **N**, then **Enter twice** to confirm. Close the instruments with **N** and watch the capsule leave its launcher. Watch the [four grids and paired dampers](documentation/m2-grids.md) extend over the opening half-second. The [exhaust and sound](documentation/m2-escape-light.md) follow the moving tower. Press **M** for sound if muted. Watch the shield turn into the wind after release. **3** requests fast time when safe. Use **N** and **Recovery team** after splashdown, then **F6** on Mac to review the events. The older standalone archive predates this drill. The physical revision starts with `ca8b66ed` and the load screen checks compatibility. Keep older recordings for their matching builds.

To see the [escape system jettison](documentation/m2-jettison.md) in the current development build, run `python3 tools/desktop.py --mute --pad --directed`, press **Enter** three times, then **C** to track the stack. Choose **2** for 10× and **1** to return to real time before T+170 s. At the 100 km gate, watch the released tower accelerate clear as the jettison motor spends its own charge. See the separate escape exercise above for the commanded abort. In the browser choose **Continuous** after **Begin mission**. Save files from older mass packs require their original build. The local packaged game predates these changes.

For the [descent reconstruction](documentation/m2-fabric.md) on a development build, refresh the locally generated materials once with `python3 tools/desktop.py --materials`. Run `python3 tools/desktop.py --mute` or open the built browser client. On Earth press **P**, **5**, then **Enter**. Choose **1** for real time, **Space** to pause and drag to orbit the cover, paired drogues and main canopies. Watch vertical and ground speed during the approach. Canopy spread and sewn construction remain estimates. The local sea follows the waves used by the capsule solver. The response boat is available in the recovery role.

For the [live water and flotation test](documentation/m2-water-view.md) press **P**, **6**, **Enter** for daylight or **P**, **3**, **Enter** for night. Choose **1** for real time. Watch three orange floats rise automatically. After contact open **N** and choose **Backup floats** to deploy three more. Close with **N**. The water pack uses revision 3. Keep recordings for earlier development builds with their matching executables.

For the [rescue boat and tow](documentation/m2-boat-view.md), use the current development build or browser. Press **P**, **6**, **Enter**. Open **N**, choose **Recovery team** and wait for **Launch and follow**. Press **N** again to watch. Try the speed limit and heading controls, then **Follow updates** to regain automatic tracking. Once alongside, use **Send swimmer**. Start towing after the swimmer returns. Watch [the bow rise and spray break away](documentation/m2-trim.md) as speed increases. For recovery pack 4, keep earlier recordings with their matching builds. To start directly at the [ship](documentation/m2-ship-view.md), press **P**, **4**, **Enter**. Open **N** and choose **Transfer to ship**. Wait for the boat to move out of the way, then **Haul in**. **Ease lines** lets the capsule drift. When steady, use **Latch fixture**, **Close stern gate** and **Drain well**. Close the panel between orders to watch the tow, reverse camera and falling water level. The ship is a class-based rehearsal reconstruction. For the [crew transfer](documentation/m2-transfer.md) use **Equalize pressure** on dry support and **Open hatch** when stable. Choose **Assist left seat**, **Assist centre seat** or **Assist right seat**. Press **N** to watch the chair meet each occupant and return to its own bay. Each person must arrive before the next transfer. Press **P**, **7**, **Enter** from Earth to go straight to the recorded finish. To see the [crew visors and revised chest markings](documentation/m2-transfer.md#chest-markings-revision-6), use the current development build with `python3 tools/desktop.py --mute` or the matching browser preview. These suits use a training analogue and the transfer chair is original game equipment. Well pack 3 changes the scenario digest to `3e0b7977`. Keep earlier recordings with their matching builds.

To see the [articulated recovery crew](documentation/m2-transfer.md#receiving-motion-revision-4), launch the development build with `python3 tools/desktop.py --mute` or open the rebuilt browser preview. From Earth press **P**, **7**, **Enter** for the [recovery log with a clear view of all three seats](documentation/m2-receipt.md). Use **F8** for replay and return, **F6** for the report, or **N** to close the log. The older standalone archive predates this scene.

For [eight starting points](documentation/m2-phase-starts.md) on the development build or browser, press **P** on Earth, then a number and **Enter**. Choose **1** to take over after orbit verification, **2** at entry, **3** after night splashdown, **4** at the stern winches, **5** or **6** for early daylight exercises and **7** for the completed recording. Select **8** to rehearse the pad escape. Press **N** for live orders. Preparation simulates all earlier commands. **Escape** cancels the load.

To fly through [day three and crew recovery](documentation/m2-return-interface.md) in the development checkout, run `python3 tools/desktop.py --mute`. The previous standalone archive ends earlier. From Earth press **Enter four times**, then **3**. When the first unpowered orbit is certified, press **N**, select **Plan day three**, then **Approve timed return** and confirm. After water contact choose **Recovery team**. Follow the live boat, tow, winch, hatch and transfer prompts. Up and Down select, Left and Right adjust, Enter issues an order. **F6** opens the report. Press Right for events and End to see boarding. The desks and physics are playable. The well deck and physical transfer of crew are still in development.

To see the [solar wings open](documentation/m2-arrays.md), start from the exterior, press **Enter three times** and request fast flight with **3**. Switch to **1** near T+13:00. Watch the two banks unfold after upper-stage release. Press **I**, choose the service module with A or D and press **3** for a live cross-section. Press **K** for an oblique cut. **I** returns to flight.

For the [cabin exercise](documentation/m2-systems.md), use **X** for the seat and **F4** for systems. After release select the CO₂ scrubber with the arrows and press **Enter**. Use **3** to speed up. A new warning slows time to 1×. Press **1** to keep real time, **Z** to acknowledge, **Enter** to restart cleaning and **2** to follow recovery. F4 closes the panel. The bus switch takes two presses to open. Earlier flights require their original simulation build.

To follow the [cinematic cameras](documentation/m1-director.md), press **P** or **D-pad Up** from the exterior. Press **Enter three times** to board, confirm readiness and start the count. The camera follows both arms, shows liftoff from a distance and watches booster separation from the crown. Use **C** for continuous manual tracking or steer with the arrows, mouse or right stick. **P** starts a poll while you are at mission control. Try `python3 tools/desktop.py --packaged --pad --directed` to start on the pad.

From the exterior, try C for a view across the crew arm. Press V to walk or launch with `python3 tools/desktop.py --walk`. Follow the arrows with W, turn around with T, press F to ride the lift, then walk across the arm. F boards with assistance. For hands-on boarding, press O at the hatch, wait for both covers, then press F to enter. Use WASD to move and the mouse or arrows to look. See [route checks](documentation/m1-walk.md). From the exterior, Enter three times skips the walk, confirms readiness and starts the count. H holds or releases, Space pauses, 1/2/3 request 1×, 10× and 1000×. Drag or use the arrow keys to orbit. The wheel zooms. Tab hides the overlay and R toggles the calibration rig. Command-Q exits. Use `--low` for the reduced detail assets. Initial engine startup may take several minutes.

For [automatic checkpoints](documentation/m2-checkpoints.md) in the current development build or browser, fly through ignition. On the next visit press **J** on Earth and choose **Before ascent**. In flight choose **U → J** on Mac or **Flight menu → Automatic checkpoints** in the browser. Keep manual saves for decisions you want to revisit after the recent checkpoints rotate.

Press **U** for [flight recordings and the instructor exercise](documentation/m1-recordings.md). Use Up, Down, Enter and Backspace, or F5 for a new save, F9 to load and F6 for the flight report. Saves in `desktop/Saved/Flights` keep the simulated mission. Opening the menu suspends the clock. To see a failed orbit above 400 km, press **U**, **Up**, **Enter** twice. This replaces the unsaved flight with a labelled test. Launch as usual and compare **L** with **F6** at cutoff.

Press **F8** (or **U → Replay**) for the [replay timeline](documentation/m1-replay.md). The original flight stops while you review it. Try **Home**, **Page Down** to move between events, **Y** near booster release, **Space** to play and **I** to inspect. **F8** returns to flight. To try another outcome, seek to the countdown, press **N** and confirm with **Enter**. This saves the original and arms a T+550 s cutoff on a new branch. Use **F9** to find the original.

For the [live orbital map](documentation/m1-map.md), press **Enter three times** from the exterior, **3** to request the fastest permitted rate, then **L**. Use **D** for another body, **G** for layers and **W/S** to explore an unpowered forecast. Drag to rotate, press **Home** to follow and **L** to return. The progress bar measures the actual unpowered orbit check.

For [Earth at dawn](documentation/m1-limb.md), start the countdown with Enter three times and request 10× with **2**. Press **Y** at T+80 s to look past the west booster toward the coast. Use **1** for real time and **C** to return to chase. Both clients use the same 120 km satellite mosaic and historical cloud field. The weather is a rehearsal scenario.

To watch [booster separation](documentation/m1-track.md), start the count and request 10× with **2**. Near T+130 s press **1** for real time. From the exterior **Y** cycles the west and east views down from the cryogenic stage, then two reverse views riding the boosters. **C** returns to the crew vehicle. Wheel or +/− changes the lens. Home resets. Detached readings follow the camera's stage, with range to the active stack. The mounts are a reconstruction. For [the ejection pulse](documentation/m1-ejection.md) stay on the first west view from T+136 to T+137.6 s. The revised flight model changes the save fingerprint. Keep older saves with their original build.

To try [mission control](documentation/m1-control.md), press **Enter twice**, **X** for the seat, **K** for the flight director and **P** to poll. Wait for five GO reports and press **Enter** to count down. At T−37 press **E** then **N** for a vehicle NO GO. **K** returns to the seat with the count held. Use **K**, **E**, then **R** to review a fresh reading. Press **D** for director, **P** for a new poll and **H** after clearance. To end an attempt while held, use S then Y, or Escape to cancel. Z changes the plot, F freezes only the graph and arrows select a sample. The simplified SHAR console is an original rehearsal interface.

To hear [the launch](documentation/m1-sound.md), press **C twice** for Remote and **Enter three times**. Watch the light, listen for the rumble about five seconds later and switch to the cabin with **X**. **M** mutes. **F7** opens the mix, arrow keys select and adjust, F7 closes it. Space pauses the world. Use `python3 tools/desktop.py --mute` to start quietly. Sound is original and illustrative. Play at 1× for normal pitch. Fast-forward, inspection and the calibration rig are silent. Spoken calls and music are pending.

For a close launch shot press **J** from the exterior, then press Enter three times and watch the table. You can hold with H to watch the vapour drift. J returns to flight. To see the [launch sequence](documentation/m1-plume.md) from farther away, press C twice from the regular exterior view (choose **Remote** on the web). Rebuild the native library, both data packs and the Unreal materials after upgrading to this version.

From the exterior, press **G** to see the [service sequence](documentation/m1-services.md). The bridge swings from T−40 to T−25. Press G again to watch the cryogenic arm from T−20 to T−7. H holds the swing while the world continues. Release with H and press G again to watch the ground leads fall at liftoff. G returns to flight. These are virtual cameras and estimated timings. The browser has the same controls plus camera menu entries.

Press **I** to [inspect the live vehicle](documentation/m1-inspect.md) or launch with `python3 tools/desktop.py --study`. A/D selects a part. 1–5 choose exterior, isolation, section, exploded and X-ray. In a section use X/Y/Z for east, south or up, K for an oblique view, Shift + arrows to tilt and W/S to slide. F flips the plane. Q cycles layers, G filters to one layer and L isolates the selected part. Use arrows or right drag to orbit and the wheel to zoom. Backspace undoes a change. Home resets and I returns to your previous view. Space controls the same flight clock throughout.

In the [reconstructed cockpit](documentation/m1-ingress.md), B secures your restraint and O closes both covers. The other two seats follow their own buckle routine. Q switches crew. Enter confirms readiness when all three belts are secure and both covers are closed. Enter again starts the count. X switches between your seat and the exterior. Z cycles the right and left windows, then returns to the seat. Try it after shroud separation. Use the arrows or drag to look and Home to centre the view.

This is an Unreal 5.9 development game. It renders Earth and the coastal terrain from the ground into orbit. See the [pad comparison](documentation/m1-apron.md), [landscape checks](documentation/m1-earth.md), [dawn survey](documentation/m1-limb.md) and [client checks](documentation/m0-desktop.md). For a fresh build, prepare the native library and Blender packs below first. The data builder uses Python 3.9+ with Pillow 9.1 or later, Node 22, curl and ImageMagick 7 to verify and assemble the [offline layers](research/earth.md). The first preparation needs internet access. Install Unreal 5.9, Xcode and its matching Metal toolchain separately. The default location is the Epic Games folder in Shared. Set `UE_ROOT` to the folder containing Engine for a different installation.

```sh
python3 tools/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --materials
python3 tools/desktop.py
```

To build the [standalone Development app](documentation/m1-director.md) locally, run `python3 tools/package_game.py` after the preparation above. Then run `python3 tools/package_game.py --verify-only` and `python3 tools/desktop.py --packaged --title-test`. The first build goes to `artifacts/package/local/Mac/Sitara.app`. Use the Python launcher or double-click `Launch SITARA.command` beside the app. Both pass `-LLM` to avoid an intermittent Unreal memory tracker crash during Development startup. Direct launch of the .app omits that setting. Later builds need a fresh folder such as `--output artifacts/package/second`. Pass `--archive artifacts/package/second` alongside `--packaged` to run that copy. The app has its own recording library. Builds, captures and third-party data stay local.

## Repeat the desktop flights

With native and WASM pilots built, run `python3 tools/desktop.py --packaged --demo systems --offscreen --size 1920x1080` for the [orbital systems flight](documentation/m2-systems.md). Use `--low --size 1280x720` for the lighter assets. Match the package to the installed pilots.

With native and WASM pilots built, package a fresh archive with `python3 tools/package_game.py --output artifacts/package/isolated`. Use `python3 tools/desktop.py --packaged --archive artifacts/package/isolated --demo visit --size 1920x1080` to watch the first visit start at the title, walk, inspect, board, fly and save a report in a separate test folder. Substitute `manual`, `hold` or `arc`. Use `--low --size 1280x720` on Low. Add `--offscreen` for unattended frame capture. The [flight checks](documentation/m1-demonstrations.md) include the controls, comparison method and evidence locations.

For the [packaged timing protocol](documentation/m1-performance.md), add `watch` to the available demo routes. It follows the first visit through orbit, returns to 1× and tracks the spacecraft for six simulated minutes. Run the proof and timing commands with matching native, WASM and packaged builds. Each benchmark run writes to a separate local folder.

## Fly in the browser

The development source adds [keyboard and tap movement](documentation/m1-controller.md#keyboard-and-tap-movement--28-december) and [controller settings](documentation/m1-controller.md) under About and in the flight menu. The Web-02 archive predates these changes. Check the verification notes before using a device.

For the [same return route](documentation/m2-return-interface.md) in a rebuilt web preview use `npm --prefix web run preview -- --port 4175` and open [the development flight](http://127.0.0.1:4175/flight.html). Begin on Earth, use the main action three times, select 1,000× and open the return panel with **N** after orbit verification. **F6** shows crew receipts and events.

After preparing the web build below, run `npm --prefix web run preview`. Open [the live rehearsal](http://127.0.0.1:4173/flight.html) or [WebGL 2 Low](http://127.0.0.1:4173/flight.html?quality=low&backend=gl). WebAssembly runs on your machine. For a native comparison only, `npm --prefix web run flight` serves [the bridge](http://127.0.0.1:4174/flight.html) with one C++ process per active tab. The two ports have separate browser save slots. A model change can make earlier recordings incompatible. The browser identifies their pack and retains the previous recording under its model hash when saving a new flight. Earlier recordings require the matching build.

On the [Earth opening](documentation/m1-title.md), **Space** toggles motion and **V** enters the walk. The system reduced-motion setting is honoured. **Resume** restores a recording saved on this device. **Explore vehicle** opens the engineering lab.

After **Begin mission**, use **Cinematic** in the camera menu or press **P**. Drag to take over, choose **Continuous** to keep a single shot, or press **C** for manual tracking.

Select **Begin mission** and choose **Walk the pad** to follow the Mac route. On a touchscreen hold the arrow buttons and use **Turn**. For the shortcut press Enter three times to board, confirm readiness and start the countdown. Use H to hold and release, Space to pause, C to cycle cameras, L for the log, U to hide the display and Escape to save or test an early cutoff. Select 1000× for fast coast. The clock slows near critical events. Watch the boosters separate, follow the orbital module through circularization and choose **Orbit map** during the final coast.

Select **Flight log → Replay this flight** or press **F8**. Drag the timeline, step between events with the arrows beside it and pick a different camera. **Return** resumes the original. **Branch** lets you fly from the selected tick or arm an early cutoff. Find the most recent parent at the end of the flight log. The top-left flight menu also has a separate **High arc exercise**. The log explains why the crew can reach 421 km and still miss orbit.

Press **4** for the [browser orbital map](documentation/m1-map-web.md) and again to return. Drag to rotate, pinch or scroll to zoom. D chooses another airborne body, G changes paths and W/S or the slider previews a coast without future burns. **Follow** or Home resets the view. On a phone, **Passes** shows geometric station visibility, **Hide** enlarges the globe and **Data** restores the instruments.

In the camera menu choose **West crown** or **East crown** to look down. Choose **West booster** or **East booster** to ride the released stage at T+136 s. Y and C work here too. Use **Chase** to return from a mount on touch devices.

Select **Mission control** (or **Control** on a compact screen) for the [live launch console](documentation/m1-control-web.md). Use the same K, P, E, N, R, D, H, Z and F shortcuts as on Mac. On a phone use **Poll**, **Data**, **Plot** and **Log** to switch displays. Only the director can release the countdown after a manual poll. The symbol at the top left opens the save menu.

Choose **Remote** in the camera menu for the delayed [launch sound](documentation/m1-sound.md). Use the top-left menu → **Sound and captions** or F7 for levels, quiet and mono. M toggles mute. Browser audio starts with your mission selection. Settings stay on this browser and port. The map and inspection are silent.

Use **Inspect** or I during play to open [the live inspector](documentation/m1-web-inspect.md). Select **West booster**, choose **ejection**, press **Filter** and switch between **Nose** and **Base**. The displayed per-motor discharge follows the simulation. Drag to orbit, pinch or scroll to zoom, then choose a part and a view. On a narrow screen use **Details** for live readings and sources. Use **← Flight** or I to return. Space or the pause button controls time. You can examine a released body in the component list.

Select **Systems** after boarding, or press **F4**, to read air, energy and supplies. Select a circuit to operate it after upper-stage release. The panel can scroll on small screens. The mission continues while the panel is open. Use Space to pause.

Use the same O, F, B, Q, X and Z controls as on Mac. The [walk shortcut](http://127.0.0.1:4173/flight.html?walk=1) starts on the launch deck. For touch, choose **Open covers** at the hatch, then follow the checklist. Choose **Cockpit** or a window from the camera menu. See [crew and window tests](documentation/m1-ingress.md) and [flight limitations](documentation/m1-browser-flight.md). Return flight is in progress.

## Inspect the vehicle and orbit

From the repository root run `npm --prefix web run preview` after building once, then open [the local preview](http://127.0.0.1:4173/). Try **Cryogenic stage → Section**. Choose **Cut selected part only** and **Oblique** to inspect the tank walls. Drag the cut, select a layer to read its modelled cross-sectional area, then flip the cut and reset. Under **Orbit test**, select **¼ orbit** to inspect the recorded numerical result. Drag to orbit, scroll to zoom or focus the canvas and use arrows, +/−, Home and F. The [forced WebGL 2 low mode](http://127.0.0.1:4173/?backend=gl&quality=low) uses the same data.

For a fresh build run the native and Blender commands below first. Use Node 22.23.1 with npm, Python with Pillow 9.1 or later, curl, libjpeg-turbo (including `djpeg` and `cjpeg` for the regional maps, verified with 3.2.0), ImageMagick 7 and an active Emscripten 7.0.5 shell. In this checkout run `source .local/emsdk/emsdk_env.sh` in the build shell to enable the local SDK. A fresh checkout needs its own SDK installation. The first assembly of the web data fetches and verifies the [NASA layers](research/earth.md) and the [Sentinel-2 and terrain tiles](research/earth.md), including the ESA WorldCover and ETH canopy samples. The [lunar data](research/lunar-flight.md#surface-and-lighting) need 627 MB of verified source downloads on first preparation. The [Mars surfaces](research/mars-flight.md#browser-comparisons) use about 868 MB more, including a resumable 798 MB USGS download. These raw files stay in the ignored cache. The built preview needs no internet connection for play.

```sh
npm --prefix web ci
emcmake cmake -S simulation -B build/wasm -DCMAKE_BUILD_TYPE=Release
cmake --build build/wasm -j4
ctest --test-dir build/wasm --output-on-failure
python3 tools/web_data.py
npm --prefix web run build
npm --prefix web run preview
```

For the [section checks](documentation/m1-section.md), run `cd web && node --experimental-strip-types test/sections.mjs` after building both the assets and the WebAssembly modules. See the [browser test record](documentation/m0-browser.md) for interactive checks with Chrome. No account is required.

## Run the numerical proof

From the repository root with a C++20 compiler, CMake 3.22+ and Python 3.9+ run

```sh
cmake -S simulation -B build/native -DCMAKE_BUILD_TYPE=Release
cmake --build build/native --config Release
ctest --test-dir build/native -C Release --output-on-failure
python3 tests/orbit.py build/native/orbit --trace artifacts/m0/orbit.csv
```

The build also validates [mission data and mechanics](documentation/m0-mechanics.md). The last command checks a two-body test in SI and exports a full revolution. See [measured errors](documentation/m0-orbit.md).

## Fly the headless rehearsal

The [assembly, rollout and loading exercise](documentation/m2-yard.md) runs through crew recovery with `python3 tests/yard.py --full` after the native build. Use `--compare build/wasm/pilot.mjs` after the web core build. The optional ground route is currently available through the pilot command interface. Existing 3D starts still open at the pad or in flight.

For the [pad escape trace](documentation/m2-pad-escape.md), run `build/native/pad_escape` or save the 20 Hz samples with `build/native/escape_run > artifacts/escape.csv`. Use `--east 0` for still air and an inland impact. Run `python3 tests/escape_run.py build/native/escape_run` to compare wind, density, hold and step changes. These commands use the flight core from the build above.

After the native build, run `python3 tests/ascent.py build/native/ascent artifacts/flight`. Inspect `nominal.csv` and `nominal.log` there, or run `build/native/ascent --hold --interval 30`. Use `--cutoff 550` to demonstrate a shortfall. Time and mission elapsed time are seconds, vectors are inertial SI, pitch and inclination are degrees and apsides are metres above the spherical datum. See [flight and sensitivity results](documentation/m1-ascent.md).

To run the [three-day command flight](documentation/m2-flight-agreement.md) from boarding to crew recovery use `python3 tests/mission.py --native build/native/pilot --restore orbit entry afloat recovered --output artifacts/verified-flight`. Add `--wasm build/wasm/pilot.mjs` for the second core and exact comparison. For an early manual return add `--exercise` and use a separate output folder. These are command-line tests. The [flight math](simulation/vendor/musl/README.md) update changes the development recording identifier. Keep older recordings with their matching build.

For [three days of crew and system checks](documentation/m2-habitat.md), run `python3 tests/habitat.py build/native/pilot` with the native build. Use `tests/coast72.py` for independent trajectory, consumption, replay and cross-platform checks. The M1 and orbital systems builds have separate save identities. Preserve the original package for earlier flights.

For the [communications and interrupted reply tests](documentation/m2-network.md), run `python3 tests/network.py build/native/pilot` and `python3 tests/radio_parity.py` after rebuilding both pilots. The command-line network exercise has its own flight recording identity. The [radio controls and test instructions](documentation/m2-radio-controls.md) are a development preview in source. The packaged systems build above predates the radio panel.

For the [orbital pointing exercise](documentation/m2-attitude.md) in development, run `python3 tests/pointing.py build/native/pilot` after rebuilding. It checks a real launch, a delayed daylight opportunity, powered orientation, manual trim and a restored observation. The [right-window controls](documentation/m2-guide.md) are in source and await live checks.

The [finite return test](documentation/m2-return.md) in development uses `python3 tests/return_profile.py --native build/native/pilot --restore` with a matching rebuild. The [atmospheric test](documentation/m2-atmosphere.md) continues the flight to the 7 km canopy window and covers control, blackout, heat and damage. Run `python3 tests/atmospheric.py --native build/native/pilot --restore` with the matching model. The [diameter and controller checks](documentation/m2-inertia.md) include twelve ignition times. The [ten-canopy tests](documentation/m2-parachutes.md) continue to the final metres of descent with `python3 tests/parachutes.py --native build/native/pilot --restore`. The packaged systems build predates these commands.

The [landing estimate and coastline checks](documentation/m2-shore.md) include an off-target ocean return. Run `python3 tests/water_return.py --native build/native/pilot` after rebuilding. The simulation includes a checked-in coastline and builds offline. Made with Natural Earth. Contains modified Copernicus Sentinel data 2026. See [asset credits](assets/credits.csv).

For the [water physics checks](documentation/m2-buoyancy.md), run `python3 tests/hull_profile.py` and `ctest --test-dir build/native -R 'hull_profile|water_' --output-on-failure` with the matching development build.

Check [splashdown and flotation](documentation/m2-splash.md) with `python3 tests/splash.py --native build/native/pilot --restore`. The early ocean case is an off-target development exercise. The current packaged build predates this feature.

The [terrain collision tests](documentation/m2-terrain.md) use the same land elevations for forecasts and approach clearance. Run `ctest --test-dir build/native -R 'recovery_elevation|touchdown' --output-on-failure` after rebuilding. Heights use NOAA NCEI ETOPO1 by Amante and Eakins (2009), Mapzen and USGS. See [credits](assets/credits.csv).

Use `python3 tests/return_window.py --native build/native/pilot --restore` to review the [timed return controls](documentation/m2-window.md) with a matching pilot. `python3 tests/homeward.py --native build/native/pilot --control --restore` flies the short ocean control case. Omit `--control` for the long rehearsal, which still needs end-to-end verification.

Use `python3 tests/locator.py --native build/native/pilot --restore` for the [recovery aids](documentation/m2-beacon.md). The short exercise assigns a ship before countdown. Compare it with `--case missed` to leave the ship at the nominal site.

Run `python3 tests/boat.py --native build/native/pilot --restore` for the [recovery desk](documentation/m2-boat.md). Use `--case detour` for loss and reacquisition or `--case search` to start without either beacon.

For the [swimmer and tow](documentation/m2-tow.md), run `python3 tests/tow.py --native build/native/pilot --restore`. Choose `--case passage` for a continuous short flight to the stern or `--case weak` for load-triggered release and a rewind before damage.

Use `python3 tests/egress.py --native build/native/pilot --restore` for [pressure and handover checks](documentation/m2-egress.md). Add `--case manual` to turn off cabin power and operate the hatch from a crew seat. This is a development test of the short recovery exercise.

Use `python3 tests/well.py --native build/native/pilot --restore` for [well-deck operations](documentation/m2-well.md). The `empty` case checks the transition from afloat to supported, including water balance. The `adrift` case replays a failed transfer.

## Build the original vehicle and pad

Run `python3 tools/assets.py --review artifacts/m0/final` with Blender 5.1.2. Use `--blender PATH` for a custom executable. Open the seven PNGs (including escape and ingress) under `artifacts/m0/final` and see the [geometry review](documentation/m0-assembly.md). Omit `--review artifacts/m0/final` for just the checked GLBs and JSON in `build/assets`. This includes the [crew module and hatch sweep](documentation/m1-capsule.md). Run `python3 tools/compare_cabin.py build/assets` to compare the exported shapes with two ISRO views.

## Start in Codex

1. Open this folder as the project, with `AGENTS.md` at its root.
2. In the desktop app, choose **Persistent** if available. Paste the entire contents of [MASTER_PROMPT.md](MASTER_PROMPT.md) as the task. A shorter equivalent is below.
3. Check [PROGRESS.md](PROGRESS.md) for verified results, [KNOWN_ISSUES.md](KNOWN_ISSUES.md) for blockers and [NEXT_SESSION.md](NEXT_SESSION.md) for the next action. Give feedback in the active thread. After an interruption use [CONTINUE_PROMPT.md](CONTINUE_PROMPT.md) in this project.

> Implement the full Sitara project described in MASTER_PROMPT.md. Read that file and AGENTS.md now, follow the current handoff and keep building across ROADMAP.md until its release criteria are met or no authorized work remains. Start with a runnable change and show evidence. Do not stop after planning or the first milestone.

Persistent mode can absorb steering along the way. Usage, tool access and host availability still matter. These files let a new run recover if the current one ends. See [OpenAI’s guide to long-running work](https://learn.chatgpt.com/docs/long-running-work) and [repository instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md).

## What to look for first

The first proof is a calculated orbit and an inspectable rendering of the vehicle. The first **playable release** is bigger. Walk at the pad, cut through HLVM3, board the capsule, hold the countdown, release it, watch the launch from two viewpoints and confirm orbit from the recorded state. Later, bring the crew home. See the [first milestone](FIRST_MILESTONE.md) for the precise tests.

The desktop target is Unreal Engine 5 on macOS and Windows. The companion uses Three.js. Both consume one C++ flight model. The low-end path aims for 720p at 30 FPS and keeps every mission decision. All performance figures are targets to measure.

## Read by interest

| Intent | Document |
| --- | --- |
| Understand the experience | [Project vision](PROJECT_VISION.md) · [41 decisions](DECISIONS.md) |
| Follow the build | [Roadmap](ROADMAP.md) · [First milestone](FIRST_MILESTONE.md) · [Working rules](AGENTS.md) |
| Inspect the engineering | [Architecture](TECHNICAL_ARCHITECTURE.md) · [Simulation](SIMULATION_SPEC.md) · [Scenario](missions/gaganyaan/reference.json) |
| Direct the production | [Visual and sound direction](VISUAL_DIRECTION.md) · [Asset manifest](ASSET_MANIFEST.md) |
| Audit the evidence | [Research](RESEARCH.md) · [Source records](research/sources.json) · [Reuse register](assets/credits.csv) |
| Judge releases | [Quality standards](QUALITY_STANDARDS.md) · [Review template](documentation/REVIEW_TEMPLATE.md) · [Orbit fixture](tests/fixtures/circular_orbit.json) |

## Local checks

Use `python3 tools/storage.py` to see available disk space and the [150 GB storage budget](STORAGE.md). Forecast large jobs with `--extra-gb N`. The checker never deletes files.

From the project root, run `python3 tools/doctor.py` for a read-only tool inventory and `python3 tools/check_kit.py` for internal links, reference integrity, decision coverage and the analytic fixture. Use `py -3` on Windows if appropriate. Python 3.9+ is sufficient. Neither check downloads software or validates an unbuilt game.

No paid models. No multiplayer. No official affiliation. This is a simulation based on public information and clearly identified reconstructions.
