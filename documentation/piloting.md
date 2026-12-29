# Fly HLVM3 · 29 December 2026

The first action in [SITARA](http://127.0.0.1:4185/flight.html) is **Fly HLVM3**. From the main checkout on the development Mac use `npm --prefix .local/crew-loop/web run dev -- --port 4185`. **F** starts with five seconds left. **Begin mission** and Enter on the opening canvas keep the longer mission available. Choose **Take control** in the countdown or during the climb to join in from there.

## First attempt

1. Watch the lights change on the stack. **H** holds or releases the countdown. After ignition try a short press on **W**. The white diamond moves first. The orange marker is where the nose has actually reached. The cyan ring follows the planned ascent. In assisted mode releasing the keys eases the command back toward that ring.
2. **W** pitches forward, **S** pitches back. **A / D** steer across the track. **Q / E** roll. The six on-screen keys work by touch. The left stick on a standard controller controls pitch and yaw, and the right changes the view. A controller must be centred before taking over. The display shows actual pitch in the launch plane, nominal elevation, measured cross-track angle and body roll rate. At the edge of the dial the markers show direction only.
3. **R** or the amber button cycles assisted, direct and automatic. Direct holds the commanded angles when you release. Roll damps to rest. If you stay vertical you can climb very high and still miss orbit. Re-engage guidance to try a correction. **4** shows the flown track and an unpowered forecast. A surface crossing early on is normal with further burns still ahead.
4. **V** or the stages button switches to manual separation and upper ignition. The liquid core lights while the boosters are burning. At T+136 in this rehearsal, press **Enter** or tap **Release boosters**. Release the core after its cutoff and wait for clearance before ignition of the upper stage. Each action becomes available when its physical gate opens. You can switch back to automatic stages. The solids cannot be throttled.
5. Use **Space** to pause, **C** to switch cameras, **X** for a seat, **U** to hide the instruments, **F5** to save and **F8** to review. An active stick recorded in a save remains in the tape. On returning to live control the client orders neutral if needed. Branching also centres it. The menu can restart from T−5.

## Read the climb

In the development build, switch between three pages while you fly. Tap the blue tab to cycle them on small displays. The readings use the current shared simulation snapshot. They stay with the pilot through orbit. Mounted cameras, crew views, the map and replay keep their own instruments.

- **5 · Flight** shows climb relative to the reference sphere and horizontal speed relative to the rotating Earth at the vehicle's altitude. This removes planetary rotation from inertial velocity and projects the result onto the local horizontal plane. A stationary rocket at Sriharikota already has about 452 m/s of inertial speed. Thrust comes from the live engine sum. Wider displays also show proper acceleration in standard gravities and dynamic pressure.
- **6 · Fuel** tracks usable propellant in kilograms and as a fraction of the initial load. The two boosters share a row. The [vehicle model](../missions/gaganyaan/vehicle.json) reserves 240 kg per booster for separation. This estimate stays off the main propellant gauge. **Away** means a released stage. Service propellant also supplies attitude control.
- **7 · Orbit** projects the high point (apogee) and low point (perigee) from the instantaneous state under central gravity. Negative heights are below the reference sphere. An Earth crossing during early powered ascent is expected because the projection excludes future thrust. The map on **4** shows the path. [ISRO describes a 400 km mission](https://www.isro.gov.in/ISRO_EN/Gaganyaan.html). SITARA's [380–420 km band and one unpowered revolution](../missions/gaganyaan/reference.json) are game objectives. Both points must stay in range during the check. Inclination is in degrees relative to the equator.

### Try two trajectories

Choose **Fly HLVM3**, switch once to **Direct** with **R** before ignition and leave the rocket pointing up. Advance time with the rate selector. After the upper stage runs dry, choose **Rewind ascent** to inspect T+20. Scrub to another moment if you want, then select **Branch → Fly from here**. The original stays on this device. At T+20 press **R** twice to resume assisted guidance. Watch horizontal speed grow and the service burn lift the low point. Save the successful attempt with **F5** before using **Flight log → Return to original branch**. Open **Flight menu → Load saved flight** to compare. Both branches require available browser storage.

## Photos and video

While flying or watching a replay, use the camera button or **F2**. Time stops for framing. Drag, pinch, use the arrow keys or **+ / −**. **C** cycles suitable cameras. Home resets framing. On the chase camera the number is the relative dolly setting. Fixed cameras show the vertical field of view. Turn on the grid, try the remote camera and choose **Save photo** or press Enter on the canvas. The PNG contains the current rendered scene. The grid, messages and flight instruments stay on the display. **Back to flight** or **Esc** restores the previous camera and pause state. Opening the camera releases held inputs. The rocket continues under the same control mode when play resumes.

Choose **Record video** to use that framing and return to play. To film without stopping, press **F3** directly during flight. Press **F3** again or use the red stop button to download the clip. With the HUD hidden use **U** to bring the button back. The clip uses real time, including pauses. A paused mission stays paused until you resume. The microphone, desktop and other applications are outside the recording. Sound follows the game mix, including mute and the accelerated-time suspension. If game audio is unavailable the clip contains only video.

- The recorder requests at most 30 frames per second at the current canvas resolution. Frame spacing depends on hardware and workload. Choose Low before starting on a slow computer. The flight remains on its simulation clock.
- Finish before leaving the page. The recorder also finalizes on a drawing-buffer resize, when the page becomes hidden, or after a data chunk brings it to 96 MiB. A final chunk can make the file larger. The video stays in memory until download. Browser download settings apply.
- The tested path is Chromium WebM. The recorder can request MP4 where offered. Other browsers and containers need verification. If recording is unavailable, photos still work. The optional Film editor on the opening screen retains its own rehearsal and offline output. Live clips are separate from F5 flight saves.

The implementation uses [canvas capture](https://www.w3.org/TR/mediacapture-fromelement/), the [game audio destination](https://www.w3.org/TR/webaudio-1.0/#MediaStreamAudioDestinationNode) and [MediaRecorder](https://www.w3.org/TR/mediastream-recording/). For Chromium's streaming VP8 files, the game reads bounded windows, reconstructs the segment duration and writes seek points at recorded video keys. Encoded packet bytes and presentation times stay intact. For details see [EBML](https://www.rfc-editor.org/rfc/rfc8794.html#section-6.2), [Matroska](https://www.rfc-editor.org/rfc/rfc9559.html#section-5.1.5) and [Opus packet framing](https://www.rfc-editor.org/rfc/rfc6716.html#section-3). The last picture has a nominal 1/30 s tail if it ends after the final audio packet.

## What the controls simulate

These controls are original sandbox choices for a fictional rehearsal. [G24](https://www.isro.gov.in/ISRO_EN/GSLVmk3_CON.html) describes a family vehicle with core ignition during booster firing. [G12](https://www.isro.gov.in/ISRO_successfully_tests.html) describes the HS200 static test. [F48](https://www.isro.gov.in/media_isro/pdf/ResourcesPdf/SpaceIndia/Space%20India%20Sep%202013-Dec%202014.pdf#page=34) describes flex-nozzle control on S200. The [M4 onboard views](https://www.isro.gov.in/Chandrayaan3_onboard_video.html) are a conventional launch. Keep the [scenario values](../missions/gaganyaan/propulsion.json) distinct. No real crew-command interface, gimbal curve or pilot authority is inferred.

- The core uses 20 Hz commands. SI_AUTHORITY (12) selects automatic, assisted or direct mode. SI_STICK (59) packs three signed percentages as forward + 201 × right + 40401 × roll. Zero means release. A paused flight cancels a held stick. Leaving the crew station delegates steering and stages. Independent range tracking always starts from the reference law.
- Pitch follows the launch-plane tangent and local vertical. Cross-track tilt stays effective even when pointing straight up. Assisted commands move at up to 3°/s toward a trim bounded to ±6° on each axis. Direct pitch spans −90° through 180° and cross-track angle ±85°. Roll commands up to 6°/s. These are tuning choices. The existing finite torque, rigid-body dynamics and evolving inertia determine the actual response. Mid-step body orientation directs thrust, then gravity, atmospheric drag and propellant expenditure change the trajectory.
- SI_STAGE (60) selects automatic or manual mode, or executes one eligible action. The rehearsal waits for booster burnout plus one second, permits core separation after cutoff with the boosters gone, then waits two seconds from actual core separation. Spent stages retain mass until you release them. The escape tower, liquid core ignition, upper cutoff and orbital insertion remain automated. Detailed nozzle actuation, control allocation in coast, structural loads in extreme attitudes and collision between free stages remain approximations or open work. The exercise cannot establish real launch feasibility.

## Verification

Checkpoint **feat(flight): put the player at the controls of HLVM3**. Q06, Q19, Q21, Q24, Q30 and Q40. Gaganyaan 271226. Mac M4 Max arm64, 36 GiB, macOS 27.3, Apple clang 21, Chrome 159.0.8154.113 headless and muted. WebGPU High and WebGL 2 Low describe render settings on this Mac. Actual low-end hardware, physical gamepad, Windows and the new Unreal input path are untested.

From the crew checkout run the quiet and storage checks. Use `cmake --build build/native --target pilot -j2` and the corresponding `build/wasm` target with the local Emscripten environment. Refresh matching pilot files and sources in the ignored browser inputs. Run `python3 tests/piloting.py --peer`, `python3 tests/portable.py`, `python3 tools/web_inputs.py`, `python3 tools/check_kit.py`. In web run `node_modules/.bin/tsc --noEmit`. For each browser script choose a fresh ART directory and set BASE to the local preview. Evidence below is under `artifacts/verify/`.

| Exercise | Observed | Result and evidence |
| --- | --- | --- |
| Original handover | The baseline rejected command 12. The first native build needed a lambda capture. | Reproduced in fly02-red and fly03-native. Rebuilt fly04 and fly06. |
| Neutral, deflection, hold and restore | Neutral matched automatic kinematics and mass. Opposite three-second combined requests at T+20 put the vehicles 250.61 m apart 17 seconds after release. Direct tracked 75°. Restoring mid-turn reproduced the same end state. | Pass, fly06-peer and fly13-core. |
| Manual staging | Released the spent boosters at T+139 and core at +303. Ignited the upper engine at +305. The gate was closed one tick earlier. Mass, engine state, event order and rejected orders checked. | Pass, fly13-core. |
| Miss and retry | Vertical direct flight depleted the upper stage. Branched at T+20, engaged assistance and reached a checked orbit. Native and Wasm position and velocity differences were zero. | Pass, fly12-orbit and fly13-core. |
| Existing launch | Nominal, held and early cutoff agreed through 76, 73 and 42 edge samples and cross-loading respectively. | Pass, fly06-portable. |
| Browser pilot | `node --experimental-strip-types test/fly.mjs` used the title and keys, hold, blur, mode changes, map, release and fresh run. The combined keyboard experiment ended 584.05 m from the untouched path at T+40 on both backends. | Pass, fly09, fly10, fly11, fly15-fly. |
| Compact framing | The initial panel cut off the bottom of the stack and crowded the staging action. The chase camera now fits the projected hull above or beside the control panel. Inspected countdown, steering and separation. | Compared fly10-phones.jpg and fly10-side.jpg with fly11-first.jpg, fly11-side.jpg and fly15-small.jpg. |
| Running clock | `node --experimental-strip-types test/fly-live.mjs` exercised a touch press and release, F5 with pitch held, neutral on restore, standard Gamepad API simulation, disconnect, pause and replay. Analog sample [0.66, −0.38, 0]. | Pass, fly14 and fly15-fly-live. Only the input device was simulated in the browser test. |

The direct controls and orbit checks cover a subset of a complete playthrough. A player-driven transfer, free orbital manoeuvring, finer recovery decisions and independent hardware runs remain open. Keep the [quality matrix](../QUALITY_STANDARDS.md) active.

### Adjacent checks

fly15-title caught dim lights at small scale. fly17 corrected the [wide exposure](../research/earth.md#wide-dawn-view--29-december-2026) and caught a third row near the Earth limb after a save. fly18-title passed all seven opening and resume layouts. fly18-flight completed the original WebGL 2 flight at tick 178142 with 1.00000845 unpowered turns. fly18-fly-live checked that resuming active piloting returns to the chase view. fly20-before-after compared 68 ordinary, held and early-cutoff samples with b6ff7f5. Apart from the added instrument group, state, events, recordings and command logs matched exactly. fly20-keyboard passed keyboard and gamepad unit checks. fly20-bundle passed 45 prepared files. Release performance, graphics tiers on separate hardware and continuous player input over a complete mission still need measurement.

### Capture checks

Checkpoint **feat(capture): take photos and record video while flying**, same machine and headless policies as above. Q13–15, Q21, Q24, Q30 and Q40. Run the following from the crew checkout with fresh ART and after quiet and storage checks. Set BASE to the extracted game for a package run. The game receives real commands. The audio comparison isolates the simulated rocket bus for a well-defined first sound. No external recordings are used.

```sh
cd web
export BASE=http://127.0.0.1:4185
ART=../artifacts/verify/fly35-capture-controls node test/capture-controls.mjs
export ART=../artifacts/verify/fly37
node test/flight-capture.mjs
python3 ../tests/flight_capture.py "$ART"
node test/flight-watch.mjs
```

- fly24-red had no camera. fly25 missed an early Escape. fly26 checked rapid cancellation and normal return. fly27 caught a race between starting the audio context and entering the flight. The test now waits for the visible chase view and active authority.
- fly28 recordings played but reported infinite duration on load in fly29-red. fly30's index fixed seeking. fly31 still gave an FFmpeg warning about unknown cluster lengths. fly36 re-indexed the same fly28 streams with finite clusters. FFprobe hashes, stream numbers, flags and presentation times matched all 364 Low and 356 High packets before and after. No errors in either independent decoder. See fly36-packets and fly36-av.
- fly32 missed F2 on the replay slider. fly34 found the rate control extending 7.25 px past a 320 px viewport. fly35-capture-controls checked F5, the selector, map zoom restore, seeking to tick 1207, the earlier crew view and the exact return to play. The test checked seven header sizes from 320 × 568 through 1280 × 720. Three picture-only downloads tested touch stop and automatic finish on resize. Without MediaRecorder the photo button remained available. See fly34-look.jpg and fly35-header.jpg. The simulated device does not verify physical touch.
- fly37 checked the photo control, grid, zoom, switch to remote, exact vehicle and eye return and a previously paused clock on both renderers and three compact layouts. See fly37-temps.jpg, fly37/*-photo-clean.png and fly37/*-remote.png. The video run started at T−5, yawed during ascent and finished under live control. The separate player loaded finite durations immediately, sought to 6.95, 0.5, 4.8 and 0 seconds and played to the end. Both players reported zero dropped playback frames.

| fly37 result | WebGL 2 Low | WebGPU High |
| --- | --- | --- |
| Picture, VP8 | 1024 × 640, 234 frames | 1280 × 720, 234 frames |
| Opus at 48 kHz | 374,400 stereo sample frames | 374,400 stereo sample frames |
| Duration, last picture timestamp | 7.834 s, 7.774 s | 7.834 s, 7.775 s |
| First pad flash, first audible signal above 0.001 | 5.041 s, 5.3794 s | 5.041 s, 5.3794 s |
| Computed travel time, audio worklet, file | 312 ms, 304 ms, 338 ms | 312 ms, 304 ms, 338 ms |

The 26 ms difference measures the live recording against the game's propagation model. It is not a measurement of a real launch. fly37's maximum interval between recorded frames was 51 ms. An earlier fly28 High take had a 309 ms gap near the beginning. A live clip can miss pictures. Long recording, other browsers, sustained performance, physical devices, system sleep, background limits and MP4 remain open.

fly38-title and fly38-fly rechecked the smallest title and launch controls. fly38-controller passed crew, equipment, transfer and input checks on the compact layout. fly38-fly-live passed through real-time save and review on High. The first silent-recording message obscured the vehicle on compact viewports. Compared fly35-header.jpg with fly39-capture-controls/record-320.png after shortening and moving the message. fly39 passed type, handoff, inputs, kit, camera controls, Low capture and playback checks. The independent decoder measured a 337 ms sound delay on the final Low take.

### Instrument and retry checks

Q06, Q19, Q21, Q24, Q30 and Q40. Checkpoint **feat(flight): show climb, propellant and the orbital target**. Chrome 159 on the development Mac. Use the same server and quiet checks above. From web, use a fresh ART folder for each run with BASE=http://127.0.0.1:4185 and `node --experimental-strip-types test/launch-instruments.mjs`, then `test/pilot-orbit.mjs`. Both drive the real Wasm worker. The harness advances the simulation clock to shorten waits. It injects no positions or engine values.

- pilot01 recorded native samples. pilot02 caught the absent panel. pilot03–05 found, corrected and checked clipping on the fuel and orbit tabs. pilot06 reproduced the unhelpful “upper depleted” message. pilot07 verified the first retry and revealed touch-control collisions. pilot08 measured the overlaps. pilot09 caught 14 px of collision at the staging gate. Final pilot10 checked every sample against the visible action, caption and instrument rectangles, touch target size and centre hit testing.
- In pilot10-launch-instruments all six sizes passed. The test independently subtracts Earth rotation from inertial velocity, projects the horizontal component and measures the values with rounding tolerance. It checks propellant against the part inventory during joint firing at T+110, the spent boosters at +136 and release by key or tap. Map and cabin switches restored the readings.
- In pilot10-pilot-orbit, direct vertical flight exhausted the upper stage at T+955.65. Rewind opened at +20 and a half-second scrub and return restored the same snapshot. Branch 2 resumed the original ascent in chase. Assistance at +20 put the high point at 408.72 km and low point at 177.34 km at +900. The service burn raised perigee. At +9030 the unpowered check was complete with instantaneous high and low points of 408.38 and 390.53 km. The flight log restored the original failed state exactly and the saved flight restored the successful state exactly.
- The two suites used High WebGPU 1440×900 and Low WebGL 2 at 1280×720, 393×852, 320×568, 667×375 and 568×320. See local PNGs, per-layout JSON and logs under artifacts/verify/pilot10-*. Physical phones, other browsers, long runs, performance on weak devices and native UI parity remain open.
- pilot10-capture-controls passed photo, replay, header and unavailable-media checks. pilot11-fly passed on gl, small and side. pilot11-flight passed on gl. pilot11-fly-live passed the real clock and emulated controller on WebGPU. The first pilot11-replay run used the old 9c0182d9 Mac references in main and correctly rejected the model. In the crew checkout use `ONLY=gl UE=../artifacts/ue/offscreen` from web for test/replay.mjs. The 62b83e90 set matched all 16 views in pilot12-replay. pilot12-live passed test/replay-live.mjs. This checks recorded Unreal reference data for automatic flight, without claiming a new desktop pilot run.
