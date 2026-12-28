# Mission control · SHAR rehearsal

## Enter the room

From **Begin mission**, use **K** or **Mission control**, then **B** or **Room**. Choose **Aisle** for a close view, or **Gallery** for the display bank. Drag or press the arrows to look around. The wheel or **+** and **−** change the lens. **Home** centers it. **U** toggles the controls. **B** or **Desk** brings back the full console. **K** changes to crew. These controls are in [Web-07](browser-week.md#web-07-from-an-extraction).

To exercise a real handoff, call a poll with **P** before boarding. Watch the crew report. Return with **K**, board and confirm readiness, use **X** for the seat and **K** then **B**. Poll again. When cleared press **Enter**, then switch to Vehicle with **E** and call **N** for no-go. The count holds. After a newer packet **R** acknowledges review. **D** returns to Director. A fresh poll must pass before release. Use **K** to see the hold in the capsule and **H** at the director station to resume the cleared count.

## Measured geometry

28 December 2026 UTC. [Source history and assumptions](../research/control.md#m3--physical-launch-room) cover G49 and F28–30. The Blender recipe exports two versions of nine prototypes. Repetition gives 38 consoles, 76 swivel chairs and 41 fictional controllers. Each uses the neutral CC0 source already credited under REC.Face. The two playable positions stay empty to avoid a camera inside a head. The motion follows the simulation clock. The occupied seats, job locations and work gestures are illustrative. All readings come from the live flight. Local clocks and command status are separate from the packet stream. Each picture in the middle bay uses the same optical camera, capped at five updates per second on Low and ten on High. It loses the view outside coverage. Other screens use a single atlas refreshed on packet, event, role, clock or status changes. No additional flight runs behind the wall.

The initial `hall-red.log` had no hall pack. The first two exports in `hall1-mesh.log` contained 23,828 Low and 65,780 High triangles before instancing. Both passed the 150-inch diagonals, pier spacing, chair base, height and aisle checks. Against the 631 × 420 G49 image, 18 independent panel, aisle and front-edge points gave 1.651 px median and 6.991 px maximum discrepancy across the 535 px bank span. In the first gallery comparison `hall6-compare.jpg` the main arrangements match, but the ceiling looks blue and there is very little indirect contrast on the walls and floor.

The F29 validation uses a homography from the four outer picture corners in a separate 2200 × 1329 image, approximating the clocks as coplanar with the display. The first eight clock centres failed in `hall7-wall-red.log` at 1.458% median and 7.809% worst error over 1150 px. Fitting the spacing and heights from G49 reduced these to 0.560% and 1.481% on F29 in `hall8-wall.log`. The extreme right counter differs by 17.03 px. The test cannot resolve mounting depth, and individual clock bezels still need close reference. These comparisons do not certify exact console dimensions.

## Reproduce

Use the documented desktop and browser [build inputs](../README.md). The normal assets and web preparation commands build the hall. The following is a faster repeat with those inputs already present. Choose new evidence folders. Keep quiet checks active.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --threads 3 --python-exit-code 1 --python blender/hall.py -- build/assets
python3 -Werror tests/mission_room.py build/assets
python3 -Werror tests/room_wall.py build/assets
cp build/assets/hall.glb build/assets/hall-low.glb build/assets/hall.json assets/credits.csv research/sources.json build/web-data/
python3 tools/web_inputs.py
cd web
node_modules/.bin/tsc --noEmit
export BASE=http://127.0.0.1:4185
for suite in room room-review control field controller keyboard-route
do ART=../artifacts/verify/room-run-$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
```

## First browser run

The UI test first stopped at the missing entrance in `hall2-red-room.log`. The runs in `artifacts/verify/hall4-room` and `hall5-room` passed with headless Chrome at 1280 × 720 WebGPU and 1024 × 576, 393 × 852, 320 × 568, 844 × 390 and 568 × 320 WebGL 2. The action path verified the first incomplete poll, board, switch back, all three belt signals, fresh poll, count, vehicle veto, role handoff, pause and actual hold in the seat. The wider station, field and input runs in hall7 passed. Both desktop-sized layouts repeated after the clock correction in hall8.

The independent, unpaused browser animation loop in `hall6-room-review` measured 240 frame intervals for each of Gallery and Aisle. Mean 60.0 fps, median and p95 of 16.7 ms on this M4 Max in WebGPU (1920 × 1080) and WebGL 2 Low (1280 × 720), measured at full internal size. Short, display-limited samples exclude loading. Physical mobile, Windows and low-end hardware remain unverified.

Open work includes diffused lighting, realistic materials, closer staff contact, remaining functional stations and sight lines, first-person movement, physical controllers, transient link review, actual room sound, and the Unreal room. The room silences the external flight listener. The working two-dimensional desk remains available.

## Diffuse light and seated fit

28 December 2026 UTC. The earlier gallery view showed a blue ceiling and a much brighter floor than the photograph. The first `tests/room_light.py` run (hl1-red) found a ceiling median of 41 versus 101 and an aisle at 126 versus 81 on a 0–255 scale. The nearest ceiling light was as much as 26.4 px away. These samples compare the appearance of two images at 631 × 420. They do not measure lamp intensity or compensate for the exposure of the historical photograph.

The fixed surfaces use a diffuse grid lit from the modelled rectangular fixtures. A local ray test shades corners and fittings at authoring time. The first correction left an overly bright side wall (hl2). The adjusted lamp spacing and finish pass the five sample regions on both renderers. The ceiling is now 104 and the aisle 82. Median absolute error is 7.2, maximum 8.9 and worst lamp offset 1 px. See local `artifacts/verify/hl3-pair.jpg` for the light change and `hc5-room-review/{gpu,gl}-reference.png` for the final renders. The 18 held-out G49 points still have median error 1.65 px and worst 6.99 px. The independent F29 wall check passes.

The first pose check found survival hoods on office workers, followed by hand and hair clearance failures (hc1-red, hc2-contacts and hc3-contacts). I removed the hoods for this room, fitted hair and collars, lowered the seat from 489 to 452 mm, and adjusted neck pivots, wrists and arms. See [F31 and the seating assumptions](../research/control.md), `{hl3,hc4,hc5}-human.png` and `hc5-contacts.log`. Nine orientation samples per head and hand bounds above the keyboard clear the checked envelopes in both meshes. The lowest hand is 774 mm above the floor. These are sampled checks. They cannot rule out all intersections. Neck seams, fingers, clothing, repetitive typing poses and plastic finishes still show at close range.

Run after the normal hall export with the server on 4185, Chrome available, and NumPy and Pillow for the separate image checks. Use a fresh evidence directory each time.

```sh
python3 tests/mission_room.py build/assets
python3 tests/room_wall.py build/assets
python3 tests/room_staff.py build/assets
cp build/assets/hall*.glb build/assets/hall.json build/web-data/
python3 tools/web_inputs.py
cd web
for suite in room room-review
do BASE=http://127.0.0.1:4185 ART=../artifacts/verify/hc5-$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
cd ..
python3 tests/room_light.py artifacts/verify/hc5-room-review/{gpu,gl}-reference.png
```

The final hc5 exports have 33,350 Low and 98,034 High source triangles. The recovery recipe regenerated byte-identical High and Low rescue assets after the shared portrait edit. The six browser layouts passed again. Both desktop renderers also verified expired contact at core ticks 15225 and 16625, last packet 12740, a clock that kept advancing, no live plot and no optical feed. The four 240-interval runs held 60.0 fps mean, p95 16.7–16.8 ms on this Mac. hc6 passed `python3 tools/check_kit.py` (279 indexed sources), `python3 tests/quiet_hours.py`, `python3 tools/web_inputs.py` and `cd web && node_modules/.bin/tsc --noEmit`. Low-end frame times, physical input devices and the Unreal implementation remain open.

## Unreal room

28 December 2026 UTC. In a built desktop checkout run `python3 tools/desktop.py --mute --pad`. Press **K** to sit at the desk and **B** to enter the room. **J** and **L** cycle six views, arrows or drag look around, the wheel or **+** and **−** change magnification and **Home** restores the current shot. **Tab** clears the overlay. **E** and **D** switch between vehicle and director. **B** returns to the desk. **K** returns to the pilot. The director and engineer exercise above also works here. The right stick, stick click and D-pad have bindings. A physical controller still needs a test. An older standalone package does not include these changes.

The room is a separate local set. Its render origin has no geographical meaning. The flight camera, sound receiver and mission origin stay in flight coordinates. The exterior mix goes quiet while in the room. The cooking recipe stages the geometry under FlightData. The desktop converter reads the same two GLBs as the browser and outputs little-endian SHRM 1 with 64 anchor names and positions, then ten indexed groups in north, east, up centimetres. The tenth group is the back of the hall, excluded only from the photographic test angle. UV channels carry linear surface colour and finish data into the interior shader. Motion, contact and packet updates require no additional pilot.

The missing-file check is `artifacts/verify/mh0-red-data.log`. A separate parser in `tests/desktop_hall_data.py` checks both exports against the authoring manifest, original triangle totals, normals and baked shade variation. Data sizes are 1,871,091 bytes on Low and 4,292,779 on High, instanced into 324,442 and 936,464 source triangles in the set. A canvas atlas supplies all instruments and clocks. A shared optical scene capture feeds the central screen and 38 monitors. The room itself is excluded from the optical pass.

Rebuild the assets, native library, desktop inputs and materials as in the [README](../README.md). If the other materials are already current, the isolated update used `SITARA_ROOM_ONLY=1 python3 tools/desktop.py --mute --materials`. These checks used the developer build with no audio and no visible game window.

```sh
python3 tools/desktop.py --mute --build
python3 tests/desktop_hall_data.py build/assets desktop/Content/FlightData
python3 tools/desktop.py --mute --offscreen --room-test
python3 tools/desktop.py --mute --offscreen --room-test --low --size 1024x576
python3 tools/desktop.py --mute --offscreen --control
magick artifacts/ue/offscreen/room/room-04.png -gravity center -crop 631:420+0+0 +repage artifacts/verify/mh4-reference.png
magick artifacts/ue/offscreen/room-low-1024x576/room-04.png -gravity center -crop 631:420+0+0 +repage artifacts/verify/mh5-reference.png
python3 tests/room_light.py artifacts/verify/mh4-reference.png artifacts/verify/mh5-reference.png
```

Both presets passed 44 captures through station transfer, a negative poll, boarding, three restraint indications, manual veto, review, pause, crew hold, release, ascent, outage and first sampled fresh reception. The stale packet remained at tick 12760. At tick 119839 the received packet had tick 119830. See `artifacts/ue/offscreen/room{,-low-1024x576}/room-*.{json,png}` and `probe.log`. The two browser desktop routes passed after the generic link message change. The Low result is also in `artifacts/verify/mh5-recheck.log`.

The lighting test first failed at 1262 × 840 (mh3-red-light). The filmic response needed separate calibration for interior diffuse surfaces. The before and after are in `artifacts/verify/mh4-before-after.jpg`. Median absolute errors fell from 52.9 levels to 5.3 at both 1280 × 720 and 1024 × 576. Worst errors were 11.9 and 11.4 with maximum lamp miss of 1 px. See mh4-baselines and mh5-sweep. Do not transfer this exposure correction to the flight scene.

The initial High setup took 2501 ms with new shader work, 916 ms on a subsequent High run and 95 ms on a separate Low run. Those are single entry measurements and exclude startup. The long-range image was nearly featureless at 1601 and 2144 km. It needs a real angular resolution limit separate from the packet link. Other open work includes remaining stations, free movement, gesture and material detail, interior acoustics, a cooked room and tests on Windows and low-end hardware.

The original 19-frame desk suite passed (mh5-desk). At tick 641 the hold began and lasted 600 ticks, including a pause at tick 773. There was exactly one flight release at 1981. The separate scrub branch ended without release. `python3 tools/desktop_data.py` repeated with all nine binary mesh packs matching pre-run hashes (mh6-full). The source kit, browser inputs, TypeScript and quiet guards passed.

## Finite tracking camera

28 December 2026 UTC. See the two independent agency films, the separate Florida telescope reference and the [assumptions](../research/control.md#finite-ground-optics). The native and WebAssembly clients now get a separate line of sight and angular limit for the ground image. The last packet, signal status, telemetry age and power state remain separate. Losing detail leaves a labelled empty view. A fresh radio packet in orbit no longer restores a blank white image.

```sh
cmake --build build/native -j3
cmake --build build/wasm -j3
for d in native wasm
do
  ctest --test-dir build/$d -R '^(optical|optical_geometry|control|pilot|plumes|scenario|radio_network)$' --output-on-failure
done
python3 tools/web_data.py
python3 tools/web_inputs.py
python3 tools/desktop.py --mute --build
python3 tools/desktop.py --mute --offscreen --room-test --size 1344x756
python3 tools/desktop.py --mute --offscreen --room-test --low --size 1152x648
```

- The first independent check failed for a missing optical observation (op3-red). It then expected a visible plume-only interval on this flight (op4-native-eye). At 134.71 km, the near-axial geometry gave 5.94 samples across the body and 5.89 across the projected plume. See op5-angle and op5-fault. The six and eight sample thresholds stayed fixed. The actual flight now has an exact set of expected categories. The separate C++ test checks all 13 controlled cases including a side-on jet at 150 km, axial view, cutoff, motor shutdown, the finite Earth segment and both diameter limits.
- Both seven-test runs passed. `tests/optical.py` measured the first unresolved sample of its sparse flight sweep at tick 4500 (139.11 km), then Earth occultation at tick 14020. Power loss changed the receiver independently. Save and restore reproduced the result. See `artifacts/verify/op7-*.log`.
- The browser room test checks a visible climb and then loss of detail with continuing telemetry. See `op8-verify.jpg` and the [Web-07 extraction](browser-week.md#web-07-from-an-extraction). The Unreal captures are `artifacts/ue/offscreen/room-1344x756` and `room-low-1152x648`. Both passed 46 frames. At frame 38 the camera reached its 0.18335° horizontal limit. Frame 39 lost resolution with a fresh packet. Frames 41–42 lost sight over the horizon. At tick 119839, packet 119830 was fresh without an optical image. Frame 44 verifies the desk. Compare `artifacts/verify/mh3-orbit.jpg` against `op9-face.jpg` and `op10-face.jpg`.
- The centre 631 × 420 crops from frame 04 passed `tests/room_light.py` at both sizes. Median absolute error was 5.3 levels in each, largest errors 11.7 and 11.9 and lamp miss 1 px. Warm setup took about 147 and 96 ms on this Mac. Slow first shader use remains open. Check `artifacts/verify/op{9,10}-{room,light}.log` and the two probe logs. The sensor and optical system remain illustrative. Cloud and glare, calibrated contrast, independently established SHAR equipment and real low-end measurements remain open.

## Crew systems

28 December 2026 UTC. On the development branch, **Begin mission → Enter → Enter → K → B → C** boards three crew, marks them ready and places the operator at Crew systems. In the browser choose the duty from the station menu, or the seat from the room selector. In Unreal, right shoulder cycles duties and the room has a seventh viewpoint. **N** reports a no-go and requests a cabin check. Switch with **K** and confirm with **Enter**. Go back with **K → C** and use **R** once the reply arrives. **D** returns to the director. **P** starts a fresh poll. After GO, start the countdown or release a hold. There is no required walk.

The cabin and ground displays can be on different sampling ticks. The [model and evidence](../research/control.md#crew-systems-in-the-launch-room) explain the distinction. There are no invented vital signs. The crew station adds six channels to the 60-second plot. Z cycles pressure, CO₂, oxygen, charge, load and temperature. F freezes only this plot. No sample is drawn through a break. A crew review never removes a vehicle objection. Holding the count stops arm motion and leaves systems, sampling and the world clock running.

```sh
cmake --build build/native -j3
cmake --build build/wasm -j3
for d in native wasm
do
  ctest --test-dir build/$d -j2 -R '^(crew_desk|optical|optical_geometry|control|pilot|plumes|scenario|radio_network)$' --output-on-failure
done
python3 tools/web_data.py
python3 tools/web_inputs.py
python3 tests/desktop_suites.py
python3 tools/desktop.py --mute --build
python3 tools/desktop.py --mute --offscreen --room-test --size 1312x738
python3 tools/desktop.py --mute --offscreen --room-test --low --size 1120x630
python3 tests/room_monitor.py artifacts/ue/offscreen/room-1312x738/room-26.png artifacts/ue/offscreen/room-low-1120x630/room-26.png
cd web
node_modules/.bin/tsc --noEmit
export BASE=http://127.0.0.1:4185
for suite in crew-desk room control control-fit keyboard-route
do
  ART=../artifacts/verify/new-$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
```

- `tests/crew_desk.py` first failed when station 8 was unknown (cd1-red). Both eight-test sets passed (cd4) after adding role 8 and commands 51 and 52 without renumbering any previous input. The test opens a restraint, rejects an early reply and forbidden actions, uses two different request ticks, holds before launch, restores in transit, checks two independent vetoes and follows orbital cooling through the delayed sample. Old preflight routes use the existing five reports. Recordings using the new inputs need a new reader.
- The first browser attempt failed for a missing role selector (cd5red). Six layouts passed the two holds, crew reply and flight exercise. The room regression then found the elapsed-time label covering pause on 568 × 320 (cd7). The short landscape controls now occupy single rows. On a narrow phone the default seat gaze uses the primary monitor socket, with the age in view. Compare `artifacts/verify/cd7-room/short-veto.png` and `cd8-room/short-veto.png`, then `cd8-crew-desk/phone-seat.png` and `cd9-crew-desk/phone-seat.png`. All 11 layout checks and the director exercise passed. A new check caught an unchanged C after swapping to J (cd17red). Both keyboard routes passed the swap and disabled-letter checks (cd18).
- Unreal's 46-frame reference lacked the new observations (cd10-red-ue). High and Low each passed 58 frames. At tick 648 the seated pilot sent the report. The desk still lacked it at 654. At 656 it could review and the existing vehicle no-go remained in force. Stale packet 12760 held across loss. Packet 119840 was fresh at 119849. Compare `artifacts/verify/cd12-shots.jpg` and `cd16-shots.jpg`. The 1,360 and 1,088 px shots revealed white bands covering the names. Thick line caps crossed the cell boundary. The pixel check failed on both edges at 100% bright. Explicit filled rectangles reduced the two edge proportions to 38.5% and 0% at 1,312 px, 45.5% and 0% at 1,120 px. See `cd14-spill.log`, `cd15-corrected.jpg`, `cd15-spill.log` and `cd16-spill.log`. The remaining stripe at the left is intentional.
- This is an illustrative environment and readiness monitor. The station locations, vote timing, individual operator duties and cabin response protocol remain estimates. Physical phone, low-end machine, Windows and cooked-room tests remain open.

## Weather desk

28 December 2026 UTC. In the development browser build, press **K** at the pad, then **W** for Weather. **Z** cycles through east and north components, 2 and 6 km speeds, 2 km shear and the local storm column. **F** freezes a graph for inspection. The chair is at console 15. Use **B** and the Weather viewpoint to see the profile and the minimum wait on separate screens. Reproduction, assumptions and evidence [F36–F42](../research/control.md#weather-observations-and-training-assumptions) distinguish the rehearsal from a launch forecast.

Try **Begin mission → Enter → Enter → Enter**. Before the service arm moves use **K → W → I** or choose **Training storm**. A weather objection freezes the launch countdown and arm travel together. Watch the wind reverse and the minimum wait change with each discharge. **3** requests fast time, capped at 100× for the crossing. Use **K** to return to the pad. Try the Tower camera and tilt upward with seven presses of ↑. Use **K → W** to return to the station. **R** requires a new safe sample, **D → P** starts another poll and **H** releases after all five GO votes. **N** can object under fair conditions too. Only a director can scrub.

```sh
python3 tools/quiet.py
python3 ../../tools/quiet.py
cmake --build build/native -j3
cmake --build build/wasm -j3
ctest --test-dir build/native --output-on-failure -R '^(weather_desk|crew_desk|optical|optical_geometry|control|pilot|plumes|scenario|radio_network)$'
ctest --test-dir build/wasm --output-on-failure -R '^(weather_desk|crew_desk|optical|optical_geometry|control|pilot|plumes|scenario|radio_network)$'
python3 tools/web_data.py
python3 tools/web_inputs.py
cd web
node_modules/.bin/tsc --noEmit
export BASE=http://127.0.0.1:4185
for suite in weather-desk storm keyboard-route room crew-desk control
do ART=../artifacts/verify/weather-$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
PACE=1 ART=../artifacts/verify/weather-draw node test/storm.mjs
```

- Before implementation, station 9 failed in `artifacts/verify/wx1-test.log` and the browser selector failed in wx5. The final wx13 checks passed 9/9 on each pilot. The first discharge is tick 1499 in this script. At 1504 the receiver has neither a flash nor a notice. At 1505 it has both. The script checks ordinary flight on a branch before onset, manual vetoes, pause, loss of clearance, conflicting exercises, delayed profile values, save and replay with identical state, a fresh poll, ascent and a separate scrub.
- The browser test passed at 1280×720 High, 1024×576 Low and four emulated touch sizes down to 320×640 and 568×320. Inspect `artifacts/verify/wx13-weather-desk/`. Room, crew, control and remapped keyboard checks also passed in wx8. The three-way assignment W → I, I → W, C → J changes the corresponding labels and accessibility shortcuts together.
- The initial wx9 chase pair at T−57 showed changing exhaust and no local storm layer. The upward wx11 tower view exposed long streaks. Compare `artifacts/verify/wx12-compare.jpg` and `wx13-current.jpg`. The revised rays sample a folded vertical cloud section independently of the rain column. Both GPU paths captured 18 views each in `wx13-storm/`. A predominantly horizontal, uneven cloud base and a softer shaft now sit above the warm horizon. The degree of dimming is estimated. The model lacks a full convective forecast, individually rendered rain drops and thunder. Weather-specific audio is open.
- Renderer diagnostic wx14 at 1280×720, fixed state in headless Chrome. After 30 warmups, each of the four 180-frame samples averaged 60.0 Hz. The p95 animation intervals for fair sky and closest approach were 18.0 and 17.8 ms on High WebGPU, 17.1 and 17.3 ms on Low WebGL 2. The corresponding CPU submission times were 3.6 and 3.7 ms, 4.5 and 4.6 ms. See `artifacts/verify/wx14-storm/*.json`. This isolates rendering on the development host. It excludes physics worker pacing, installed hardware and the low-end PC requirement.

## Weather on desktop

28 December 2026 UTC. Update the native library first. The local development game requires a fresh planet material. Use `python3 tools/desktop.py --mute --materials` for a new set, or the isolated update below for an existing set. From the preparation checkout run the following commands, using a new proof label on each rerun.

```sh
python3 tools/desktop.py --mute --build
SITARA_PLANET_ONLY=1 python3 tools/desktop.py --mute --materials
python3 tests/desktop_suites.py
python3 tools/desktop.py --mute --offscreen --room-test --size 1312x738 --proof-label wx26
python3 tools/desktop.py --mute --offscreen --room-test --low --size 1120x630 --proof-label wx27
H=artifacts/ue/offscreen/room-1312x738/wx26
L=artifacts/ue/offscreen/room-low-1120x630/wx27
python3 tests/room_monitor.py "$H"/room-{26,54}.png "$L"/room-{26,54}.png
python3 tests/weather_contrast.py "$H" "$L" artifacts/verify/wx23-storm
python3 tools/desktop.py --mute --pad
```

The controls match **K → W → I** in the browser. **B** toggles the room. In the room, **J / L** move the viewpoint. **W** takes over weather duty from another desk. The right shoulder cycles duties and the top face button starts the exercise at Weather. The new pad bindings still need a physical controller test.

- The original 58-position tour failed the extended test. wx19 High and wx20 Low each passed 80 positions. The wire, cabin and delayed signal checks stayed in place. See `artifacts/verify/wx19-overview.jpg`. A rising cloud column darkened the pad while the long-range view remained unusually clear.
- The added [rain path](../research/control.md#rain-path-to-the-tracker) test first failed for an absent extinction value in wx21. wx23 passed nine native and nine Wasm checks, six browser layouts and matched 720p frames from both renderers. wx24 exposed the missing closest-approach desktop frames. wx25 rebuilt the editor. wx26 High and wx27 Low passed 84 captures each, both monitor checks and the contrast test. The receiver held the tick 26150 packet through loss, then supplied a fresh sample from 133240. This host passed offscreen input and image checks. Installed Windows, cooked desktop, listening and low-end devices remain open.
- Compare `artifacts/verify/wx23-beam.jpg`, `wx26-contrast.jpg` and `wx27-contrast.jpg`. The same region of the launch vehicle remains distinguishable through rain in all four views.

| Tracking image | Approach | Core | Clear | Core / clear |
| --- | ---: | ---: | ---: | ---: |
| Browser High | 49.65 | 25.72 | 50.75 | .507 |
| Browser Low | 51.85 | 25.19 | 52.78 | .477 |
| Unreal High | 43.61 | 22.84 | 39.06 | .585 |
| Unreal Low | 42.93 | 22.61 | 39.05 | .579 |

Values are standard deviations of display luma in the central crop. Exposure, framing, held MET and scene lighting differ between clients. Compare within each row. The weather passage has an approximate vertical structure and the station uses a local path to the pad. No operational accuracy or exact pixel parity is claimed.

## Dynamics and tracking

28 December 2026 UTC. Use the [development browser](http://127.0.0.1:4185/flight.html), or follow the [browser setup](../README.md#fly-in-the-browser) in the development checkout. The Web-08 download predates this duty.

1. Choose **Begin mission**, then press **Enter** twice for boarding and readiness. Press **K** for Mission control, **G** for Dynamics. On touch use the station selector. The desk stays empty until release.
2. For a deviation, use **Test +2°** or **I** before starting the countdown. This deliberately changes guidance for this flight. A clean flight needs no intervention.
3. Go to the director with **D**, call the poll with **P**, wait for all five stations and press **Enter** to authorize. Use **G** to return to Dynamics. **2** requests 10× except during protected windows. **1** restores real time.
4. **Plan** displays the displacement of the received fix from the independent ascent at the same epoch. Read the three projected components, total position error and velocity difference. **Data** compares height and speed. **V** switches between the received fix and instantaneous orbit estimates. **Z** cycles plot channels, **F** freezes only the plot and the left and right arrows step through received samples. The numeric status and camera keep updating. Use **B** then **G** for the tracking monitors. **B** closes the room.
5. Above 500 m or 12 m/s, **N** reports the deviation. The director can read back the report with **D → R**. The report records the body and source tick. The limits are specific to this exercise. Acknowledging never changes guidance.
6. Once a released body is detected, select it from the map menu. Its previous track does not connect to the new one. A green circle marks the received point. An amber square and a dashed line indicate the conditional coast endpoint 30 seconds after that fix. Unavailable forecasts show the reason. After loss the station holds the last fix with its age and disallows a new report. The optical camera, the primary radio and secondary tracking can lose coverage independently. See [model, assumptions and sources](../research/control.md#dynamics-and-tracking).

### Tracking checks

Run in the development tree with the prepared site and a local browser server on port 4185. Apply both quiet-hours checks and the storage forecast first.

```sh
for engine in native wasm; do
  cmake --build build/$engine -j3 || exit 1
  ctest --test-dir build/$engine --output-on-failure -j2 -R '^(dynamics|weather_desk|crew_desk|optical|optical_geometry|control|pilot|plumes|scenario|radio_network)$' || exit 1
done
python3 tests/optical.py build/native/pilot
python3 tests/optical.py build/wasm/pilot.mjs
python3 tools/web_data.py
python3 tools/web_inputs.py
cd web
node_modules/.bin/tsc --noEmit
for name in dynamics-live dynamics keyboard-route room crew-desk weather-desk control track survey; do
  BASE=http://127.0.0.1:4185 ART=../artifacts/verify/next-$name node --experimental-strip-types test/$name.mjs || exit 1
done
```

- Before implementation, role 10 failed in the pilot and the browser lacked the selector (`dy00-red.log` and `dy04-dynamics.log`). At T+110 s the 2° drill now gives 1084.580 m radial, −1999.484 m transverse and 170.713 m normal. The independent check projects the actual displacement from a separate clean flight and checks rotation, orbital elements, timing and velocity. The 30 s HS.1 prediction at tick 3980 agreed with its integrated height at 4580 within 0.001 m. Both use the same force laws. This checks numerical consistency only.
- Cutting radio power initially left a fresh fix until the next tick (`dy11-link.log`). It now drops immediately. Power restored at tick 121002 still leaves the last sample stale at 121010. The first new solution arrives at 121015. Escape has no matched plan. Both native and Wasm passed all ten selected CTests, the separate optical test, restore and branching (`artifacts/verify/dy13-*.log`).
- Switching back to the director exposed a stale or clear frame after an unnecessary canvas resize. The first and second camera images at the same tick now match byte for byte. Compare `artifacts/verify/dy07-lost.jpg` and `dy09-optics.jpg`. The smallest map used to be only 39 pixels high. Compare `dy06-handheld.jpg` and `dy09-short.jpg`. The new test requires 88 pixels or more and checks the action bounds, forecast, track change, monitor data, readback and loss down to 320 × 568 and 568 × 320. The keyboard, room, weather, cabin, control, camera and survey regressions are in `dy10-*.log`.
- The final browser rerun (`dy14-dynamics.log`) passed seven layouts. Compare `dy14-compact.jpg` for the 320 × 568 director readback and booster selection. The live clock test delivered a flag and a director acknowledgement on each backend. During 10× ascent each run measured 240 animation intervals. On this Mac the 1920 × 1080 WebGPU trial averaged 60.0 fps with p95 16.70 ms. The 1280 × 720 Low WebGL 2 trial averaged 60.0 fps with p95 16.80 ms. The live reports used ticks 2530 and 2520 and were sent at ticks 2537 and 2532 respectively. See `artifacts/verify/dy14-dynamics-live`. These muted headless desktop runs do not establish low-end device or physical touchscreen performance.

## Tracking on desktop

28 December 2026 UTC. In the built development checkout run `python3 tools/desktop.py --mute --pad`. Use **K → G** for Dynamics and **B → G** for its seat. Follow the [browser exercise](#dynamics-and-tracking). **Q** advances to the next detected body, **A** restores the primary and **V** toggles the right display. These three shortcuts also work in the browser. **N** reports a departure to the director. **D → R** reads it back. The ascent error, map, coast validity, source tick and acknowledgement are shared. The UE controller bindings are implemented but still need a physical device check. The camera for comparing the hall with G49 is reserved for tests.

From the development checkout, prepare the existing materials and use fresh labels under the corresponding verified warm capture roots. Use the storage forecasts in [storage](../STORAGE.md) before each run. For the Low run, add `--low`, change the size to 1120x630, point REF to the matching room-low-1120x630 folder, change ART and pass `LOW=1` to the browser.

```sh
python3 tests/desktop_suites.py
python3 tools/desktop.py --mute --build
python3 tools/desktop.py --mute --offscreen --room-test --size 1312x738 --proof-label next-track
UE=artifacts/ue/offscreen/room-1312x738/next-track
python3 tests/room_monitor.py "$UE"/room-26.png "$UE"/room-54.png
python3 tests/weather_contrast.py "$UE"
WEB=artifacts/verify/next-compare
(cd web && BASE=http://127.0.0.1:4185 ART=../$WEB REF=../$UE node --experimental-strip-types test/dynamics-parity.mjs)
python3 tests/track_grid.py "$UE" "$WEB"
```

- The old probe ended at room-83 (`dy15-red.log`). Both final UE 5.9 Mac runs passed 112 shots, with the original 84 preserved and 28 steps in a fresh training flight. High evidence is in `artifacts/ue/offscreen/room-1312x738/dy23`. Low evidence is in `artifacts/ue/offscreen/room-low-1120x630/dy24`. Use 93 for ascent, 98 for readback, 101 for the first booster, 102 for orbit, 104 for the monitors and 110 for signal loss. Earlier contact and storm checks passed again. Both receiver and optical camera still operate independently.
- The paired browser test presses the controls itself. Only the checker reads the desktop JSON. One repeat issued Enter during loading and remained on the pad (`dy23-compare.log`). The checker now waits for the boarding button at tick zero and checks command count, readiness, poll, launch state, full tracking object and the monitor values. Both independent repeats matched all 28 steps and 8843 numeric comparisons exactly (`dy25-compare.log` and `dy24-compare.log`). This does not establish equivalent rendering or real-world accuracy.
- The first map grid measured 200 in an 8-bit luminance channel against a median of 12 over open water, compared with browser 37–39 over 9. HUD line alpha had left the grid too prominent. A test failed on this contrast (`dy21-grid.log`). The revised linear color gave 46 over 12 at both settings. Review `artifacts/verify/dy25-revised.jpg`. The labels, plate carrée plot and seat assignments remain illustrative. Seven browser layouts and two remapping paths passed again with Q and A. See `dy26-*.log`.

## Communications chair

28 December 2026 UTC. On the [development server](http://127.0.0.1:4185/flight.html) use **Begin mission**, **Enter** three times and **3**. Once the upper stage has separated, **T** opens the radio. **B** takes the operator to the matching chair. From another chair use **T** or the station list. **Q** cycles Auto, Sriharikota and Kourou. **Enter** calls or cancels an unsent request. **K** opens the crew side of the exchange. Once the call is received, **Enter** samples the instruments and attempts delivery. **B** returns to Communications. From the chair, **B** restores the detailed radio panel, which also exposes the readings as text. Use the onscreen station selector and action buttons for the same controls on touch screens. The chair is in development after Web-08.

The [station and room evidence](../research/control.md#communications-chair) supports the rehearsal. The central optical screen can lose sight while the radio is linked. The left monitor shows carrier and pass estimates, delay, missed contacts and the last telemetry packet with age. The right monitor shows the most recent delivered response, including its battery, pressure and carbon dioxide readings, original tick, age and receiving station. A held sample has its own status. The viewer can change station or open the full radio panel without discarding an unsent uplink selection. Selecting a station before a call has no effect on the core until the operator requests the report.

### Communications browser checks

Use the quiet-hours and free-space checks first. In `web` on a checkout with the [prepared datasets](../README.md#fly-in-the-browser), run the development server on 4185. In a second shell run the following.

```sh
for test in comms-desk comms-live radio room keyboard-route dynamics room-review
do
  BASE=http://127.0.0.1:4185 ART=../artifacts/verify/comms-$test node --experimental-strip-types test/$test.mjs || break
done
```

The scripted pass uses the standard rehearsal with an immediate launch decision. An actual player's time on the pad changes the timing. Local evidence in the development checkout is under `artifacts/verify`.

| Situation | Observed network tick | What the chair showed |
| --- | --- | --- |
| Rise over Kourou | 195522 | Signal present, held packet 130750 |
| Still waiting | 195534 | Packet 130750 |
| Complete frame | 195535 | Packet 195530 |
| Crew samples just before loss | 205880 | The crew keeps a copy after loss at 205882 |
| Returning carrier via Sriharikota | 239624 | No reply displayed |
| Delivered | 239625 | Report 205880, age 00:28:07.25, distinct from current telemetry 239620 |

- `co01` rejected a missing station. `co05` caught a one-color room after a line wrap changed the render area. Both the clock and controls had continued to work. Resizing before drawing fixed this. `co09` caught the last completed request replacing a new uplink choice. `co10-comms-desk` passed all 60 composited captures at 1280 × 720 WebGPU and 1024 × 576, 393 × 852, 320 × 568, 844 × 390 and 568 × 320 Low WebGL 2. The central samples contained 105 to 121 quantized colors each. See `compact-old.png`, `gpu-stored.png` and `gpu-received.png` with each matching trace.
- `co06-radio` passed the prior flat panel workflow, save, replay and delayed exchange on four layouts. `co06-room` and `co06-dynamics` passed. `co08-keyboard-route` verified both input layouts after correcting the premature shortcut announcement. `co08-room-review` was invalidated by a development reload and repeated on stable source.
- The saved pass in `co10-comms-live` resumed under the ordinary animation loop. Both 1920 × 1080 WebGPU and 1280 × 720 Low WebGL 2 held the original reply tick 195571 while telemetry advanced from 195570 to 195650. Each run averaged 60.0 fps over 240 intervals, with 16.7 and 16.8 ms p95 respectively. `co10-room-review` measured 60.0 fps in gallery and aisle for both. These are headless, muted Chromium observations on this Mac. Emulated touch and the Low preset do not certify physical phones, other browsers or low-end computers. TypeScript, input pack, quiet hours and kit checks passed in `co10`.

## Communications on desktop

28 December 2026 UTC. In a prepared Mac editor checkout, run `python3 tools/desktop.py --mute --pad`. **Enter** three times starts a supervised flight. **3** requests acceleration within the live limits. Use **T → B** after upper-stage separation, **Q** for the route, **Enter** for request or cancel, **K** for the crew panel, **Enter** once the call arrives and **B** to return to the chair. **D** visits the director. **T** returns directly to Communications from a chair. For detail, **B** restores the full panel. The earlier archive and the packaged Mac test predate this chair.

The room operator sees a carrier name before the telemetry can refresh, the original report epoch and the station that delivered it. The independent readout surfaces occupy a fifth row on the shared screen texture. No new mesh, actor, camera feed or copy of the flight is required. The first view of a new packet initially mixed the digits with the previous frame. We use the engine's spatial antialiasing fallback only for the room viewport in this game world. The offscreen optics and other views keep their engine settings. Check fine geometry for shimmer in a moving view.

### Matched exchange

After the usual quiet-hours, local budget and preparation checks, run `python3 tools/desktop.py --mute --build`. Use two fresh proof labels in place of the example paths.

```sh
python3 tests/desktop_suites.py
python3 tools/desktop.py --mute --offscreen --room-test --size 1312x738 --proof-label radio-high
python3 tools/desktop.py --mute --offscreen --room-test --low --size 1120x630 --proof-label radio-low
python3 tests/room_persistence.py artifacts/ue/offscreen/room-1312x738/radio-high
python3 tests/room_persistence.py artifacts/ue/offscreen/room-low-1120x630/radio-low
cd web
BASE=http://127.0.0.1:4185 REF=../artifacts/ue/offscreen/room-1312x738/radio-high ART=../artifacts/verify/radio-high node --experimental-strip-types test/comms-parity.mjs
LOW=1 BASE=http://127.0.0.1:4185 REF=../artifacts/ue/offscreen/room-low-1120x630/radio-low ART=../artifacts/verify/radio-low node --experimental-strip-types test/comms-parity.mjs
```

Use the [tracking tests](#tracking-on-desktop) for the earlier checks too. For each pass the harness starts a fresh independent browser flight, drives the same controls and compares the emitted results only in Node. The desktop suite runs three flights in series, the browser one. The test asserts those local run numbers separately. Both use seed 271226 and branch 1.

- `co11` failed on the missing room button. `co12` passed the updated panel tests. `co13` exposed a shared translation unit naming collision with Systems. Giving the tracking rows a specific name restored the build. `co15` and `co18` passed the first 148-step Mac suite. The first cross-run comparison stopped on the different run numbers. After checking those separately it found a missing browser rate command. The browser now handles 1, 2 and 3 from flight in addition to the earlier station and yard controls. `co17` and `co18` matched 36 radio states at each quality setting.
- The [instrument pair](../research/control.md#communications-chair) showed 0.2 s in Unreal and 0.3 s in the browser for five ticks. `co19` rejected the absent exact display value. Both use hundredths of a second now. The updated test repeats radio reception at tick 195535, with identical camera, texture update count and simulation state. Measure the RMS difference in the packet number and age against their settled appearance, relative to the whole old-to-new change. Require a visible signal over 4 luma levels and residual below 5%. `co20` failed at 33.8% on the packet number. See `artifacts/verify/co21-readback.jpg` for the same source state and lens before and after. `co21-monitor.jpg` compares Unreal and browser.
- The UE 5.9 editor built on Mac. `co21` and `co22` passed 149 captures each, with all earlier duties, feed bounds, Weather contrast and Dynamics grid checks. On High the two changes measured 12.28 and 31.52 luma levels RMS. On Low they were 11.61 and 32.31. Residual was 0.00 in all four measurements. For each preset 37 radio states and 1,314 numbers matched between UE and Chrome, along with 28 Dynamics states and 8,843 numbers. Maximum numeric difference was zero. The age strings and receiver fields matched. For graphics evidence use `artifacts/ue/offscreen/room-1312x738/co21` and `artifacts/ue/offscreen/room-low-1120x630/co22`, frames 118, 120, 133–135, 139, 142 and 143, and `artifacts/verify/co21-communications` and `co22-communications`.
- Keyboard remapping and live replay passed in `co18`. The final browser checks in `co22` passed six layouts including the flight rate keys on keyboard, quiet hours, input pack, TypeScript and kit checks. Both live presets averaged 60.0 fps with 16.70 ms p95 over 240 intervals. No Windows, physical device, packaged parity, headset or low-end hardware result is inferred from the Mac editor and browser here.

## Recovery chair

28 December 2026 UTC. In the [development browser](http://127.0.0.1:4185/flight.html) choose **Choose phase → Night splashdown → Start here**. Press **N**, select **Recovery team** and choose **Control room** or press **B**. The other ground desks can hand over with **Y** when eligible. Use **Q** or the order list, then **Enter** or **Apply**. **B** opens the extended desk for heading and speed. **K** hands back to the flight crew.

- Wait for the flash and the first received radio position. The left screen gives the report epoch, local search radius and surface range from the ship. Forecasts have a landing tick and no observational age. An overdue report turns amber. The right screen samples the waves at the approach to the ship and counts people transferred.
- Press **A** or select **Search plot**. North is up. The white square is the ship, the cross the best available estimate, the blue ring the boat. The plotted radius uses the stated scale. Choose **Go to fixed point** to leave a diamond at the original assignment as later reports shift the cross. **Follow updates** hands steering back to the boat. The numeric range is from the boat to the reported fix. All symbols can occupy the same point.
- Wait for launch clearance, follow the reports, send the swimmer and begin towing. Transfer to the ship, haul in, latch the fixture and close the gate. Drain, equalize and open the hatch. Assist each person aboard. Open the desk for the mission review.
- [The sources and estimates](../research/recovery.md#recovery-chair-and-search-plot) distinguish the training instruments from the trial evidence. The new chart draws in the optical picture's vacant texture cell only during the Recovery duty with a surface plot available and no live optical picture. The other two displays use spare cells on the existing texture. Neither resolution tier needs an additional display texture.

### Search checks

From the prepared feature checkout, after both quiet checks, the native and Emscripten build directories and the preview on 4185 are available.

```sh
for platform in native wasm
do
  cmake --build build/$platform -j3
  ctest --test-dir build/$platform --output-on-failure -j2 -R '^(dynamics|recovery_watch|weather_desk|crew_desk|optical|optical_geometry|control|pilot|plumes|scenario|radio_network)$'
done
python3 tests/boat.py --native build/native/pilot --restore
python3 tests/locator.py --native build/native/pilot --restore
python3 tools/web_data.py
cd web
node_modules/.bin/tsc --noEmit
for test in recovery-desk recovery-live comms-desk keyboard-route room dynamics
do
  node --experimental-strip-types test/$test.mjs
done
```

- Local evidence under `artifacts/verify`. Both `rc17-ctest-*` runs passed 11 selected checks. The new test verifies the 185 m approach offset, a finite difference of the surface height, calm water, delayed delivery, held fix, radius, range, retained assignment, sighting and restore. `rc17-desk` and `rc17-locator` passed the earlier navigation, accident, aid failure, rate and restore paths. The first missing-range failure is in `rc15-watch.log`. The new field agrees with the existing boat meter.
- `rc10` exposed clipping of the rate menu at 320 px. `rc14-comp.jpg` and `rc14-touch.jpg` showed symbols concealing one another. Compare `rc18-comp.jpg` and `rc18-touch.jpg` for the nested shapes and numeric range. `rc18-recovery-desk` passed 66 chair states across six layouts plus close views, from 320 × 568 and 568 × 320 through 1280 × 720. Two runs continued through the three transfers and opened the final log. Four ran a fixed assignment, hold, handover and return to crew. The composited views and the underlying readings were checked separately. `rc18-comms-desk`, `rc18-keyboard-route`, `rc18-room` and `rc18-dynamics` passed.
- `rc19-recovery-live.log` exposed a 1.42 m gap when comparing a monitor sample with a later core tick. The sea display and chart sample at least once per five ticks, plus relevant events. `rc20-recovery-live/{gpu,gl}-timing.json` includes the unsynchronized snapshot and a separate comparison at exactly the display tick. Both unsynchronized samples were three ticks old (0.15 s). Values matched the same-tick state exactly. The boat closed from 1560.8 m to 1464.6 m on WebGPU at 1920 × 1080 and to 1461.3 m on Low WebGL 2 at 1280 × 720. Both measured 240 intervals at 60.0 fps, median and p95 16.70 ms, in muted headless Chrome on this Mac. Inspect `rc20-plan.jpg`, `rc20-gl.jpg` and the PNGs alongside the timing records. This does not qualify low-end hardware, a physical phone or desktop parity.
- After adding the keyboard hints, `rc19-types.log`, `rc19-quiet.log`, `rc20-recovery-desk.log` and `rc20-keyboard-route.log` passed, including 59 guarded suites in the quiet-hours inventory, all six layouts, key reassignment, letter lockout and the tap route.

## Recovery on desktop

28 December 2026 UTC. Run `python3 tools/desktop.py --mute` in the prepared Mac checkout. Choose **Night splashdown** in **Choose phase**, press **N**, **↑**, **Enter** and **B**. The full panel also has a **Control room** button. **A** switches between the search chart and the whole console. The boat, ship and crew orders use **Q** and **Enter**. **B** returns to the full desk. **K** leaves for the crew during the exercise. After the final transfer, use **A** to inspect the final fix, then **B** for the recovery log.

### Night recovery comparison

The fourth exercise in the Unreal room suite uses the ordinary SI_START_WATER initializer and real client inputs. The browser starts a separate phase, with no desktop states sent to the tab. Compare the received search fix, wave sample, spherical chart offsets, surface range, phase, recovery state, all desk options and enabled flags at the recorded ticks.

```sh
python3 tools/desktop.py --build --mute
python3 tools/desktop.py --mute --offscreen --room-test --size 1312x738 --proof-label high-ship
python3 tools/desktop.py --mute --offscreen --room-test --size 1120x630 --low --proof-label low-ship
cd web
BASE=http://127.0.0.1:4185 REF=../artifacts/ue/offscreen/room-1312x738/high-ship ART=../artifacts/verify/high-ship node --experimental-strip-types test/recovery-parity.mjs
LOW=1 BASE=http://127.0.0.1:4185 REF=../artifacts/ue/offscreen/room-low-1120x630/low-ship ART=../artifacts/verify/low-ship node --experimental-strip-types test/recovery-parity.mjs
```

Use distinct proof labels and check available space before each run. Also repeat `dynamics-parity.mjs`, `comms-parity.mjs` and the existing monitor checks under [Matched exchange](#matched-exchange). All launchers should be muted and offscreen on unattended runs.

- `artifacts/verify/rc21-before.log` demonstrated the prior missing slot 149. The independent keyboard path reached tick 5146158 with 32 commands. The first paired builds in `rc24` and `rc25` matched 14,256 numeric fields across 52 states on each tier. The first-pass wall screens, overlapping blue ring and green cross at 8.6 m, and received count are visible in `rc24-first.jpg`, `rc24-bold.jpg` and `rc25-review.jpg`.
- The terminal HUD advertised a final chart on Mac while input ignored it. The browser speed control also remained live (`rc26-recovery-desk.log`). The revised test opens the chart at completion, confirms three aboard, then reads the recovery log. The terminal status stays green while the old location retains its amber held indication. The browser locks speed, pause, duty changes and order entry there. `rc27-*` passed TypeScript, the 60-suite quiet inventory, six recovery layouts, general room input and key remapping. `rc28-build.log` records the Mac editor rebuild.
- `rc29` High at 1312 × 738 and `rc30` Low at 1120 × 630 each passed 202 captures and the prior wind, optics, tracking grid and residual-image checks. Both paired runs matched 53 recovery states and 14,684 numbers each, including the 0.45 s delayed reception, paused command, full helm visit, swimmer, tow, well, door, three assisted transfers and final chart. The reported maximum difference was zero. Earlier comparisons matched another 8,843 dynamics and 1,314 radio values per tier. See the two `*-recovery.log` files, `rc29-log.jpg`, `rc29-final.jpg` and `rc30-final.jpg`. Inspect the originals in `artifacts/ue/offscreen/room-1312x738/rc29`, `artifacts/ue/offscreen/room-low-1120x630/rc30` and `artifacts/verify/rc{29,30}-recovery`. The paired images use the same input and ticks. Fonts, crop and symbol stroke thickness differ. This covers the editor, keyboard and emulated browser touch. It leaves cooked clients, physical controllers and devices, low-end PCs, training layout accuracy and a full exercise without the phase chooser open.
