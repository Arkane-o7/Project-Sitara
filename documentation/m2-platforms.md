# M2 · Working platforms in the second hall

28 December 2026 · feature/pad-readiness · model 62b83e90 · ground 3

See the [R07 and G05 study](../research/pad.md#approach-platforms). The old four guides ran all the way down to the floor. One upright plate stood across the rear and two identical beams ran along the sides. Both old G05 camera corners were blocked. The current recipe has two eastern guides and four western guides over 9 to 74 m, six levels with different apertures, cream galleries, dark red rails, lamps, trusses and handling gear. The proposed levels sit at 12.50, 25.35, 31.90, 38.75, 50.50 and 62.50 m. The parked angles and equipment are inferred.

Level two opens towards the core while it is still above the opening. Its eastern leaf turns down and two western halves swing towards each other. They retract during the early upper-stage approach. The motion comes from the simulated actuator progress, eased over the first quarter of the liquid core job and the first third of the upper job. These are rehearsal choices. Each of the three `yard.platforms` rotations acts about its own exported pin. All leaves return to their parked positions when absent from a snapshot. No extra persistent state. Selecting or adjusting a lens does not move a platform. Other levels stay parked.

During the hold, the isolated pilot, existing flight hardware exports and exact proposed triangular faces of the working levels were checked separately. New player builds, whole-scene checks, matched renders and user input still await testing. Both player sources now display a short evidence label alongside the instruments. The labels and measured parameters come from the shared state. Only the pilot data and layout calculations were tested.

## Results and regression checks

- `level-red.log` failed without platform motion. `level-state.log` passed 22 live lift samples in the two jobs with six different angles. `crane-three.log` includes the three exported-pivot calculations across 321 forward, reverse and reset cases. These are analytical roots only.
- The first 12.25 m level placed a lower support at 10.917 m in the 11 m exit envelope. See `swing-dims-before.log`. The new 12.50 m position clears it. A separate sleeve check distinguishes the spindle contact from the outer limit on the deck itself. The original deck bound still applies. The trunnion sleeve has its own test against the fixed carriage and bearing plates. See `trunnion-red.log`.
- The original wide lens hit the new returns. One Low reference ray grazed the fourth rail at 40.97 m. See `ray-red-low.log` and `ray-red-high.log`. A second pass at 1% increments caught eight transient obstructions including a plate within 0.145 m of the lens. See `dense-low.log`. The core interface lens now stays inside the centre opening and the wide target remains above the deck.
- `works-low.log` and `works-high.log` checked 23,256 and 51,024 triangles from the new access recipe. Three moving parts, 361 sampled angles each, a minimum 0.1105 m half gap. Conservative transverse bounds against the stack, checking the separate trunnion sleeve and vertical clearance at the folding head. The exit limits include the six guide columns in both levels of detail. The check does not certify a collision-free mechanism or a walkable route.
- All 1,521 centre rays per tier cleared the new access geometry. These include six trial rays from the symmetric positive G05 corner and 1,515 rays in the first five jobs. The existing vehicles alone passed 165 rays each with the correct incoming hardware first. Nearest centre hits were 1.461 m Low and 1.417 m High. See `level-vehicle.log`. The original 2,355 projections, ground controls, three starts and TypeScript passed again. This still needs the complete exported bay and actual lighting.

## Repeat

After the local hold, before exporting to `build/assets`, retain the preceding pad and vehicle GLBs and manifest in `artifacts/verify/before-approach` for comparison. Run the [hoist checks](m2-hoist.md) first with the new exports. They create the required measurements, frame and fit files. Repeat with both pilots.

```sh
python3 tests/bay_fit.py build/assets
python3 tests/yard_platforms.py artifacts/verify/yard-optics.json
for detail in '' --high
do
  python3 -Werror tests/approach_recipe.py build/native/pilot artifacts/verify/yard-optics.json artifacts/verify/g05-tackle.json $detail
done
node --experimental-strip-types web/test/ground-vehicle.mjs artifacts/verify/yard-optics.json build/assets
python3 tools/stack_frame.py build/native/pilot build/assets artifacts/verify/g05-tackle.json --output artifacts/verify/g05-frame.json
for tier in '' -low
do
  blender --background --factory-startup --threads 3 --python-exit-code 1 --python blender/stack_study.py -- artifacts/verify/before-approach artifacts/verify/g05-frame.json artifacts/verify/g05 --prior "$tier"
  blender --background --factory-startup --threads 3 --python-exit-code 1 --python blender/stack_study.py -- build/assets artifacts/verify/g05-frame.json artifacts/verify/g05 --close "$tier"
done
```

Inspect the covers, foreground and background occlusions, plate orientation, lights, colours, columns, hands-off motion, held and replayed states and carriage. Compare the six approaches, original corner obstruction and the G05 photo without disabling other hardware. The shot uses common diagnostic area lights. The recipe and camera script passed syntax checking only. Keep this work on the development branch until live verification.
