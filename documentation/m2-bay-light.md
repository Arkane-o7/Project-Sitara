# Light inside the second assembly building

28 December 2026 · M2 · Q02–06, Q09, Q10, Q19, Q24, Q33–37, Q39 and Q40

The lift and service lights sit within a few metres of the launch table. The assembly station is over a kilometre away. The original illuminated faces on the surrounding structure had no corresponding local lights. The warm launch flood also reached the distant assembly scene. A new shared [C++ light table](../simulation/src/hall.cpp) registers the source and aim of each group against the track and floor. Both players apply the same table. The door stroke controls the indirect light near the opening. The launch-table flood fades out between 75 and 245 m of vehicle separation while ground work is active. The hall groups fade over the range from 150 to 230 m from the interior as the observer leaves.

[Evidence and limits](../research/pad.md#interior-work-lighting--28-december-2026) · [SDSC comparison R18](https://www.isro.gov.in/media_isro/pdf/Tenders/2025/1737Final_22122025.pdf#page=213) · [CPWD comparison R19](https://dgll.gov.in/sites/default/files/2023-06/CPWD%20%E0%A4%95%E0%A5%87%20General%20Specifications%20for%20Electrical%20Works%20%28Part-1%20Internal%29%202013_compressed.pdf#page=165)

## Open-plane checks

The tests calculate incident illumination on ideal horizontal work surfaces. This is a numerical reconstruction with a 110 lux diffuse term. Use it to evaluate placement and continuity. It does not measure the displayed image. The first Low layout returned zero direct light at the top at 62.5 m. The first rounded fit gave 299.9 lux at the third level. Adjusted the opposing gallery group from 404 to 416 kcd. Kept the 300 lux lower mean bound. The four and nine source tables apply at the same stationary fittings throughout a shot. The renderer scales intensity by 1/125 to work with its relative exposure. Illumination and shot selection never enter the flight integration.

| Floor elevation | High mean | Low mean | High independent sample | Low independent sample |
| --- | ---: | ---: | ---: | ---: |
| 12.50 m | 320.4 | 304.9 | 320 | 304 |
| 25.35 m | 322.2 | 308.2 | 322 | 307 |
| 31.90 m | 324.9 | 304.0 | 324 | 304 |
| 38.75 m | 316.7 | 344.1 | 317 | 344 |
| 50.50 m | 324.5 | 308.7 | 324 | 308 |
| 62.50 m | 322.3 | 329.8 | 323 | 330 |

All table values are estimated lux. The C++ check uses two circles at 4.35 and 7 m radii and 16 azimuths. Point values range from 281.5 to 375.7 on High and 224.6 to 457.5 on Low. A separate Python implementation uses radii of 4.7 and 6.5 m at 24 interleaved angles at each level. These points range from about 285 to 368 and 229 to 443. The six work levels are themselves reconstructed. The two calculations share the direct lighting assumptions. No manufacturer light curve or actual irradiance measurement was available.

## What ran

Only lightweight, low-priority numerical and source checks during the local quiet period. Evidence is in `artifacts/verify/`.

- `bay-trial.log`, `hall-first.log`, `hall-299.log` and `hall-results.log` retain initial, missing implementation, failed fit and final checks. Compiled `simulation/tests/hall.cpp` and `simulation/src/hall.cpp` with the existing native library into `artifacts/verify/hall`. Tested exterior rejection, gate influence, the roof, 54,000 samples through changes of door width and the two beam tables.
- `python3 tests/hall_lighting.py artifacts/verify/hall artifacts/verify/yard-optics.json artifacts/verify/hall-table.json --recipe` checked 104 fixture corners, including the previous GLB gallery and roof faces and the new east gallery source geometry. Of 471 real solver camera positions, 269 fell within the light range. See `hall-witness.log`. Without the recipe, the prior export still lacks the first east group at building height 25.56 m. See `hall-export-before.log`.
- `node --experimental-strip-types web/test/hall.mjs artifacts/verify/hall-table.json` verified 12,246 applied light positions, aims, penumbras, ranges and intensities from the native table in forward and reverse order. No browser or GPU. See `hall-three.log`. The web type check, three start routes, browser test syntax and the 88-state native input rehearsal passed again. The start card names the approximate rig and lighting.

## Pending

After current exports, CMake and both player rebuilds, run the following from the feature checkout.

```sh
ctest --test-dir build/native -R '^(hall_lighting|ground_tour|ground_starts|desktop_suites)$' --output-on-failure
python3 tests/hall_lighting.py build/native/hall_lighting artifacts/verify/yard-optics.json artifacts/verify/hall-table.json
node --experimental-strip-types web/test/hall.mjs artifacts/verify/hall-table.json --effects
```

Run [both ground input suites](m2-ground-input.md). The desktop comparison now reads the actual lamp positions, beam direction, attenuation and intensity. Inspect the gate transition and light leaks through the façade from outside. Check specular highlights, the lifting frame and the lower nozzles from the G05 pose. Assess actual CPU and GPU cost when the four Low or nine High lamps enter the view. [First player checks](m2-prepared.md) cover the moving bay. A matched lighting study, actual lower-end frame times and the light leaks remain open.
