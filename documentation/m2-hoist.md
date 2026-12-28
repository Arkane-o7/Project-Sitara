# From the bridge to the load

28 December 2026 · M2 · feature/pad-readiness · model 62b83e90 · ground 3

The five integration tasks start on the final vertical approach of already prepared assemblies. The bridge is over the second booster axis for HS.2, then over the centreline. Changing tasks also changes the lifting frame. Horizontal transfers, empty hook return, assembly of individual segments, flexible-line dynamics and handling crew are outside this sequence. The 450 t check remains a payload comparison only. This reconstruction cannot establish rigging loads or safe real procedures.

[The reference review](../research/pad.md#high-bay-lifting-equipment) and [G05 fit](m2-ground-optics.md) describe the sources and uncertainty. The authoring recipe in `blender/tackle.py` supplies ten parts. Its nominal front is a handling view several metres from the upper stage. A proposed 37.5 m bridge has a clear well instead of the previous solid deck. Two opposed drums wind on independent pivots. Sixteen falls reach a moving block. The clevis connects to one temporary frame at a time.

| Fixture | Load | Arm half span | Pin plane above seated deck | Basis |
| --- | --- | --- | --- | --- |
| HOIST.SLING.HS | HS.2 | 1.755 m | 26.95 m | Shoulder collar below asymmetric crown, illustrative |
| HOIST.SLING.LC | LC | 1.875 m | 26.81 m | G05 cover, 3.16 m drop and approximate 4.35° clocking |
| HOIST.SLING.CY | CY | 1.995 m | 37.74 m | Top flange, cover inferred |
| HOIST.SLING.OM | SM and CM | 0.34 m | 42.16 m | Crown fixture inferred |
| HOIST.SLING.ES | ES | 0.627 m | 54.97 m | Illustrative four-shoe collar around the mast |

The core emits `yard.hoist` only during a lift. Each offset translates the authored pivot directly, and the quaternion rotates about that local pivot. Stretch is vertical and reserved for the straight falls. This differs from `yard.poses`, whose quaternions also rotate the pivot. Stowing, restart and backwards playback reconstruct the pose each frame. No physics, command, save format or timing changes.

## Isolated checks

During local quiet hours a small single-worker build relinked `serialization.cpp` with the earlier compatible pilot objects. The regular clients and Blender were left alone. Evidence is under `artifacts/verify`. The following commands use the normal post-build path.

```sh
python3 tests/yard_scene.py build/native/pilot --lenses --assets build/assets --output artifacts/verify/yard-optics.json
python3 tests/yard_hoist.py artifacts/verify/yard-optics.json
python3 tests/yard_tackle.py build/assets artifacts/verify/yard-optics.json --output artifacts/verify/tackle.json
python3 -Werror tools/stack_survey.py build/assets --fixture artifacts/verify/tackle.json --output artifacts/verify/g05-tackle.json
node --experimental-strip-types web/test/ground-hoist.mjs artifacts/verify/yard-optics.json artifacts/verify/tackle.json --pivots
```

- `hoist-before.log` failed on the absent hoist. `hoist.log` then checked 55 working poses, 104 parked states, 880 endpoint pairs and signed winding over 16.410–51.570 m lengths.
- `contact-bands.log` found raised mast rails reaching radius 0.48285 m through the first 0.460 m bore. The revised collar clears the eight rails and four shoes contact the bare cylinder. `tackle.log` found a minimum radial allowance of 4.792 mm Low and 6.685 mm High against the existing vehicle triangles after subtracting polygon sag. This is a section calculation on the recipe. Check the actual meshes again.
- `lid-red.log` showed the old Upper end ray crossing the LC cover at radius 0.743 m. The separate aim and field for LC and CY clear both lids in the analytical check. `hoist-view.log` passed 2,355 projections. See [the complete scene checks](m2-prepared.md#shared-geometry-and-sightlines).
- The first pin comparison reversed the two ends. Sort by signed Y, then height. `pins-g05.log` gives maximum calibration errors of 12.05 to 6.66 px Low and 12.36 to 7.03 px High after rotating the frame. These four picks inform the fit. Keep the independent vehicle checks separate.
- `crane-three.log` passed 111 active and 210 parked cases, including reverse and direct reset, using Three and the authored pivot list. The old pad correctly failed `crane-glb-old.log` for missing HOIST.FALL. Single-worker TypeScript and three native entry continuations passed.

## Outstanding checks

The nearest native approach to G05 is tick 8625, 1.371344 m above the seat. Both symmetric poses in the previous exports obscure all six trial rays to the two boosters and core. The first hits the outside wall. Its half-turn hits platform columns and winches. See `g05-corner-before.log`. Revisit [R07 §8.6.8](https://abcdocz.com/doc/828344/sdsc-shar-hps-pt-20-2014-15), the guide positions, service galleries and real platform cut-outs before making a registered render.

The [second comparison](m2-platforms.md#registered-comparison) now clears all four pins at the positive corner. The alternative pose is still occluded. Repeat the commands above for native and Wasm, then run these additional checks. Preserve the structure in matched comparisons. Check both clients and follow [the ground camera protocol](m2-ground-optics.md).

```sh
python3 tools/stack_frame.py build/native/pilot build/assets artifacts/verify/g05-tackle.json --output artifacts/verify/g05-frame.json
node --experimental-strip-types web/test/ground-hoist.mjs artifacts/verify/yard-optics.json artifacts/verify/tackle.json build/assets
node --experimental-strip-types web/test/ground-motion.mjs artifacts/verify/yard-scene.json build/assets
node --experimental-strip-types web/test/ground-sight.mjs artifacts/verify/yard-optics.json build/assets
```
