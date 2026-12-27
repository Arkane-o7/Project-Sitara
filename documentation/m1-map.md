# M1 G · Verify one coast

27 December 2026 · [Mac controls](../README.md#fly-on-mac) · [Prediction solver](../simulation/src/forecast.cpp) · [Controller test](../tests/desktop_map.py)

In the Unreal game press L to switch between the globe and the flight camera. Start the count outside the map. Press 3 to request 1000× and follow the limiting rate during ascent. D visits the airborne stages. G switches between combined, inertial and ground paths. W and S move a forecast cursor. Home follows the current target again. Drag or use arrows to hold an Earth-fixed view, then use + or − to zoom. I opens inspection over this view. The map has no external sound.

## Distinguish three results

- The live tick supplies position, velocity, altitude above the reference sphere, time, attachment and the completed fraction of the required unpowered turn. Only the accepted coast event awards orbit. The flight core checks apsides throughout this interval.
- Instantaneous two-body elements describe a tangent conic. Nominal period is calculated from energy. Hide it if the trajectory reaches the surface or is unbound. Ap and Pe are osculating directions. Suppress degenerate markers. See [JPL NAIF P08](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/oscelt_c.html) for state and singularity conventions.
- The colored forecast starts from a copy of the selected body. Hold mass and configuration, omit all subsequent thrust, pending commands, failures and staging. Integrate gravity with the current J2 setting, atmosphere, rotating air, wind and drag using RK4. Shorten steps on low and high-deceleration arcs. Stop at the first reference sphere intersection, the current estimated period or two hours. Check interior minima between integration endpoints. The predicted intercept on this map is an illustrative unpowered limit. It is unsuitable for choosing a landing site.

## Positions and contact

[ABI 1](m0-session.md) has a read-only SI_FORECAST section. Use 0 for the active stack or one plus a detached part index. An attached part has no separate flight path. The line client accepts `forecast 0` through `forecast 7`. Recompute on change of tick, event count or target. The response identifies the model, source tick, epoch, event count and target. Each history or path tuple contains signed seconds from this sample, three inertial position components and three Earth-fixed footpoint components, all distances in metres. Actual history uses 20 s sampling bounded to 100 minutes per body and includes the start of an independent track. Load and branch rebuild these samples by replay. The 3D vectors have no longitude seam.

The ground track uses the sidereal angle at each future or past point. Display the result on the current rotating globe. The inertial curve stays in the epoch frame. A finite-distance segment-to-sphere test hides the far side while keeping high points above the visible limb. The shader uses the same coordinates and clock as the pad and flight views. The globe is a discrete camera change. No local vehicle transform or simulation state changes on entry.

[ISRO G55](https://www.isro.gov.in/ISRO_EN/ISTRAC.html) includes Sriharikota. The map reuses the [local receiver estimate](../research/control.md) shared with the launch desk. [ISRO G57](https://www.isro.gov.in/ISRO_EN/ISRO_ESA_GaganyaanMissions.html) and [ESA G56](https://www.esa.int/Enabling_Support/Operations/ESA_to_support_Indian_human_spaceflight_missions) document an agreement and the planned first mission support at Kourou. Map the [ESA antenna coordinates P09](https://www.esa.int/articles/about-us/directorates/operations/esa-ground-stations/kourou-station) onto the game sphere at 5°15′05.18″ N, 52°48′16.79″ W. Omit its ellipsoidal height. Both sites have local tangent horizons. Bracket possible short windows via relative vertical velocity, then bisect each crossing. Clip intervals to the forecast horizon. Display the first interval per site. Visibility does not assign an actual telecommunications service to this rehearsal. Terrain shading, elevation masks, RF compatibility, weather, scheduling and relay coverage are open.

## Verification

```sh
cmake --build build/native -j6
cmake --build build/wasm -j4
ctest --test-dir build/native -j4 --output-on-failure
ctest --test-dir build/wasm -j3 --output-on-failure
python3 tests/portable.py
python3 tests/forecast.py build/native/pilot build/wasm/pilot.mjs
python3 tools/desktop.py --build
python3 tools/desktop.py --map-test
python3 tools/desktop.py --low --map-test
```

The first build lacked the forecast header. A gravity-only run was within 0.001 m on the circular fixture but drifted 2.098 m from the nominal live coast. Using the current aerodynamic terms reduced that difference to 0.000921 m and 0.000012 m/s over 193 samples. The reference here is the 20 Hz game trajectory with second-order interpolation between ticks. This measures internal numerical agreement. The ideal fixture gave maximum position and ground errors 0.000910 and 0.000856 m. The 90% speed case reached the sphere at 705.559322 s within 0.000001 s of the analytic solution. A separate radial case and an unbound escape case passed.

On both native and WebAssembly, tests compared full prediction data, recorded paths, transfer and detached views, non-mutation of a save and exact replay at the same tick. The first negative test used T+550 alone, which was already descending below 216 km. The instructor now reproduces the existing high-shortfall trajectory with a preflight +7.7° bias on top of the nominal 4.3° and a T+680 s cutoff. The session rejects out-of-range, unauthorized and late trim faults. Crossing 421.444 km at 6111.1 m/s failed with a surface intersection. The read-only coast from there reaches the reference surface after 619.877 s.

At tick 100000 the map showed 31.0% of qualification, 247 past samples and 193 future samples. Restoring this disk recording and advancing again to tick 178000 reproduced both the certification and forecast. The live revolution covered 1.000007888 turns, with the running extrema 388.904 and 410.470 km. On the Mac, the test traversed 24 views per preset including the pad, west booster, loss at the surface, transfer, combined and individual paths, preview, inspection, returning to flight and the instructor case.

The first captures overlapped Pe and CY labels with the vehicle. Reserve rectangles for the target and preview, then prefer clear space and skip crowded secondary labels. No label pairs intersected in the repeated sets. At injection the projected arcs fall within a pixel in places. Marking the actual ground samples above the stroke improved detection from 50/69 to 68/69 with the same test. At orbit 99/99 visible arc samples and 70/70 ground samples matched. No far-side coincidences appeared in the four checked frames. See `artifacts/map2/before`, `overlap`, `final.jpg`, `ue-low.jpg` and `artifacts/ue/orbit*` locally.

Mac UE 5.9 development game on M4 Max, 1280 × 720. The restore in this proof uses a test file and the real save API. User-facing desktop file controls, varied aspect ratios, physical controllers, Windows, minimum hardware, packaged builds and long performance measurements remain to test.
