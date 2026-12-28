# M2 · Transferring the load to the pad

28 December 2026 · feature/pad-readiness · ground 3 · model 62b83e90 · [evidence and inference](../research/pad.md#moving-pedestal-and-transfer-gear--28-december-2026) · [prior rail study](m2-bay.md)

The uncrewed rehearsal starts with one booster in the second hall. The same flight can now lower the assembled vehicle onto anchors, release all four hydraulic units and back the empty transporter 105 m before connection, loading and boarding. In the command pilot use `cmd 0 1 1 3 49 0` to begin. The [order sequence](../tests/yard.py) has 17 authorizations. The three segments end after 5, 12 and 17. The ordinary pad start still has a seated pedestal and no transporter. Both players have the revised seated site. Driving this earlier part from the two player interfaces is still pending.

## Reproduce

Check quiet hours and forecast space before running. Use the [local build](../README.md) on the development checkout with the same native and Emscripten environments as [the original study](m2-yard.md).

```sh
python3 tools/quiet.py
python3 tests/scenario.py
cmake --build build/native
cmake --build build/wasm
ctest --test-dir build/native --output-on-failure
ctest --test-dir build/wasm --output-on-failure
python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/cleared/continuous --full
python3 tools/assets.py
python3 tools/terrain.py build/web-data
python3 tools/stands.py --compare
python3 tests/carrier_fit.py
python3 tests/rail_contact.py build/native/rail_route
python3 tests/track_bed.py
python3 tools/bay_survey.py build/assets artifacts/readiness/mobile-c
python3 tools/carrier_survey.py build/assets artifacts/readiness/mobile-c
for tier in high -low
do
  blender --background --factory-startup --threads 4 --python-exit-code 1 --python blender/bay_study.py -- build/assets artifacts/readiness/mobile-c artifacts/readiness/mobile-c --carrier "$tier"
done
```

The two survey scripts need NumPy and SciPy. The optional P10 composite flag `--overlay` also requires the G34 photo and both local renders. The new composite path awaits a run. The numeric reprojection and separate render comparisons were run. The photo and local evidence stay out of Git.

## Results

- **Geometry.** The old feet reached in to 6.365 m and the deflector moved with the deck. A first revision still obstructed the return at 4.8981 m. The latest mesh keeps fixed legs outside 8.25 m and the empty frame within 7.75 m. Both exports have four truck pivots, four hydraulic heads, 16 axles, 32 wheels and four matching anchor faces at each end. Compared G34 P10 against mobile-a and mobile-c in artifacts/readiness. The nine side marks improved from 4.48 / 9.61% to 0.77 / 1.59% median / peak of visible width. R01 and R12 registration for VAB now gives 0.35 / 1.32% and 0.84 / 1.53%. SVAB is still outside tolerance at 2.69 / 4.95% and 2.88 / 5.02%.
- **Contact.** Across 128,608 probes per profile the rail contact residual stays within 0.236 mm. The earlier Low terrain gap of 329 mm led to denser rows through the southern stop. Across 27,272 line samples per tier the final gap is 149.6–168.7 mm in High and 156–177.2 mm in Low. Clipping the rendered relief triangles to the 127.358 m² liner footprint leaves the highest point at −20.962 and −18.202 m relative to the deck. The bottom of the liner is −13.89 m. Both stand packs and both terrain files matched byte for byte between builds. The pad exports contain 264,314 and 141,460 triangles.
- **Movement.** The clear approach test covers fixed foundations along the last tangent, anchor seating and a conservative under-deck volume. Both walking tests cleared 15 corridors and the lift. The isolated brace check reached 4,801 samples per profile. Check the moving upper assembly, stair, service fittings, guide flanges and rendered wheels separately before sign-off.
- **Simulation.** After the earlier missing retreat and wrong height failures, 79 native and 78 Wasm tests passed. Native and Wasm agreed through 441 events to recovery. Manual and delegated steps each took 31,012.10 s. With holds, 31,312.35 s elapsed and 142,022.36 kg entered supply, 22.36 kg vented, 142,000 kg remained. Flight reached readiness at tick 626247, orbit at 802842 and recovery at 5781828. Braking, withdrawal, venting and ready saves each resumed to the same orbit. Seek and live return passed. A follow-up native check verified signed wheel travel on the straight before and after braking to 1e−10 rad. Reprojection changes local pivots by a few floating-point units, measured within 1e−12 m.
- **Starts.** Repeated the nominal, early and abort programs using artifacts/cleared/{full,early,escape}. Recovery ticks 5146158, 283650 and 93714. All eight starts matched. Model guards reject earlier 3846, 98cd, ca8b and 3688 recordings. Keep original pilots in artifacts/pass.
- **Clients.** Rebuilt the Mac development module, web distribution and both sets of data. Ran muted offscreen route and launch on both Mac tiers, High probe and both survey sizes before the last distant row adjustment. The Low survey reader had a fixed image size. Rechecking the stored 1024 × 576 frames at native pixel centres passed the original thresholds. Both web graphics paths matched the 20 launch frames, with the correct channel counts. Browser lab, survey, starts, escape and walk checks passed including touch walking. A fresh Mac survey after the terrain pack update was stopped for quiet hours. Repeat both surveys and probes. The final Low probe is outstanding. No new standalone build, listening test, low-end device or Windows measurement.

Evidence is local in artifacts/verify. See legs-red, mobile-fit, deck7-clearance-red, withdraw-red, height-red, p10-{a,c,fit}, return-roll, deck7-{native,wasm}-all, cleared-yard, cleared-start-{native,wasm}, clr-{bay,padsurvey,path-pre}, rail-brace, final-{contacts,launchfit}, site7-{verify,rail}, clr-{route,launch,probe,survey}, survey-remap and cleared-{lab,survey,walk,plume,escape,starts}. Compare carrier-change.jpg, civil-fit.jpg, civil-ue.jpg and civil-web.jpg there. Raw local views are under artifacts/readiness, artifacts/ue/offscreen and artifacts/cleared.

## Moving the exported parts · 28 December

The new [pad transforms](../simulation/src/yard_scene.hpp) apply to authored points before the site installation. Each snapshot contains absolute transforms for the gate groups, deck, lead supports, frame, rams, trucks and axles. Attached vehicle meshes follow the flight body. A suspended component follows the hook at its current height. Other pending components have no inertial state. The incoming second booster carries 203,240 kg of solid propellant on top of 26,360 kg of dry hardware. The earlier snapshot showed only dry mass while the hook was carrying 229,600 kg. The incoming inventory is now reported separately and joins the primary mass only when seated. Service arms stay with the tower. The scene drops the moving pad data at distances beyond 40 km.

### Numerical checks

These changes began during a local quiet period. Small single-worker checks linked the edited translation units to the existing native archive on the same build. No game, browser, Blender, audio playback, recording or GPU verification took place for this section. For a standard rebuild use the commands above, including both fresh asset tiers, then run the following.

```sh
python3 tests/yard_scene.py build/native/pilot --assets build/assets --output artifacts/verify/yard-scene.json
python3 tests/yard_scene.py build/wasm/pilot.mjs --assets build/assets --output artifacts/verify/yard-wasm.json
cmp artifacts/verify/yard-scene.json artifacts/verify/yard-wasm.json
node --experimental-strip-types web/test/ground-motion.mjs artifacts/verify/yard-scene.json build/assets
python3 tools/desktop_data.py
python3 tests/ground_contact.py artifacts/verify/yard-scene.json
web/node_modules/.bin/tsc --project web --noEmit --singleThreaded
```

1. With the old pilot the pose check failed. The new native probe tested 44 views across 17 steps, including both turns, reverse motion and boarding. It verifies all 33 transforms, independently computes the truck and door positions and checks an eccentric witness on each axle. Floating-point export error was measured separately from the 1e−8 m calculation test. The actual T0 pivot differs by 5.96e−8 m from the decimal drawing value. The exported limit for the measured local pivots is 0.5 µm.
2. Node 22 read both pairs of actual glTF files through Three.js. The same motion code used by the player placed 2,904 pad components per tier including reverse seeks. The test also checks pending and suspended visibility, the lead motion and the ordinary start after reset. The TypeScript check caught unguarded position accesses in the map, camera, separation displays and flight loop. The new discriminated pending type and guards pass.
3. The numerical acoustic and plume tests initially lacked dry-stage controls. Both passed with vent emission age limited by the loss ledger. Prior to the first wet tick and after drying it is off. Uninterrupted wet time determines onset. Vessel emptying during an extremely long hold and resuming later can reuse earlier loss in the time bound. An exact interval history for that case remains open. The time of first visible mist is also quantized by the particle cadence. Check the new listener export in a rebuilt Wasm client. Never mix the new clients with an old effect module.
4. Across 1,408 actual tread samples per tier the native stream and glTF contacts differed by ≤0.153 µm. Despite the correct rotation and alignment, minimum tread-to-rail gaps varied by up to 9.594 mm Low and 2.897 mm High as the flat faces turned. The old Low mesh fails the new 1 mm polygon sag criterion. Revised only the outer cylinder from 16/28 to 52/72 segments. Predicted maxima are 0.912/0.476 mm from radius times one minus the cosine of half the segment angle. **New exports and their timings remain untested.** Rerun the contact tests and inspect actual motion in both players after the hold.

Logs under artifacts/verify include yard-scene-red, yard-scene-motion, three-motion, ts-ground, acoustics-result, plume-result, contact-scene, contact-sag-red and contact-outline. Keep the two sets of mobile-c meshes and local study renders for comparison. No change to the physical revision. The player entry point, hook tackle, moving clearances and crew handoff are still in development.
