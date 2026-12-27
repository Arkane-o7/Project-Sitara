# M2 · Ten canopies in flight

27 December 2026 · Model `d6eceacb620a859ae4f86117561f16ec5816113f888a249ef529b6b5ecf8340c`. The development branch now carries the [atmospheric exercise](m2-atmosphere.md) to the last metre of descent. No water contact or playable client claim here. [Reference decisions](../research/return.md) and [scenario fields](../missions/gaganyaan/parachutes.json) include sources, units, limits and estimates.

## In flight

- At the normal 7 km trigger, the automatic sequence checks for bus power, descending velocity, Mach below 0.75 and dynamic pressure under 13 kPa. The latter two limits are assumed. The two cover parachutes take tension, then the cover departs with its own impulse and both attachments. The drogue pair waits for separation and spatial clearance. Each one grows to an initial reefed area, then opens fully. Active capsule pointing and consumption of control propellant stop when the cover sequence starts.
- Near 2.5 km the drogues detach. Three pilots are ejected. As each opens, it extracts a separate main bag and transfers its line from the capsule to that bag. The pilot disconnects at main line extension. One cutter per main allows a change from 5.5% to full effective area. A scenario with one missing main can continue. Fewer than two produce a shortfall event and the simulation still follows the physical descent. All diameters come from [G78](https://www.isro.gov.in/ISRO_EN/Integrated_Air_Drop_Test_for_Gaganyaan_Missions.html). Deployment heights and timings are provisional.
- Instructor action 32 on the capsule can arm one fault from certified orbit, after deboost cutoff or during approach or entry. Values 1–7 select a mask of jammed bags. A failed pack stays with the capsule. Value 8 inhibits automatic start. Values −1 to −3 delay the corresponding cutter by six seconds. No random fault is introduced. Pilot action 33 requests the independent cover release with value 1 or pilot sequence with value 2, within the marked windows. The rehearsal assumes an independent backup circuit. The commands currently use the pilot interface only.
- Example commands after `tests/return_profile.py`'s launch sequence are `advance 226756 0`, `cmd 226756 7 5 1 32 8`, `advance 226950 0`, `cmd 226950 8 1 1 33 1`, `advance 227800 0`, `cmd 227800 9 1 1 33 2`, `advance 228400 0`. The direct command test reached three inflated mains and both backup events. No crew panel or animations tested yet.

## Mechanics

The [pack ledger](../simulation/src/rig.cpp) treats the cover and each bag as a separate axial point within the initial capsule. Releasing each removes its first and second mass moments. It inherits tangential velocity at its stowed position. Small axial mortar impulses impart an equal recoil. Each main leaves without an extra kick. An intact 5000 kg test assembly leaves 4702 kg on the capsule and 298 kg in the eleven moving bodies. In a flight subtract consumed control gas as well. The snapshot's top-level mass is that of the primary rigid body. Each `rig.canopies` member with a non-null firing time and the independent cover count separately. A linked canopy's parent is its zero-based node index, 10 for the cover, −1 for the capsule or −2 for no link. Detached canopies continue to experience drag and gravity. Free bodies that reach the reference sphere currently come to rest there.

[Motion](../simulation/src/suspension.cpp) uses a common midpoint across the capsule and moving points. Each riser is a tension-only spring with a damping term. Its force acts at the actual offset of the attachment and torques the capsule. The 27° reference on [G29, pages 40–41](https://www.isro.gov.in/media_isro/pdf/Tenders/2023/PublicTenderHSFC_PT_22_202324.pdf#page=40) sets a bridle direction relative to the shell. Attitude evolves under torque. Drag is local to each body, with atmosphere, rotating Earth, wind and changing speed. An illustrative side force accounts for cluster spread. The coefficient is an effective cluster value per nominal circular area. The model omits detailed fabric motion, air entrainment, interacting wakes, line tangles, nonlinear stretch and structural failure limits. It cannot predict a certified opening load.

## Observed checks

The early exercise reached 7 km at world tick 226757 over land. Both cover risers extended at 226762, drogues fired at 226775 and reached full area at 226877. The independent pilots began at 228122. Two mains began extraction at 228135 and the third at 228136. After the last cutter, two reached full area at 228418 and the remaining main at 228419. At tick 232723 the simulated centre was 0.82 m above the reference sphere, descending at 8.5617 m/s with a 26.85° hang. Total time from first deployment was 298.30 s. The nominal peak tension summed over lines connected to the capsule was 156.9 kN. This location near 18.175° N, 16.987° E is unsuitable for a recovery. The test uses a spherical reference plane. Contact with a finite hull and terrain or waves will precede this last sample.

- [Ledger test](../simulation/tests/rig.cpp) checked all eleven releases, duplicates, slack lines, the initial reefed stage and expanding to full area. Tests failed before implementation. The [first end-to-end test](../simulation/tests/canopies.cpp) revealed a missed tension impulse. The first sample seeing the cover pulled taut arrived 1.05 s after firing. A specific 0.35 s gate failed. Latching the substep force moved the event to 0.25 s. The base interval is 5 ms, refined to 1.25 ms at line extension and for the next 0.25 s. Compared with halved intervals, differences in arrival time, position and peak load were 0 s, 0.003 m and 0.0008 g. The original gates are 1 s, 10 m Earth-fixed and 0.25 g.
- [Static comparison](../simulation/tests/hang.cpp) advanced a freely rotating body under inflated canopies for 40 s. At nominal 5000 kg the three-main case reached 8.763 m/s at 246 m and 26.947°. Two gave 10.674 m/s at 168 m and 28.023°. Suspended 4800 and 5700 kg dummy cases gave 8.589 and 9.346 m/s with three or 10.462 and 11.382 m/s with two. Results were within 0.007 m/s of the vertical force balance at the local density. G78 reported about 8 m/s at touchdown with different test conditions. These mass variations check sensitivity and do not replicate the helicopter releases.

| [Perturbation](../simulation/tests/drop_cases.cpp) | Vertical rate near 10 m | Seconds from tick 226756 | Peak g | Eastward displacement |
| --- | ---: | ---: | ---: | ---: |
| All three | 8.565 m/s | 297.30 | 3.724 | −687 m |
| Third main stuck | 10.472 m/s | 252.10 | 3.258 | −579 m |
| Two stuck | 14.731 m/s | 195.15 | 2.878 | −417 m |
| Third opens late | 8.565 m/s | 295.30 | 3.724 | −689 m |
| Manual start near 5.5 km | 8.565 m/s | 284.75 | 3.724 | −644 m |
| Calm | 8.565 m/s | 297.30 | 3.723 | +44 m |
| Surface wind setting 9 m/s | 8.566 m/s | 297.35 | 3.726 | −2149 m |

The initial approach speed sensitivity test expected the total acceleration peak to change with deployment speed. This failed. At 131.94 and 170.46 m/s the largest acceleration occurred much later as the mains came taut with similar speeds. The revised check requires both convergence of the overall peak within 0.1 g and a change above 10% in individual drogue peak force. That rose from 50.7 to 59.2 kN.

The [pilot recording checks](../tests/parachutes.py) verified mass, force, attachment positions, extraction times, alternate opening, invalid commands and rate guards. The clock dropped to 1× during important transitions and before 90 m. Replay and restores reproduced the normal and impaired runs. Compared at the same tick, a stuck pack shifted height by 227.49 m and a delayed cutter by 18.32 m. Rewinding before injection preserved an intact branch.

## Checks to reproduce

Quiet hours limit these to small individual single-worker checks on the local harness described in [the entry report](m2-atmosphere.md). Actual executables were `.local/splitRig`, `.local/hang`, `.local/canopies`, `.local/dropCases`, `.local/entryWithRig` and `.local/command_check`. The normal build equivalents follow. Rerun them under CTest and compare the native and WebAssembly pilots with `--wasm build/wasm/pilot.mjs`. Keep exact phase, ownership, carrier, failure and replay comparisons.

```sh
python3 tools/quiet.py
python3 tests/scenario.py
python3 tools/check_kit.py
build/native/rig
build/native/hang
build/native/canopies
build/native/drop_cases air
build/native/drop_cases fault
build/native/descent
build/native/descent variants
python3 tests/parachutes.py --native build/native/pilot --case normal --restore
python3 tests/parachutes.py --native build/native/pilot --case guards
python3 tests/parachutes.py --native build/native/pilot --case backup
python3 tests/parachutes.py --native build/native/pilot --case warp
python3 tests/parachutes.py --native build/native/pilot --case jam --restore
python3 tests/parachutes.py --native build/native/pilot --case late --restore
```

Remaining work includes finite hull contact, actual coasts and water, release of the mains, flotation, drift and recovery. Inspect visuals at each attachment change. See [open REC evidence](../research/return.md) for the two inaccessible images. Full builds, live presentation, performance and the three-day mission remain unverified at this checkpoint.
