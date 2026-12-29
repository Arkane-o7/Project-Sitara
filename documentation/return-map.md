# Review a return from orbit

[Play First orbit](http://127.0.0.1:4185/flight.html?practice=orbit) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=orbit&quality=low&backend=gl) · [Entry steering](entry-piloting.md)

From the main checkout on the development Mac run `npm --prefix .local/crew-loop/web run dev -- --port 4185`. In another checkout refresh the [prepared inputs](../README.md) first. Use the local development build for this feature. The Web-26b archive predates it.

1. Press **Enter** to fly the first verified orbit. **1** returns to real time. Use **N** for Return to Earth.
2. Choose **Plan day three**. Read the estimated light, landing point, burn duration and fuel demand. Use **Preview on map** or **4** to inspect the result before approval.
3. Pick an event to centre the globe, drag the forecast slider or use **W** and **S** with the flight view focused. Each stop reports elapsed time from ignition and altitude above the model sphere. Amber is the braking burn, turquoise is coast and coral is atmospheric flight. **Route** or **Home** fits the full prediction.
4. **Landing** centres the 150 km exercise zone when assigned. The cross marks its centre. A dashed line marks its edge. A manual burn can lack a recovery area. Check the surface warning. This is an estimated shoreline, with cloud and light at the current clock. The recovery team must find the actual capsule.
5. **N** returns to the orders. Cancel and compare **Find earlier pass** or **Aim for manual burn**. Changing view cannot approve a burn. Explicitly select approval twice to send the recovery ship and schedule ignition. **Orbit** restores normal orbital instruments. **4** from the map restores your previous camera. Pause or slow the flight if you want more time to decide.
6. While turning, the moving spacecraft can change the calculation. Ignition fixes one estimate on the map. During [entry](entry-piloting.md), fly a different bank and compare the live predictions. At splashdown return to the map with **N** then **4**. The gold contact is the first hit. Drift after contact does not move that marker.

## Interpretation

The first day-three forecast at tick 176596 ends about 15.4 km from the target. The early pass ends about 146.4 km away. Both are estimates from an unmodified rehearsal. [Trajectory assumptions](../research/return.md#plot-a-return-before-flying-it) and [map checks](../research/earth.md#return-chart-registration--29-december-2026) describe the evidence. No published operational crew coordinates were used. The entire region, times, crew equipment and responses remain estimates or game choices.

The chart samples the shared predictor on request. It does not advance the clock, schedule commands, resimulate a second mission or move the camera along a scripted trajectory. Marks use the integration edges, including the forecast split at 170 km and entry at 120 km. Flight and forecast share a model. Bank, attitude response, chute dynamics, heat and waves can move the actual impact point. A new flight recording still needs only the original commands. The player sees the chart while acting as pilot with a return panel. Other roles retain their own instruments.

## Reproduce the checks

On this Mac confirm quiet hours in both the main and development checkouts. Check the project budget including Movies/Sitara. Refresh the native and WebAssembly pilot before browser checks. The browser package now includes a 1,633,818-byte copy of the validated simulation coastline. It is requested on the first landing close-up. Rebuild inputs with `python3 tools/web_data.py`. Verify them with `python3 tools/web_inputs.py`.

In the development checkout run the following checks. Keep local evidence under a fresh directory. Browser tests use isolated, muted profiles. In web set `BASE=http://127.0.0.1:4185` and `ART=../artifacts/verify/NEW-RUN` for each script.

| Check | Observed in artifacts/verify |
| --- | --- |
| `python3 tests/return_path.py --peer` | chart02-red initially lacked a trace. chart07 verified 133–136 samples across four trials, matching native and Wasm, rotation, edge times, cancellations, save and seek. Compared both scheduled returns through first contact. |
| `python3 tests/return_profile.py --case profile --out artifacts/verify/NEW.json` then `python3 tests/return_reference.py artifacts/verify/NEW.json` | chart06-dop compared the manual prediction with DOP853. Entry time differed by 0.0000122 s under the ideal assumptions. Actual flight differs. |
| `node --experimental-strip-types test/return-coast.mjs` | chart18 exposed a reversed expectation at the east beach. chart19 verified 19 crossings, both sides of the date line, the polar case and truncated files. chart22 independently compared [MODIS images](../tests/return_shore_reference.py) against the flight model. |
| `node --experimental-strip-types test/return-chart.mjs` | chart08-red lacked preview. chart10 exposed overlapping mobile controls. chart11 corrected the layouts. chart20 caught the coast layer staying cached on return to Route. Expect a loaded cache and zero segments there. chart21 passed eight sizes between 320×568, 568×320 and 1920×1080 including emulated touch input. chart25 reran Low, High and short landscape through first contact after waiting for the coast to draw. chart27-red found a change of scale and centre with **U**. chart28 checked the type of hidden. chart29 passed **U** and **F2** with the same projection and returned unchanged on both renderers. |
| `node --experimental-strip-types test/return-live.mjs` | chart23 caught the old segment count before a second projection. chart25 passed on WebGL 2 Low and WebGPU High with real clock, pause, pan, reset, resume and cancellation. One coast request each. The 39 animation intervals per backend are a smoke check on the development Mac. |
| Adjacent play | chart13 passed orbit.mjs with NATIVE_PILOT=../build/native/pilot, manoeuvre.mjs on gl, small, short and gpu, return.mjs with FLIGHT=../artifacts/verify/cryo18-day/native and entry-pilot.mjs on gl, short and gpu. Includes landing, ship transfer and recovery. No UE claim. |

Compare chart12-return-chart/gl-splash.png with chart25-return-chart/gl-splash.png. The coastline makes the night approach legible. Large soft city lights, static regional source imagery, idealised entry, overcast coverage and the coarse coastal scale remain visible limitations. Hardware controller operation, Intel or discrete low-end GPU timing, Windows, real mobile devices, UE chart controls and a packaged run require separate evidence.
