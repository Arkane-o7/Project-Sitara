# M2 · An illuminated escape

**27 December 2026 · branch feature/pad-abort · development clients**

Start `python3 tools/desktop.py` or the browser flight. From Earth press **P → 8 → Enter → N → Enter → Enter → N**. Inspect the plume groups as the grids open, the coast at T+12 seconds, the departing tower at T+20 seconds and the shield turn around T+25 seconds. M toggles sound and F7 selects the mix. Use the flight log to review, seek and branch. The standalone package still predates this exercise.

## What drives the scene

- [H05, H07, H11, H12 and H13](../research/escape.md) informed the cant, spread, thrust scales and wake. Motors carry 13 distinct moving outlets. At T+0.55 there are eight burning jets, at +1.05 nine including the pitch jet, at +4.15 four, at +12 none. +20.45 shows four again on the separate shroud. No lower-stage launch spray or booster light is triggered. Nominal jettison also uses the CJM outlets.
- The [acoustic source](../research/acoustics.md) and simulation trail share the same clock. Keep the first moving sample of both pulses and actual body axes with wind at emission. Advection reconstructs a bounded, deterministic wake on seek and handles both the primary and free body. The UI uses the same physics and 20 Hz solver as before. Active motors, gas directions and wind come from the simulation and the registered assembly. Jet shape, cross-sectional density loss and four pooled point lights remain estimates.
- [A35–36 and the viewing model](../research/earth.md) document the twilight exposure. The direct solar light is off at both ignition and jettison. Diffuse light follows solar azimuth and altitude. No extra shadow map. The same reference exposure function is compiled for both clients.
- The native and WebAssembly library, audio processor, client bindings and web assets must be rebuilt together. The new presentation arrays are incompatible with an old effects or audio module. The flight checksum stays 3688a2e4. Saved commands reconstruct the extra history.

## Image review

Inspect `artifacts/ue/offscreen/escape/escape-{08..17}.png` and `escape-low-1024x576`. Match `artifacts/escape/web/{gpu,gl,touch,small}-{open,pitch,climb,coast,clear,shroud,turn}.png`. Compare the local H11 contact sheet and H12 photo under `artifacts/reference/abort`. Their reported flight, exposure, sky and viewpoint are different. No accurate timecode for the cut between exterior cameras. Aperture, radiance and particle sizes cannot be recovered from the available material.

| Display sample | First Mac High / Low | First WebGPU / GL | Revised Mac High / Low | Revised WebGPU / GL |
| --- | --- | --- | --- | --- |
| White surface median at +12 s, display luma on 0–255 | 22.4 / 22.4 | 67.9 / 67.9 | 103.3 / 103.3 | 77.0 / 77.4 |
| Longest gap below the vehicle at +4.15 s, percent of frame height | 1.2 / 8.8 | 0.8 / 10.8 | 0.8 / 1.0 | 0.0 / 1.6 |
| Shield turn, local 92nd minus 8th percentile luma | — | — | 57.1 / 58.7 | 63.7 / 64.8 |

First pass evidence is under `artifacts/pass/first-plume`. The intermediate lighting pass overexposed the white body to 179.8 and the near-stationary plume obscured the capsule. Shield contrast fell to 5.1 on Mac High and 5.9 on WebGPU. See `artifacts/pass/first-light`. Normalizing sky overlap and reducing column density with the projected area of each spreading lobe corrected both failures. Locked test crops and original thresholds in [escape_light.py](../tests/escape_light.py). These are display checks, independent of physical irradiance. Full camera-direction and time-of-day coverage is still open.

## Reproduce

Check quiet hours and storage first. In this checkout use the activated Emscripten environment and the prepared asset packs. Build both CMake trees, refresh the desktop data with `python3 tools/desktop_data.py`, run `python3 tests/desktop_data.py` and use the [usual web data steps](../README.md). Run the following from the repository root. Keep the archive fixed between the Unreal build and verification.

