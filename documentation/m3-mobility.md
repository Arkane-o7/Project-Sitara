# Moving in orbit

[Play Web-30 Drift](http://127.0.0.1:4366/flight.html) · [Low graphics](http://127.0.0.1:4366/flight.html?backend=gl&quality=low) · [Offline guide](web-30-drift.md). From main run `python3 .local/crew-loop/artifacts/verify/launch30-01/Sitara-Web-30-Drift/serve_web.py --no-open --port 4366`. Press **F** to fly HLVM3. Once airborne tap **W** to pitch. Press **V** to stage manually and **Enter** to release the spent boosters. **X** takes you to your seat. Try **P → 1 → Enter** from the title, then **B** to unbuckle, **W** to push off and **A** at the rail to cross the cabin. Use **Z** to look out, **B** to return and **R** to steer once secured. **F2** opens photo mode. **F3** records while you fly.

[Move in First orbit](http://127.0.0.1:4185/flight.html?practice=orbit). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter**, then **B** to unbuckle. **W** pushes off. At the rail, **A** sends you across to 03. Try **F** to catch, then **H** for assistance. **X** changes the view, **Z** looks out above the seats and **B** brings you back. When secured, use **R** to steer the module. **F2** takes you to photo mode and **F3** starts or stops recording.

## Catch the rail

[Catch the rail](http://127.0.0.1:4185/flight.html?practice=orbit) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=orbit&backend=gl&quality=low). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → B → W**. At the rail use **A** to push off, **F** to catch halfway and **H** to finish crossing. **Z** looks out. **B** returns to your seat. **F2** opens photo mode and **F3** records. Web-31 predates the new gloves and finger movement.

In the helmet view, follow the three dark strips on each glove as your wrists turn. Watch the thumbs move around the near side while the fingers hook over the top. When you stop over a gap, a hand can stay open. The individual fingers are a browser animation. The pilot still calculates the push, coasting speed, braking and transfer of mass. An early stop on the way up can leave the crew below the bar. See the [comparison and remaining estimates](../research/cabin.md#closing-the-glove).

## A manual crossing

1. On the title screen press **P** and start **First orbit**. The crew can release a restraint in a quiet drift. Let the spacecraft settle and clear warnings and any pending burn or coast. **B** releases your seat and returns the clock to real time. Only one person moves at once.
2. Press **W** once. Watch the relative speed grow, stay steady as you drift, then fall as you arrive. **F** catches early. Allow room to stop. A second push gets you to the overhead rail.
3. **A** pushes toward 03 and **D** toward 01, left and right as you face the panel. The numbers stay the same in the wide view. **X** switches between the helmet and the crew. Try **Z** near an end to look across the rim of the side window. **Z** again looks back.
4. **W** lines you up with your own seat. **S** takes you down and **B** fastens the restraint. The **Return** command also works from a partial crossing. **Q** waits for you to be secure before you take over another seat. Pilot commands are available again once everyone is strapped in.

Touch controls follow the available actions. With reduced motion the view starts at a fixed mount. A narrow screen uses the mount nearest the moving occupant. **H** assists a crossing. **F** interrupts assistance unless a seat change is pending. **Space** pauses, **F5** saves and **F8** opens the flight review. With a standard gamepad, first centre and press then release a button to claim the device. The bottom face button can release the restraint, push off, assist overhead or catch in motion. Top assists, left looks out and right returns.

## What moves

The same C++ pilot handles push-off, free drift, braking and return. The relative speed in cm/s comes from the suited occupant's velocity in the capsule. A push redistributes mass inside the spacecraft. See [sources and limits](../research/cabin.md#moving-between-the-couches-in-orbit) for the assumed forces and section through the cabin. Clearances constrain movement to a route from each seat and a path along the bank. There is no unrestricted six-axis body control. The rehearsal layout and grips are reconstructions.

The Web-29 download predates this feature. The native controls, physical controller and low-end hardware checks remain open.

## Browser checks on 30 December

Use a quiet-hours check in both checkouts, then forecast storage in main with the path and budget from [storage](../STORAGE.md). With the current assets and development server, run the following from the crew checkout. Choose a new RUN each time. Audio is muted at the isolated browser. The recording still uses the in-game sound graph.

```sh
cd web
export BASE=http://127.0.0.1:4185
RUN="../artifacts/verify/mobility-$(date +%s)"
for TEST in mobility mobility-photo mobility-live orbit-stick boarding-path
do
  ART="$RUN-$TEST" node --experimental-strip-types "test/$TEST.mjs" || exit 1
done
cd ..
python3 tests/boarding_path.py build/native/pilot build/assets "web/$RUN-boarding-path"
```

- Drift14 on the earlier build failed at release. Through drift29 the new tests exposed a blocked radio control, clipped captions at phone sizes and a wide camera too near the headlining. Drift19 checked the bore and surrounding lining with rays in the two exported tiers. Drift36 records the manual push, early catch and assisted return in six layouts. The actual pilot regained attitude hold on every one. The entry screen uses a real-time flag from the pilot. Fast time falls to 1× at release.
- Drift32 records a virtual controller, a daylight crossing, save and restore mid-flight, two clean stills with different cameras, seat-change recall and rewind. The exact crew poses, eye and mission state matched across load. Allow the clock to run about 55 simulated minutes beyond First orbit before release to try the day view from 03. At the start the ground is dark.
- Drift33 recorded the assisted crossing live in the wide view on WebGL 2 Low and WebGPU High. Each WebM had 489 video packets. Maximum adjacent video intervals measured 37 and 52 ms respectively. Last audio and video timestamps differed by 39 and 36 ms. These checks compare container timestamps and view poses. They do not measure acoustic latency or establish a hardware baseline.
- Drift34 found an overlap with a solar wing at 320 × 568. Drift36 moved the lower actions onto one row and passed the adjacent steering checks including 568 × 320. Drift35 sampled 43 boarding poses per motion setting and backend. The lens stayed at least 104 mm from the lining or controls and 223 mm from the suits. The first WebGPU walk took 15.45 seconds to open.
- The earlier wide frames in `artifacts/verify/drift33-mobility-live` show the gloves together at the lap. Those initial tests covered body position and clearance. Grasp22 revisits the same positions with the articulated grips.

## Check the journey home

The [new reach and window comparison](../research/cabin.md#reaching-the-rail) adds both arms to the helmet view. Use **Z** from the rail. At either end, the blue sleeve frames the view. Try **F** halfway across and look again from over the middle panel. The view has to clear real stowage, the glass opening and your arms. It depends on where the spacecraft is pointing and whether the ground is in sunlight.

- Grip25 passed the visibility and window checks, including both graphics tiers, an early catch and the day view in photo mode. In grip31 the reassessed real-time recordings had peak video gaps of 36 ms and 39 ms on Low and High. The exercise checks the position and rotation of each of the twelve visible joints at release and on arrival. Relative speed on the movement panel matched the live state throughout. The compact controls and both boarding paths also passed.
- Run `python3 tests/mission.py --crossing --restore drift --wasm build/wasm/pilot.mjs`. Grip07 ran the full pilot mission with a day-three return. The 37 accepted actions took the player from boarding through an early catch, a manual return to seat 01, a ground call, a sunlit observation, return burn, atmospheric entry, splashdown and recovery. The final forecast missed the simulated landing point by 1,032 m. A fresh restore at tick 176806 reproduced the final save and event history. The WebAssembly and native programs matched at all 474 observations and 20 critical events. This exercises the simulation independently of the graphics. The nearby-ship exercise has a fixed earlier arm time and runs separately via `--exercise --restore orbit`.
