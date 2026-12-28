# Review · Rail position, ground clearance and wheel motion

28 December 2026 · M2 · Q03, Q04, Q06, Q09, Q10, Q33, Q34, Q36, Q37, Q39, Q40 · feature/pad-readiness · rehearsal 98cdf48c · seed 271226 · Apple M4 Max 36 GB · clang 21 and Emscripten 7.0.5

See the [subsequent GLB and live client checks](m2-bay.md) for the corrected original hall and junction grade. This record describes the earlier numerical route.

The vehicle position follows the [two curves and reversing move](../research/pad.md). The four wheel units follow individual tangents, including the portion beyond the reversal marker. For each corner, constrain the pivot to the crosshead's longitudinal station, solve for its lateral displacement and integrate signed path length with the rail's offset around bends. This is a kinematic reconstruction. Bearing travel, rigid links and wheel slip still need independent observations. This test does not measure a manufactured vehicle.

## Reproduce

Build the two pilots and rail_route executables as in [the ground exercise](m2-yard.md). Run the following from the development checkout with the site data prepared. The optional ground scenario is still accessed through the command interface. Use the pad entry in the [current client](../README.md) for the existing launch and retrieval tests.

```sh
python3 tools/quiet.py
ctest --test-dir build/native -R 'readiness|rail_route|rail_wheel_contact' --output-on-failure
ctest --test-dir build/wasm -R 'readiness|rail_route|rail_wheel_contact' --output-on-failure
python3 tests/rollout.py build/native/rail_route
python3 tools/terrain.py build/web-data
python3 tools/stands.py --compare
python3 tests/track_bed.py
python3 tests/stands.py
python3 tests/yard.py --full
```

- The original ground surface lay as much as 2.3397 m above or 4.2235 m below a rail head. See `artifacts/verify/bed-before.log`. Local grading now follows the nominal two lines, common tail and building footprints, fading into the registered terrain over 40 m. The bed plane is estimated from the R03 rail cross-section. The terrain in this corridor is an authored surface. Do not use it as evidence of surveyed elevation.
- On the final triangular faces the 27,251 measured samples per level had clearance of 0.0813–0.2569 m on High and 0.0771–0.2419 m on Low. Independent shoreline, foot plane and FLP checks passed. The denser local sampling costs about 1.51 MB across both files. See `artifacts/verify/bed-terrain.log` and `bed-surface.log`.
- Removed the old VAB exclusion at 1,000 m. Checked both line clearances and assembly footprints including the radius of each grove. 15,912 and 6,925 clumps remain. Low shares centres, heights and crown variants. Maximum root placement errors were 0.320 and 0.155 mm against the meshes. See `bed-veg.log`.
- Python in pad-local axes and the C++ solver in east, north and up agreed through 4,019 positions, to 5.1 × 10⁻¹³ m. Required lateral bearing motion up to 41.32 mm. Outer axle offset up to 6.97 mm from the ideal rail centre. Rolling distance error under 0.001 mm per sample. Both suites passed four focused tests, including save and replay to orbit. The continuous command rehearsal reached the recovery deck, 432 events. See `carrier-resume.log`, `bed-tests-native.log`, `bed-tests-wasm.log` and `yard-resume.log`.

Reference images R01–12 and independent terrain sources remain excluded from Git. The measured positions above are numerical. Mesh contact, visible travel, fit to the campaign views, runtime performance and audio are pending in YARD-01. Reconcile crew revision 5 first, then check actual geometry exported at both levels against the axes, rail heads, support feet and swept gate openings.