```sh
python3 tools/check_kit.py
ctest --test-dir build/native --output-on-failure --parallel 3
ctest --test-dir build/wasm --output-on-failure --parallel 3
python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/es-lit
python3 tools/desktop.py --build
python3 tools/desktop.py --offscreen --mute --escape-test
python3 tools/desktop.py --offscreen --mute --escape-test --low --size 1024x576
python3 tools/desktop.py --offscreen --mute --sound
python3 tools/desktop.py --offscreen --mute --launch
python3 tools/desktop.py --offscreen --mute --launch --low
python3 tools/desktop.py --offscreen --mute --track
python3 tools/desktop.py --offscreen --mute --replay-test
python3 tools/desktop.py --offscreen --mute --replay-test --low --size 1366x768
npm --prefix web run build
```

With this branch's web preview on port 4175, run in `web`.

```sh
export BASE=http://127.0.0.1:4175
node test/escape-field.mjs
REF=../artifacts/es-lit/native/flight.json node test/escape.mjs
ART=../artifacts/es-mix node --experimental-strip-types test/hearing.mjs
node test/sound.mjs
UE=../artifacts/ue/offscreen node test/plume.mjs
node test/track.mjs
UE=../artifacts/ue/offscreen node test/replay.mjs
cd ..
python3 tests/escape_light.py
```

## Measured results and failures corrected

- Core suite 75/75 native and 74/74 WASM. Byte-identical full abort results. 21 commands, 119 ordered events, all 16 critical transitions at 1×. Mac High 1280×720 and Low 1024×576 matched all 35 live snapshots, all events and the full transfer. Four Chrome layouts passed. No GPU support claim follows from these profiles.
- All 845 ticks from ignition to T+42.2 s on both tiers checked authoritative body axes and mass flow against the separate socket calculation. HEM, LEM, CJM and pitch active for 58, 224, 60 and 23 samples respectively. Peak 663 High and 344 Low of 1,280 quads. M4 Max, one WASM run, geometry only, p95 0.075 and 0.036 ms. These exclude the solver, memory upload, lighting and rasterization. Recheck on physical minimum hardware.
- The original audio model used a nozzle 34 m above deck throughout. The CJM pulse then disappeared. After correction the model resolves an initial 24.609 ms tower path. The first nonzero sample in the isolated 20 Hz render arrives at +50 ms. At the remote microphone the first engine samples appear at +5.4 s. The tower hears the jettison pulse at about +28 s. The first full-mix RMS test could not distinguish it from wind and the continuing vent. Retained both full mixes, then separately measured engine-only RMS 0.01838 at ignition, 0.000096 during 14–18 s, below 0.000001 during 19–26 s, 0.000805 at 28–30 s. Local `artifacts/es-mix/escape{,-range}.wav`. The ordinary Mac audio callback at 48 kHz gave 5.189750 s versus expected 5.189745 s. Three browser worklet tests agreed within one sample.
- The stale 65,638 service cutoff expectation disagreed with both uninterrupted mission outputs and the actual desktop replay. All give 65,793. The high-arc branch reaches 427,089.660532 m with a negative perigee. The report now checks height and both apsides. All replay paths passed on Mac High and Low and Chrome GPU, GL and touch. Normal launch channels matched both UE profiles for all 20 camera frames. All 31 moving camera states passed in UE and each of three browser layouts.
- Earlier replay and audio checks rejected obsolete archives after a concurrent library build and regeneration of the data header. Kept the fingerprint guard. Rebuilt and repeated using a fixed archive. Added offscreen support for launch, flight cameras and the muted audio callback. Local proofs under `artifacts/verify/es-{n-all,w-all,budget,meter-check,hearing,ue-sound-again,launch-web,ue-track,web-replay,lit-parity,optimize-ui,final-high,final-low}.log` plus `web-{sound,track}.log`.
- Unverified here are external speaker response, absolute noise levels, photos from precisely matching viewpoints, direct sun and night coverage of every camera, a Windows build, minimum hardware and a new packaged release. The inland escape outcome still needs driver-level client checks.
