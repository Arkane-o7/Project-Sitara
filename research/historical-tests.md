# Two paths to a safe return

[Source register](../RESEARCH.md) · [Original studies and motor design](escape.md) · [First Pad](first-pad.md) · [Test script](../tests/history.py)

These are uncrewed reconstructions for play. The pilot computes the flight. The original tests used onboard sequencing. Player commands, training windows, launch wind and failure limits are game choices. No operational procedure, real crew risk or certification is inferred.

## Evidence used on 30 December

### 2018 Pad Abort Test

- [H03, pp. 81 and 86–87](https://www.currentscience.ac.in/Volumes/120/01/0081.pdf#page=6) gives the overall stack near 14 m, 12.6 t at takeoff with a 4 t demonstration module, and a 5.4 × 3.7 m shroud. Use the Sounding Rocket Complex and 07:00 IST on 5 July. [X27, SHAR RH](https://planet4589.org/space/gcat/data/tables/lp.html) places the complex at 13.6977° N, 80.2327° E. The position within it and the height of the stand are estimates. The installation is separate from both orbital launch pads.
- [H04, pp. 92–95](https://www.currentscience.ac.in/Volumes/120/01/0089.pdf#page=6) distinguishes predicted and measured motion. The measured peak near 3 km exceeds the earlier prediction and [H01](https://www.isro.gov.in/2018press7.html) summary near 2.7 km. H04 reports lower effective axial coefficients than expected and a stronger pitch manoeuvre. Compare the flight data with the simulation. Keep the wind independent. No-wind range in their separate preflight calculation is 445 m. The actual wind profile is unavailable here.
- H03 Fig. 11 gives 1,870 m at the 52 s command, distinct from the forecast. Its last two labels read 259 s at 130.7 m and impact at 263.68 s. An instantaneous unpacking or cutting away of all fabric at that height would be a very different impact. [H08, pp. 123–124 and 128](https://www.currentscience.ac.in/Volumes/120/01/0122.pdf#page=7) describes release at water contact, two 31 m nominal mains, two 6.3 m drogues, a reefed stage and a PAT terminal rate near 7.2 m/s. The game retains the mains through first contact. The camera, activation delay and vertical datum of each reported value remain uncertain.
- H11, H12 and the H03 cutaway show the reverse exhaust, folded panels and one white and one orange-banded main. Examine the edited film for shape and motion. Frame time in that edit is unsuitable for timing commands.

### 2023 TV-D1

- [X25, Department of Space report, PDF p. 76](https://www.isro.gov.in/media_isro/pdf/AnnualReport/Annual_Report_2023_24_English.pdf#page=76) confirms the First Launch Pad on 21 October, about 12 km, 360 m/s and Mach 1.2, with recovery in the Bay of Bengal. Use G19 for the pad centre, cross-checked against X27. Use an approximate morning exposure at 10:00 IST. Do not imply measured cloud, wind or visibility.
- [H02](https://www.isro.gov.in/Gaganyaan_TV-D1_Mission.html), [X28](https://www.vssc.gov.in/VSSC/gaganyaannew.html) and [H13, pp. 3, 5, 7 and 9–10](https://www.isro.gov.in/media_isro/pdf/TVD1/TVD1_Brochure_new.pdf#page=10) supply the design. The timing chart and event table differ even in this document. Use table times to exercise the model and the annual report to check ascent. G31's early description of separation around 17 km does not identify the two events as clearly. The abort starts on the liquid stage, before the capsule leaves the escape system.
- The published article has a 2.1 m single liquid stage and 4.05 m escape shroud within 34.954 m. The 3.1 × 2.97 m unpressurised capsule weighs 4,520 kg on p. 5. Adding 7,000 kg inert stage, 19,000 kg liquids, 12,500 kg inert escape assembly, the capsule, 4 × 271 kg high motors and the retained 753 kg jettison motor gives 44,857 kg. This explicit high estimate exceeds the rounded 44 t. The possible overlap in mass definitions remains unresolved.
- [X26 gallery](https://www.isro.gov.in/ISRO_EN/tvd1_gallery.html) includes two views of liftoff, the mobile enclosure behind the stand, a top view of the crown, engine installation, mesh-grid detail and recovery. In G104 the onboard camera looks down at departure and later up at the cover, paired drogues and three radially striped mains. G79 supports the 5.8 m conical ribbon drogues. The three 25 m nominal main diameters use G78 by analogy. Searches for free variant-matched CAD and STL files, including museum and Commons results, did not establish a suitable engineering model and reuse licence. No agency imagery, symbols, meshes or audio enter the game.

## Model and decisions

Both scenarios use the workshop's `airStep`, 20 Hz RK4, rotating Earth, J2, scenario gravity, atmospheric and deterministic wind functions, and the pilot's dated solar calculation. Each starts in axes aligned with Greenwich at its own epoch. Rotate the shared solar vector into these axes. Wind is a signed eastward setting with altitude decay, small crosswind and gusts. It is unrelated to a weather report. Impact is resolved inside the last tick against the existing terrain and shoreline query. The coastal chart can misclassify a point close to shore.

The 2018 motor uses a normalized integral over 7.13 s with 1,750 kg and 3,319 kN s per H07. The auxiliary group uses an estimated 465 kg and 1,940 m/s effective exhaust before projection. The four-high group on TV-D1 uses the rehearsal's H13-informed thrust function with altitude loss. Neither vehicle uses the other's motor inventory. Both separations conserve mass, position moment and momentum. The residual stage and cover fall under gravity and drag. Jettison is represented by an estimated opening speed. The discarded tower does not independently burn its reserve in this version.

The 2018 effective pitch demand rises after 0.9 s. The First Pad flight uses a liquid engine with estimated flow 278 kg/s and pressure-dependent 2,620–2,775 m/s exhaust. A player can change the 27° turn by up to 16° either way. Both use a damped, rate-limited pitch response. These are effective planar attitudes with three-dimensional translation. No slosh, actuator limits beyond pitch rate, measured angular histories or detailed wake loads are implied. Timings, altitude and velocity are never used to interpolate positions. The `watch` command stops on a measured opportunity. The `step` command never waits for one.

A capsule releases the cover and deploys drogues after the chosen separation time. Physical line groups are combined into effective drag areas. The first reef uses 11% and 5.5% of final area in the respective scenarios. Below 3.8 equivalent g of initial reef drag and 8 g of sustained deployment load, fabric is allowed to open. Above either game threshold the array departs. Extraction pilots are grouped into the delay. Individual canopy collisions, wave contact, sinking and pickup are outside the historical solver. Recovery needs a vertical rate at or below 11 m/s at sea, over 400 m east of launch, after the required timing decisions. These are scoring rules only.

## Reproduce and compare

With the local build trees configured in the crew checkout, run

```sh
cmake --build build/native --target pilot -j 2
cmake --build build/wasm --target pilot -j 2
python3 tests/history.py --wasm build/wasm/pilot.mjs
```

The timed comparisons use a generic 8 m/s eastward setting on PAT and still air on TV-D1. An additional guided pair uses 8 m/s for both. None of those winds are asserted to match launch day. Angles, thrust levels, projected areas, pitching and deployment rates were calibrated in part against these references. This is a fit check, with the independent flight summary, timing and descent data retained for comparison.

| Condition | Reference | Pilot at specified command times |
| --- | ---: | ---: |
| PAT speed at 0.90 s | 70.2 m/s | 71.43 m/s |
| PAT height, speed, pressure at 20 s | 2,907 m, 47.46 m/s, 993 Pa | 2,907.72 m, 51.38 m/s, 1,084 Pa |
| PAT peak | about 3 km | 2,988 m |
| PAT height at 52 s | 1,870 m | 1,795 m |
| PAT descent, contact, range | 7.2 m/s, 263.68 s, about 2.9 km | 7.12 m/s, 267.84 s, 2.48 km |
| TV-D1 abort at planned 60.6 s | 11.7 km, 363 m/s planned | 11.71 km, 363.69 m/s |
| Capsule separation at 90.6 s | 16.7 km, 147 m/s planned | 16.94 km, 147.29 m/s |
| Mains at 296.5 s | 2.37 km, 64.1 m/s planned | 2.43 km, 49.45 m/s |
| TV-D1 arrival | 8.5 m/s, 531.8 s and about 10 km planned | 8.37 m/s, 535.89 s and 10.77 km |

The largest TV-D1 speed discrepancy in this comparison is under drogues. Separation pressure is also low at about 1.56 kPa compared with 2–3 kPa planned. Opening at the earliest guided opportunity changes descent time. A westward wind can produce a soft landfall in the PAT exercise. A late or missed action can change both the range and the contact speed.

In the crew checkout `artifacts/reference/abort` holds earlier H-series research. `artifacts/verify/hist03-refs` contains the report, local photos and silent four-second film samples. hist05-TV and hist05-films provide comparison sheets. The first native run hist06 peaked at 2,676 m on the guided pad test. Its TV-D1 abort was at 382.6 m/s. The local hist07 sensitivity study varied the pitch, effective motor parameters and drag, keeping measured weather unknown. hist08–11 added ground level, opening loads and fractional contact. hist12 records the cross-client comparison. All raw material and run outputs remain outside Git.

## Browser comparisons · 30 December

Use `BASE=http://127.0.0.1:4185 node --experimental-strip-types test/trial-fit.mjs` from web against Vite. The test instantiates the actual model at both levels, drives the hinges from the pilot and measures vertices and extraction rays. It renders orthographic views of both stacks and the exposed capsules. Its scale is constant within each pair. The capsule close-ups are enlarged. Compare the team’s local hist25-trial-fit and hist27-trial-fit outputs against H03 Fig. 1, H05 Fig. 22, X26, G104 and [X29](../RESEARCH.md). The latter is an independent photograph of a postflight exhibit. It informs the 2018 rivet rows and brown finish, with uncertainty about the condition at launch.

| Test | Reference or reconstruction | Low | High |
| --- | ---: | ---: | ---: |
| PAT axial length | about 14 m | 14.000 m | 14.000 m |
| PAT shroud near base | 3.70 m | 3.700 m | 3.701 m |
| TV-D1 axial length | 34.954 m | 34.955 m | 34.955 m |
| Liquid stage body | 2.10 m | 2.100 m | 2.100 m |
| TV-D1 shroud near base | 4.05 m | 4.050 m | 4.051 m |
| TV module heat shield and covered height | 3.10 × 2.97 m | 3.100 × 2.970 m | 3.100 × 2.970 m |
| 2018 module heat shield and covered height | estimated 2.92 × 2.74 m | 2.920 × 2.740 m | 2.920 × 2.740 m |

Reported precision describes mesh registration only. The shroud sample excludes fins and external fittings. A port, seam or tip can add a millimetre. The original orthographic comparison crowded the front and side views. hist25 spaced them apart. H03 showed broader low grids, a pale join and dark barrel. X26 showed a black top, shoulder strips, equipment at the crown, a dark slot in the TV fairing and radial stage supports. The revised model changes those details. X26 and G104 support the count of four high motors. The explicit 31° angle comes from H03 for PAT and is an analogy on TV-D1. Compare the distinct launch and cover states to the X26 photos and the two edited films sampled in hist05-films. No photo, footage, text logo or agency artwork was applied to the models.

Each shroud initially obstructed all 160 rays across its lower bore. Solid trim discs caused this. Hollow bands brought the result to 4 of 160 for PAT and zero for TV-D1 in hist26. Moving the four partly buried motor exits outwards with the same axis angle gave zero on both in hist27. The sampled heights of the open lattices fall to about 0.204 m, from about 1.60 and 1.87 m stowed. This checks axial clearance and joint motion. It cannot prove aerodynamic separation, arbitrary swept volume, bolt locations or fit inside a real vehicle.

The first scene comparison (hist22) showed one PAT canopy nearly hiding the other and an onboard camera looking away from the stage. hist23 corrects the shared direction vector and follow bearing. Compare the lower engine view with G104. The mobile service building and shared ground model approximate the First Pad in X26. The stand, local vegetation and enclosure position lack a dated close survey. PAT has stand geometry and the shared landscape with incomplete buildings and vegetation at the Sounding Rocket Complex. Wind, haze, ocean phase and lighting are reconstructed. The sound uses the existing propagation solver and synthetic engine response with the simulated thrust history. No calibrated sound level is claimed.
