# M2 · Working platforms in the second hall

28 December 2026 · feature/pad-readiness · model 62b83e90 · ground 3

See the [R07 and G05 study](../research/pad.md#approach-platforms). The old four guides ran all the way down to the floor. One upright plate stood across the rear and two identical beams ran along the sides. Both old G05 camera corners were blocked. The current recipe has two eastern guides and four western guides over 9 to 74 m, six levels with different apertures, cream galleries, dark red rails, lamps, trusses and handling gear. The inferred eastern levels sit at 12.50, 25.35, 31.90, 38.75, 50.50 and 62.50 m. The western platforms rise to 12.50, 25.35, 37.50, 46.85, 55 and 65 m. The parked angles and equipment are inferred.

Level two opens towards the core while it is still above the opening. Its eastern leaf turns down and two western halves swing towards each other. They retract during the early upper-stage approach. The motion comes from the simulated actuator progress, eased over the first quarter of the liquid core job and the first third of the upper job. These are rehearsal choices. Each of the three `yard.platforms` rotations acts about its own exported pin. All leaves return to their parked positions when absent from a snapshot. No extra persistent state. Selecting or adjusting a lens does not move a platform. Other levels stay parked.

During the hold, the isolated pilot, existing flight hardware exports and exact proposed triangular faces of the working levels were checked separately. [Web-03b and the Mac build](m2-prepared.md) then exercised the first revision of the bay and its evidence labels. The comparison below uses the longer western reach.

## First revision

- `level-red.log` failed without platform motion. `level-state.log` passed 22 live lift samples in the two jobs with six different angles. `crane-three.log` includes the three exported-pivot calculations across 321 forward, reverse and reset cases. These are analytical roots only.
- The first 12.25 m level placed a lower support at 10.917 m in the 11 m exit envelope. See `swing-dims-before.log`. The new 12.50 m position clears it. A separate sleeve check distinguishes the spindle contact from the outer limit on the deck itself. The original deck bound still applies. The trunnion sleeve has its own test against the fixed carriage and bearing plates. See `trunnion-red.log`.
- The original wide lens hit the new returns. One Low reference ray grazed the fourth rail at 40.97 m. See `ray-red-low.log` and `ray-red-high.log`. A second pass at 1% increments caught eight transient obstructions including a plate within 0.145 m of the lens. See `dense-low.log`. The core interface lens now stays inside the centre opening and the wide target remains above the deck.
- `works-low.log` and `works-high.log` checked 23,256 and 51,024 triangles from the new access recipe. Three moving parts, 361 sampled angles each, a minimum 0.1105 m half gap. Conservative transverse bounds against the stack, checking the separate trunnion sleeve and vertical clearance at the folding head. The exit limits include the six guide columns in both levels of detail. The check does not certify a collision-free mechanism or a walkable route.
- All 1,521 centre rays per tier cleared the new access geometry. These include six trial rays from the symmetric positive G05 corner and 1,515 rays in the first five jobs. The existing vehicles alone passed 165 rays each with the correct incoming hardware first. Nearest centre hits were 1.461 m Low and 1.417 m High. See `level-vehicle.log`. The original 2,355 projections, ground controls, three starts and TypeScript passed again. This still needs the complete exported bay and actual lighting.

## Repeat

Before exporting to `build/assets`, retain the preceding pad and vehicle GLBs and manifest in `artifacts/verify/before-approach` for comparison. Run the [hoist checks](m2-hoist.md) first with the new exports. They create the required measurements, frame and fit files. Repeat with both pilots.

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
python3 tests/stack_render.py artifacts/verify/g05 --images
```

Use `--measure` on each Blender invocation and omit `--images` for a geometry check without rendering. This checks the six foreground surfaces through the actual imported scene with the preceding and current exports at one pilot tick. It projects the four mesh pin centres through the Blender camera at the original 3840 × 2160 scale. The pins were fitted to G05. They check registration and animation. The seven independent withheld errors remain part of [the vehicle comparison](m2-ground-optics.md#g05--provisional-pose-from-the-flight-hardware).

Inspect the covers, foreground and background occlusions, plate orientation, lights, colours, columns, hands-off motion, held and replayed states and carriage. Compare the six approaches, original corner obstruction and the G05 photo without disabling other hardware. The shot uses common diagnostic area lights. Keep it separate from evidence of real player lighting.

## Registered comparison

Use [the R07 and R13 rationale, G05 measurements and limits](../research/pad.md#western-approach-halves--g05). Hold native tick 8625 with the L110 close to its seat, separation 1.371344 m. All evidence below is in the working checkout's ignored `artifacts/verify`. No source imagery is redistributed.

- The pre-platform assembly blocked six directions at the positive corner. Web-03b still put a rail in front of a pin and a guide over the near foreground. See `base05-frame.log` and `base05-post.log`. Lengthening the arms initially reversed the turns. `long-rotation-red.log` caught the wrong direction. `west1` still put a pivot in front of the far booster. The corrected pivots now park along the rails.
- `west4b-grid.log` gave median and maximum errors of 10.88 and 13.86% High, 11.08 and 14.14% Low on the eight brace checks. At a nominal 1.70 m pitch, `west5-measure.log` measured **2.14 and 4.13% High, 2.10 and 3.96% Low**. These exceed the 1 and 2% goals. Do not certify this part. The perspective, stock, lamp positions, guard intervals, rear beam and support location need another view.
- `g05-final` holds ten Blender renderings. Inspected both tiers in the original wall view, the new G05 view and the integration, interface and upper-end player cameras. `hall-change.jpg` compares Web-03b with the longer arm in the identical camera. The near booster, exposed cover, lifting links and inside cut-out are now visible. The light blue crossing, plain rear wall, empty floors, overhead clutter, platform gear and support colours still differ from the photograph. The Low bell lacks the external tube run. Common area lights do not reproduce the actual clients.
- `g05-final-frame.log` records the same six directions at both tiers. Extend the centre probe to the actual top cover, preserving the ray. All now meet the lifting rig, second booster or core first. Four pin centres have a peak reprojection error of 7.02 px High and 6.66 px or less Low. These points calibrated the camera. `west5-frame.log` also tests the foreground, far shell, crossing and opposite camera, where the six directions are still obstructed.
- `west5-approach-{low,high}.log` checked 37,824 and 79,872 triangles at 901 poses per moving leaf. Each tier clears 1,521 sightlines and retains a minimum 0.1155 m half-gap. `west5-sweep.log` bounds every exported moving triangle against enclosing flight hardware cylinders. Inflate for travel to the nearest 0.1° sample plus 0.3 mm for rounding. Lower bounds to the nearer booster are 0.1981 m east and 0.4143 m west, to the core 0.3858 and 0.6297 m. The parked extents now include the longer trusses. This is a virtual overlap check within the active height band. It excludes load, deflection, people, manual inserts and unmodelled services.

```sh
python3 tests/approach_clearance.py build/assets
python3 tests/approach_witness.py build/assets artifacts/verify/g05-frame.json
```

The first command fails on contact or missing clearance. The second reports mismatches, including those outside the project target. Leave them open for camera and mesh review. The camera is fitted, so a small numerical residual alone cannot establish correctness.
