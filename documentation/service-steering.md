# Steer into orbit · 30 December 2026 UTC

M1, M2, M3, M4 and M7 · Q01, Q06, Q15, Q21, Q24, Q26, Q30 and Q32. An optional handling exercise in the fictional Gaganyaan rehearsal.

[Steer into orbit](http://127.0.0.1:4185/flight.html?practice=burn) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=burn&backend=gl&quality=low). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **Enter → R → X**. At zero seconds press **Enter**. Press **8** twice and hold **W** for five seconds. Release to align the nose with the orbit. Press **8** for timing and **3** to speed up. At zero speed error press **Enter** to cut. **F2** frames a still and **F3** records during flight.

## First flight

- In a complete flight, let C32-G separate and look for **Transfer**. To start in space choose **P → 9 → Enter**. The practice start has manual engine timing. The full launch delegates it to guidance.
- **R** and the first cockpit switch cycle Assisted, Direct and automatic pointing. W pitches down. S pitches up. A and D turn the nose left and right. Q and E roll. You can hold the arrows by touch or focus a switch and activate it again to release. A standard controller's flight stick gives proportional pitch and yaw. Assist levels the nose on release. Direct keeps the commanded local angles. Watch the white command and the amber nose separate during a turn.
- **V** or the second cockpit switch assigns engine timing. You can keep pointing while guidance times ignition and cutoff. In Manual, press **Enter** or use the last switch at each zero crossing. The timing aid uses the current transfer orbit and instantaneous transverse speed. Holding a poor thrust direction can still miss the orbit.
- **Forward** is the fraction of the nose along the instantaneous orbital tangent. Negative means thrust opposes forward travel. At 100% the commanded burn acts along the local horizontal, to the precision shown. **8** from the pilot seat cycles the service burn, flight data and guide pages. The guide shows signed pitch and yaw, jets in the latest tick and cumulative attitude propellant. The fuel page outside includes both types of service expenditure.
- For a deliberate miss, take **Direct**, press **V** for automatic timing and hold **W** for six seconds, then release. Leave the command at about −18°. Press **7** outside for the orbit readings. Speed up with **3**. Try **Rewind burn → Branch → Fly from here**. Use Assisted this time and let go. Wait for a complete engine-off lap. The original manual save stays in the parent slot.

## Handling and limits

[Evidence and coordinate conventions](../research/orbit.md#pointing-the-service-module--30-december-2026-utc) · [earlier burn exercise](piloting.md#time-the-service-burn) · [service lighting](../research/service-light.md).

The pilot sends SI_AUTHORITY and SI_STICK to the same crew controls used for ascent. This is separate from SI_INSERTION at the service module. Commands advance on a 20 Hz clock. Initial authority resets at upper cutoff. Steering is available again after release. Taking the stick in fast time requests 1×. While deflected or still settling, the core limits fast time. Explicit acceleration remains available once settled. The regular slowdown around manual engine cues remains in effect. A pause cancels held input. Changing roles delegates both jobs. Bus loss disables the stick and pulse requests. The existing main engine timing model remains separate.

The game reuses the ±6° assisted trim and 3°/s target travel from ascent. Direct commands a local pitch between −90° and 180° and cross-track angle between −85° and 85°. The rigid body moves only through the integrated moment. A discrete controller requests up to 1.5°/s relative to the rotating orbital frame. Free roll has no preferred angle. One opposed nozzle pair can fire per axis and interval. Both attitude and main engines draw from the service tank. On the final tick the main bank has priority, preventing an overdraw. An empty tank, a missed ignition or a failed coast remains a real failure. The game thresholds, controls, nozzle couples, controller deadbands and estimated performance are fictional.

Unmodified automatic and timing-only flights retain the earlier idealized attitude servo. Selecting crew pointing commits this insertion to the reaction jet model, including any subsequent delegation. At cutoff the controller releases the vehicle to coast without jets. Residual angular momentum carries into the qualification lap. The normal orbital Hold, Track, manoeuvre and return controls take over after certification. The earlier model is still a limitation for timing-only flights. A complete transition to jets there would change previously saved demonstrations and requires a separately verified replay revision.

The Orbit page can show the largest substantial off-axis component during a burn. The debrief reports it after a missed insertion. The UI looks for a component over 1 m/s and over 5% of the scalar engine increment. These are coaching thresholds. They cannot affect the engine or the actual 380–420 km orbit check. Angles are relative to the local tangent. An outward or inward value is a velocity contribution accumulated along a moving radius. Multiple causes can contribute to a miss.

## Reproduce the checks

Check quiet hours and forecast both builds first, counting the entire project, engine and movies. Use the configured development checkout with Emscripten active. See [build instructions](../README.md) for a fresh checkout. Use an unused output directory for each browser test.

```sh
cmake -S simulation -B build/native -DCMAKE_BUILD_TYPE=Release
cmake --build build/native --target pilot insertion_jets orbital_duty --parallel 3
emcmake cmake -S simulation -B build/wasm -DCMAKE_BUILD_TYPE=Release
cmake --build build/wasm --target pilot insertion_jets --parallel 3
build/native/insertion_jets
node build/wasm/insertion_jets.js
python3 tests/insertion_stick.py --peer
python3 tests/insertion.py --peer
python3 tools/web_inputs.py
```

Refresh changed web inputs before running the last check. During this incremental build only the two generated pilot files needed an update. From `web`, use `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/NEW node --experimental-strip-types test/insertion-stick.mjs`. Repeat with `insertion-branch.mjs`, `insertion-live.mjs` and `SEGMENT=insertion` for `fly-live.mjs`. The live recording check uses local FFmpeg and ffprobe.

## Observed results

Evidence under the crew checkout's `artifacts/verify`. The default rehearsal uses seed 271226. The Mac has an M4 Max and 36 GiB, macOS 27.3 build 26C62. Browser checks use isolated headless Chrome 159.0.8154.113 with speaker output muted. Camera, keyboard and pointer tests drive ordinary controls.

- Service01 recorded the untouched automatic state and reproduced the interlock rejecting steering at tick 60357. Service02 showed that a turning sibling differed by 2.3 nanometres at 37.15 seconds. The tank had lost 1.191457891 kg. Service03 measured the drag acceleration and mass difference. Added an exact zero-density comparison. Service04 regenerated a Makefile while Make still held its earlier target list. Service05 built with the regenerated rules and passed.
- Burnstick06–08 ran the jet checks, axis recovery, deliberate miss, handover, phase, bus, fuel and cross-load tests. Native and WebAssembly matched to the printed precision including the previous ascent, upper cutoff, service timing and orbit stick exercises. Service05 and Burnstick16 compared every field already present in service01, the event edges and the automatic save.
- Burnstick09 caught the previous browser snapshot with no steering. Burnstick10 exercised WebGL 2 Low at 1280×720 and WebGPU High at 1920×1080. Burnstick11–12 caught the toolbar and caption over the switches on a short landscape screen. The updated camera offset and label positions passed in Burnstick13. Covered 320×568, 393×852, 568×320, 667×375, 768×1024 and 1024×576 in Chrome. The test compared the state with native and checked visible controls, unobstructed switch areas and the real seated readouts. See `burnstick10-four.jpg`, `burnstick11-insertion-stick/short-error.jpg` and `burnstick13-insertion-stick/short-coast.jpg`.
- Burnstick14 passed ten targeted native CTest cases, the seated upper and service burn, map and phase practice tests. Burnstick15 caught the missing integrated impulse. Burnstick16 proved identical vacuum translation for 700 ticks and checked dry coasting, main reserve and partial final pulses. Relative angular momentum drift through the engine-off lap was 1.93 × 10⁻¹⁴. The manually timed flight used 161.523048 kg for main thrust and 1.237971 kg for attitude jets. The repeatable −18° miss integrated −19.8303 m/s radial, +60.8671 m/s transverse, +0.0193 m/s normal. A direct correction on a sibling at tick 62000 completed one lap. Both builds exchanged saves under active steering with a maximum reported position and velocity difference of zero.
- Burnstick17 reproduced the earlier misleading suggestion to burn longer. Burnstick18 showed **19.8 m/s inward** on the same miss. Both renderers preserved the parent save through a rewind and a second flight. The assisted branch stayed between 388.9 and 410.6 km over the lap. The photo pause returned to the same state. See `burnstick18-correction.jpg`.
- Burnstick19 flew from the ordinary player clock on Low. FFmpeg's initial null output rounded some variable frame times onto the same constant frame tick. The original video and audio packet times increased strictly. A full decode preserving millisecond precision completed cleanly. Burnstick20 repeated with that setting and explicit timestamp checks on both backends.
- At 1280×720 on Low and High, the live run used the displayed timer, ignited, held W and D, cut to the seat, released, captured a still, resumed and used the visible speed error to cut. Both reached the end of the qualification lap at tick 176587. The inputs from the two live runs differ by a few ticks. Jet expenditure was 1.0734 and 1.0805 kg. The separate deterministic comparisons use the same input history. Touch, save under input, a neutral reload, virtual gamepad disconnect, pause and review passed in `burnstick20-fly-live`.
- The two F3 WebMs in `burnstick20-insertion-live` ran 10.665 and 10.831 s. The 320 / 325 video packets had maximum intervals of 59 / 56 ms and 177 / 180 audio packets had maximum intervals of 62 / 63 ms. End timestamps were within 42 ms. Checked both PNGs in `burnstick20-guides.jpg` and the exterior to cabin cuts in `burnstick19-insertion-live/film.jpg` and `burnstick20-insertion-live/gpu-film.jpg`. Inspected actual image content. The cockpit display stays in the picture without a game overlay. The vehicle is still dark and small against the limb. Burnstick21 repeated the ten native cases, prepared web data validation, TypeScript and kit checks after adding integrated impulse reporting.

No physical gamepad, real phone, second computer, native UE scene, Windows package or low-end GPU performance was verified here. Soundtrack packet timing and level checks do not validate spatial or perceptual quality.
