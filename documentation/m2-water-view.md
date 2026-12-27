# M2 · From parachutes to the moving waterline

27 December 2026 · REC.water 1 and REC.floats 1 · Crewed Gaganyaan rehearsal · water pack 3 · development revision `ea3e9da0`.

On Earth press **P**, **6**, **Enter**. Choose **1** for real time. After water contact wait for the three primary bags to rise. Open **N**, choose **Backup floats**, then close the panel to see the second bank. **P**, **3**, **Enter** starts on the third night. Use **5** for an early return from before cover release.

## What governs the view

- [SeaPatch](../simulation/src/waves.cpp) supplies the wave phase, slopes and water motion used for contact and the panel loads. [The display mesh](../simulation/src/ocean.cpp) evaluates that same field on an Earth-fixed patch about the moving centre of mass. Near the vehicle, its height follows the flight solver's sampling altitude. The far part falls away with the spherical planet. Waves are fully resolved inside 78 m, attenuated through 420 m and blended into the planet at altitude. The local pass uses 14,353 vertices on High and 4,705 on Low. A paused camera can move without resampling or resubmitting the grid. Position, patch, gate, depth, time, swell and quality changes invalidate it.
- [Three optical bands](../tools/ripples.cpp) use 462 generated periodic modes in one 512² linear RGB texture, advected at different representative phase velocities. The 48, 11 and 2.3 m repeats add fine slopes only. [Cox and Munk §4.3](https://userpages.umbc.edu/~martins/PHYS650/Cox%20and%20Munk%20Glint%20paper.pdf#page=5) gives the seawater index 1.338. The two shaders use the derived 0.0209 normal reflectance and an approximate grazing-angle curve. [Terra MODIS, 11 April 2017](https://science.nasa.gov/earth/earth-observatory/sunglint-on-the-arabian-sea-90132/) supports the viewing dependence of glint. Neither source gives the local weather in this rehearsal. Colour, short-wave spectrum, shadow, sky, reflected hull and dispersing disturbance are estimates. The ring uses elapsed time and normal impact speed. It has no effect on forces.
- [Surface solver](../simulation/src/hull.cpp) and [rig geometry](../simulation/src/fabric.cpp) share the six centres and instantaneous volume-equivalent radii. Fill, manual activation and stuck valves belong to the simulated gas circuits. The ropes and seams are visual approximations. See [the control and stability model](m2-splash.md). The exterior is modelled for an observer about 5–30 m away. The bright restraint pattern, pole cap and orange fabric come from [the December bench comparison](../research/recovery.md). The inspection silhouettes remain developmental.

## Physical fit

The first overlay exposed an error in the existing water pack. The nominal spheres and sealed shoulder occupied the same space, which also allowed overlapping displacement at high inclinations. [A new regression](../tests/hull_profile.py) measures the minimum distance to each meridian segment and the retained rim, plus all pairwise distances. It failed at −0.3309 m on the primary, −0.1184 m on the secondary. [Pack 3](../missions/gaganyaan/water.json) updates the physical lever arms. The visible bags use the very same centres.

| Bank | Per bag | Radial and axial centre from station 37.954 m | Minimum sealed gap | Span in live vertex data, both tiers |
| --- | --- | --- | --- | --- |
| Primary, three | 720 L estimated | 1.24 m, +1.93 m | 31.1 mm | 1.111 × 1.103 × 1.103 m at index 0 |
| Secondary, three | 400 L reported by G10 | 1.60 m, +1.39 m | 29.1 mm | 0.910 × 0.910 × 0.907 m at index 3 |

These are fixed stations and expanding spheres with a small visual seam inset. The complete sphere bounds all partial fills. No claim of a measured installation clearance. The exterior shape, exact clocking, valve location, feeds, trigger timing and volume of the primary remain uncertain. There is no flexible bladder contact or strap loading model.

The 172° inversion test after 55 s gave 118.65° without inflation, 3.43° with primary only, 3.68° with secondary only and 3.54° with both. The 168° rough-water secondary case reached 6.75° after 45 s. These are measured model outputs under the [test conditions](../simulation/tests/plunge.cpp), not agency test results.

## Matched views

[Export](../web/test/bag-survey.mjs) isolates the actual live WASM vertices at 31 s from the daytime start. [Comparison](../tools/compare_floats.py) transforms them back through the site and body quaternions and imports the GLB crown vertices. Each fit uses one pinhole camera aimed by the three apparent outboard centres and central rim. The independent withheld measurements are the visible tangencies of those three envelopes and the rim. Crops, masks and readings are in the script. The camera-only [survey views](../web/src/survey.ts) render the complete six-bag rehearsal at 90 s. The bench and game configurations deliberately differ. No reference imagery enters the game or repository.

| Fixture, working image | Centre RMS | Withheld edge median / worst, High | Low |
| --- | --- | --- | --- |
| G10, secondary inflation, 574 × 585 | 1.0 px | 6.7 / 11.3 px | 6.6 / 11.3 px |
| G85, pneumatic circuits, 930 × 803 crop | 9.2 px | 9.8 / 25.2 px | 10.6 / 25.3 px |

Physical clearance took priority over reducing a projected error with intersecting volumes. Relative to the first version, High G10 median moved from 2.8 to 6.7 px and G85 from 12.9 to 9.8 px. Before correction the near primary was 112 px right of the apparent G85 centre. The two additional visible centres now differ by (−33, −62) and (−52, −65) px. There is no reliable reading for a sixth bag in that photograph. The reconstructed bags sit too high against these fixtures. The test rig has open structure, braces and a hollow ring. The rehearsal still shows a sealed shoulder with simplified fittings. The white joins, lighting and turn of the straps need further work. A photograph of the inflated assembly on a complete flight-type crown would constrain this comparison. This remains an open model review.

## Verification and recovery

The changed water pack makes recordings created under `900e8c69` incompatible. The loader rejects them. The prior recovered recording returned code 8 on both restore and staged reconstruction in both pilots. The active replacement recording stayed byte-identical (`artifacts/verify/sea-compatibility.log`). Keep the earlier executable and saves separately. The seven phase input programs are unchanged and were retested under the new digest. Both full flights and early exercises reproduced the same commands, stops, events, saves and values on native and WebAssembly. Each pilot independently restored orbit, entry, afloat and recovered. Every phase start also reached the same three seat receipts as the corresponding uninterrupted flight. The full run had 28 commands, 445 observations, 381 events, and all 20 checked critical transitions at 1×. The two `flight.json` files in each pair were byte-identical.

| Comparison | SHA-256 of the paired flight report |
| --- | --- |
| Day three | `4358d61f687b5e2efe21ee436096f38357fec5695eb2ac27ee7f2933bb13696a` |
| Early exercise | `352e9a1f98e9d407174d09076196e5047929c6de19f325f8c6d8a8ae9c0b6d0d` |

Use the [build instructions](../README.md) for the native tools, assets, WASM and browser dependencies. These checks ran on the development Mac, with muted offscreen Unreal and headless Chrome. Prepare the local preview before the browser commands.

```sh
python3 tools/quiet.py
python3 tools/check_kit.py
cmake --build build/native -j 4
cmake --build build/wasm -j 4
ctest --test-dir build/native -j 3 --output-on-failure
ctest --test-dir build/wasm -j 2 --output-on-failure
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/sea-full
python3 tests/mission.py --exercise --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/sea-early
python3 tests/phase_starts.py --pilot build/native/pilot --day artifacts/sea-full --short artifacts/sea-early --output artifacts/sea-starts/native
python3 tests/phase_starts.py --pilot build/wasm/pilot.mjs --day artifacts/sea-full --short artifacts/sea-early --output artifacts/sea-starts/wasm
python3 tools/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --materials
python3 tools/desktop.py --descent-test --offscreen --mute --size 1280x720
python3 tools/desktop.py --descent-test --offscreen --mute --low --size 1024x576
python3 tools/web_data.py
npm --prefix web run build
(cd web && BASE=http://127.0.0.1:4175 node test/descent.mjs)
(cd web && BASE=http://127.0.0.1:4175 node test/water.mjs)
node web/test/bag-survey.mjs
python3 tools/compare_floats.py
```

The incremental run reused the existing generated planet, capsule and pad. It invoked `mist_pack.pack` with `ripples` and `T_Ripples`, copied the map into the browser build data and used `SITARA_RECOVERY_ONLY=1 python3 tools/desktop.py --materials`. The clean asset build remains a release check. Local before/after evidence and logs are ignored.

- `artifacts/verify/` includes the initial missing bag and cache API builds, the flight reports and CTest logs. 69 native and 68 WASM checks passed. The first WebGPU compile rejected a reserved shader name. A separate 0.43 mm mismatch at altitude came from projecting the solver position down to sea level. Using the solver's sampling column restored agreement at the original 0.30 mm tolerance. Direct surface samples are checked again close to contact. The largest measured centre error in the flight was 0.1062 mm. This checks rendering consistency only.
- `artifacts/ue/offscreen/descent*/` holds 23 live poses in each tier, including commanded secondaries at 0.2, 3 and 6.5 s with measured volume fractions 0.00326, 0.5 and 1. Each full state matched the native command sequence. `artifacts/descent/web/` holds 80 descent views, and `artifacts/water/web/` holds 44 water views plus four matched camera renders. Browser cases include night, forced WebGL 2, WebGPU, keyboard and narrow touch. Unreal's 70 title, loading and recording checks also passed on High and Low with the same sizes using `--title-test --offscreen --mute`. The material build and lit renders were visually checked. Repeats with no advancement kept the same ocean generation. The seven browser starts, including cancellation exercises and the previous manual recording intact, passed 13 cases across five layouts using `REF=../artifacts/sea-starts/native` and `test/starts.mjs` from the web folder. The browser build reports a 924 kB shared chunk before compression.
- `artifacts/before-water/`, `artifacts/sea/initial/` and `artifacts/water/original/` preserve the earlier horizon, initial rendering faults and overlapping layout. `artifacts/water/survey/` includes fitted contours, unaltered renders and comparison sheets when local agency photos are present. The independent angular comparison is still incomplete in Unreal. Spray, sea recovery vessels, well-deck geometry, extraction motion, real low-end hardware, Windows and a refreshed standalone build remain open.
