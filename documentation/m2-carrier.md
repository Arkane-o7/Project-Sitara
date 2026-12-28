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
