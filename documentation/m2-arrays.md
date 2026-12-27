# M2 · Service module and tracking arrays

27 December 2026 · Q02, Q06, Q11, Q18, Q34, Q35, Q37 and Q40. Original reconstruction for the crewed rehearsal. [Initial mismatch and camera](m2-service-survey.md) · [G06, G20, G64 and G66–69 evidence and rights](../research/geometry.md#sm--service-module-evidence--27-december-2026) · [Systems trial](m2-systems.md).

## What changed

The blue cylinder and empty sides at the [previous review](m2-service-survey.md) gave no visual account of power generation. The six-sided gold insulation, shoulder, fittings, paired drives, folded blankets and five leaves per side now travel with SM. The two sets of five agree qualitatively with G67. G68 is an integrated clean room configuration. Its temporary handling fittings, installation tape and ground equipment are excluded. The rehearsal retains its five propulsion sockets. The small jet placement, hidden face, actuation mechanism and neighbouring structures remain estimates. G1 and crewed variants can differ.

[Habitat data](../missions/gaganyaan/habitat.json) revision 2 drives both [authoring](../blender/service.py) and [motion](../simulation/include/sitara/wings.hpp). Use metres about the SM aft interface at stack height 34 m. The hinge roots sit at x = ±1.60, z = 1.32. Each 1.70 m pitch carries a 1.64 × 1.60 m board, with 72 mm folded spacing. The outer substrates total 26.24 m². Effective area of 11 m², efficiency, hinge speed and the 42 s opening time are assumptions. Power follows exposure, angle and the actual circuit state. Partial opening uses projected area. Shadowing by individual leaves is unresolved.

For each side layer 0 is the yoke and 1 to 5 run outwards from the root. The pilot supplies twelve rigid transforms in left then right order. Apply the quaternion (w, x, y, z) to the original stowed vertices about the SM datum, then add the offset. An empty list resets every layer in the folded state. The endpoint rule keeps hinge pins together. At full travel the ten active normals follow the same rolling axis used in the electrical calculation.

## Reproduce

Use the [native build and asset prerequisites](../README.md). The commands below use a separate export folder to keep the playable data intact.

```sh
blender -b --factory-startup --python-exit-code 1 --python blender/assembly.py -- build/arrays
python3 tests/asset.py build/arrays
python3 tests/profile.py build/arrays
python3 tests/pad.py build/arrays
blender -b --factory-startup --python-exit-code 1 --python tests/arrays.py -- build/arrays build/native/pilot
python3 -W error tools/module_survey.py build/arrays artifacts/arrays/v2
p=artifacts/arrays/v2
views=artifacts/ue/offscreen/systems-30-high-1920x1080-proof/views.jsonl
blender -b --factory-startup --python-exit-code 1 --python blender/module_camera.py -- build/arrays/vehicle.glb "$p/camera.json" "$p" "$views"
magick "$p/folded.png" -crop 1100x1060+0+125 +repage "$p/matched.jpg"
```

Obtain the optional last argument from the [editor flight](m2-systems.md). Omit it to render the folded model alone. Repeat with `vehicle-low.glb` in a separate output directory. Use the [same overlay](m2-service-survey.md) at this fixed crop. No source photo is baked into any material.

## Comparison

| Check | Observed evidence |
| --- | --- |
| Export | High 309,204 triangles, 10,576,860 bytes, 325 Unreal sections. Low 133,532 triangles, 4,362,516 bytes, 298 sections. Each retained 83 sockets. |
| Folded geometry | The previous exports had zero moving layers. Both new exports have 12. Outer face corners on both at the six fit markers had median error 1.44 px, maximum 5.17 px. These markers influenced the fit. |
| Held landmarks | Four inner corners gave errors 10.65, 7.80, 9.81, 8.35 px. Four visible fastener centres gave 6.34, 5.48, 6.58, 5.70 px. Combined median 7.19 px and peak 10.65 px, 0.97% and 1.44% of the full 740 px two-bank span. See `artifacts/arrays/v2.log` and `v2/edges.jpg`. The scale is for the pair of banks. Individual pin and leaf accuracy remains uncertain. |
| Adjustment | The three bright plate centres in `v1.log` were 17.19, 5.56, 18.49 px away. Moving the attachments gave 1.00, 0.31, 0.37 px. Treat all three as fit points from now on. |
| Stow | Local `stowed.log` caught both first leaves touching the initial yokes. Reduced yoke width from 43 to 24 mm and bearing radius from 31 to 12 mm. Rechecked in `stowed2.log` and after final detailing in `envelope-v2.log`. The largest wing radius is 2.108945 m. Difference from the nominal 2.16 m shroud radius is 51 mm. This is a datum comparison. |
| Deployment | The C++ joint test sampled 841 poses with synthetic roll, joint drift under 4 × 10⁻¹⁵ m. Blender read the real pilot and tested the exported triangles at ticks 17568–18408 inclusive plus 21000, 24000, 48000 and 178000 on both levels. No unallowed overlap at these 845 poses. Peak span 21.8526 m, axial range 0.286679–2.338561 m above the interface. Includes the lower CM, fixed SM, neighbouring moving layers, drive root, deployed normals and the nearby ES shroud in stow. Exceptions are local mounting shafts and pin contacts. This samples discrete poses. Continuous clearance, tolerances under vibration and internal plumbing are unverified. |

Local evidence under `artifacts/arrays` includes `before`, `v1`, `v2` and `v2low`. Inspected the fixed projection in `matchcompare.jpg`, massing in `bodycompare.jpg` and the half, open and orbital poses in `views-v2.jpg`. In the deployed camera the end-on boards become thin, while the orbital view shows both sets of five. Wrinkling on High improves the silhouette and highlights but facets remain conspicuous. Low loses much of the surface variation. The upper blanket should wrap farther around the shoulder. The neighbouring CM still differs from G68 at the crown, straps and white underside. Retain the [CM audit](m1-capsule.md). Get a second calibrated exposure before judging placement around the rear or actual deformation in flight.
