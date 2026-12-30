# Coast to a point in orbit

[Try First orbit](http://127.0.0.1:4185/flight.html?practice=orbit) · [Pilot guide](piloting.md) · [Plane changes](plane-change.md). From the main checkout run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. **Enter** starts the exercise. From the title use **P → 1 → Enter**. The [Web-28 archive](web-28-tilt.md) predates Coast.

## Fly a two-step approach

1. Press **1** for real time. Press **4** for the map, then **J** for Coast. **A/D** selects the northbound equator crossing ↑, low point, southbound crossing ↓ or high point. The cyan marker follows the selected forecast. Use the time to see which comes next.
2. Choose **Equator ↓** and **4 min early** with **W**. Press **Enter** to accelerate. **Enter** again cancels. **1** takes over the clock from any flight camera. A steering command, crew handover or a new duty that requires attention can bring you back to 1×.
3. On approach choose **Orbit burn**, then **Q**, **Normal** and **Enter**. Use **2** to speed up the turn. Return to **1** at lock. Check the predicted inclination.
4. Use **V** to return to the map. **J** opens Coast. Select **Equator ↓** again, choose **At point** with **S**, and press **Enter** after the two-second lock check. The vehicle must hold its orientation during the second coast.
5. At the crossing choose **Orbit burn**. Check the selected direction and fuel again. Press **Enter** to ignite, then **4** to watch your spacecraft. **F2** pauses for a clean photo. Return with **Esc**. Press **Enter** to cut early or let the chosen time expire. Compare the result with a second flight at the northbound crossing.

Coast is optional. **J** or **Esc** closes the panel. Closing a panel or changing cameras leaves the clock running. If you reload a flight during a coast, the saved deadline and pause state are authoritative. The planner reopens without guessing which landmark you previously highlighted.

## What each number means

* **Perigee and apogee** on the main map describe the osculating ellipse. That ellipse uses the position and velocity at this instant and point-mass gravity.
* **Low point and high point** in Coast are local turns in geocentric distance along the numerically predicted path. The calculation includes Earth's J₂ and the rehearsal drag model. A nearly circular orbit can have more than two turns. Each button offers the next event of its kind in the current prediction. Heights are above the scenario sphere.
* **Equator ↑ and ↓** use the sign of the vertical crossing in the Earth-centred inertial frame. A normal burn near the two crossings has opposite effects on inclination. See [G186–189](../RESEARCH.md) and [the plane-change checks](plane-change.md).
* The prediction assumes a fixed, unpowered vehicle and ignores future commands. The nominal window is one osculating period, capped at 7,200 s. The integration brackets crossings of z and radial velocity inside each sample interval, then bisects the bracket. It excludes the starting instant and ignores changes below 10⁻⁶ m/s for the vertical coordinate or 10⁻⁶ m/s² for radial velocity. This protects circular and equatorial cases from numerical noise. Grazing or very close pairs of extrema could still be missed between substeps.
* The clock command `SI_COAST_TO` (66) takes an absolute world tick from the pilot at `SI_CLOCK`. Zero cancels. The interface rounds the **deadline down** to a 50 ms tick and optionally subtracts 4,800 ticks. Countdown text rounds to seconds. A passed point requires a fresh selection. The simulation requests 1,000× and evaluates the same forces, resources, crew and scheduled commands on every tick. `SI_STOP_RATE` returns at the boundary, with the requested speed back at 1×. The player still commands every pilot burn.

## Evidence · 30 December 2026 UTC

Paths are in `.local/crew-loop/artifacts/verify`. Check quiet hours and forecast disk space as in [the workflow](../AGENTS.md). Prepare the native and WebAssembly pilots and browser files from the same source.

| Evidence | Check | Result |
| --- | --- | --- |
| coast01–03 | First orbit at tick 176596, forecast 0, fresh absolute clock order | Previously no landmark series. The old pilot rejected action 66. |
| coast04–06 | `python3 tests/coast_reference.py`, NumPy and SciPy DOP853 | Fixed the initial list passed to the event functions. Leaving out drag shifted the first set by up to 32 ms. Including drag gave 51.39 μs against a 50 μs target. Refining just the landmark prediction from six to ten integration steps per displayed interval reduced that error to 6.67 μs. |
| coast06 | `build/native/forecast` | Circular equatorial case had no marks. A circular polar orbit crossed at one-quarter and three-quarters of a turn without spurious radial extrema. |
| coast07–10 | `python3 tests/coast_to.py --peer` | Both pilots stopped at ticks 185430, 210071, 240739 and 262112. State and resources matched ordinary play at each stop. Tested invalid commands, queue interruption, manual speed, role, turn, pause, cancel, reload, review and a sibling branch. |
| coast11–17 | Browser map and layout | The initial browser check caught the missing control. At 320×568 Radio and the caption overlapped the panel. Moved the panel and caption and excluded the main map row. Aligned countdown rounding and checked both stop modes. |
| coast18, coast23 | coast-live | Reopened the saved coast, cancelled while paused, approached at 235939, held Normal, reached the crossing at 240739 and fired at 240741. Both backends cut at 240799 after the photo. Inclination fell by 0.0060° relative to coasting. |
| coast19 | `cmake --build build/native -j2` and `ctest --test-dir build/native -j1 --output-on-failure` | 111 of 111 passed, 161.35 s. |
| coast20–22 | `python3 tests/browser_package.py` and `cd web && node_modules/.bin/tsc --noEmit` | Detected missing control instructions, then a long quick guide. Shortened the text within the existing limit. |
| coast24–25 | Live and advanced-clock checks, Tilt and tangential burns | The seven approach layouts stopped at 180630 with 240.043 s left to the northbound crossing. Both kinds of burn passed at 1280×720 Low, 1440×900 High, 320×568 and 568×320 Low. In real time both graphics paths again arrived at 240739 and cut at 240799. |
| coast26–27 | Close the panel between ticks | The first test found a missing timer and a clipped globe. Refreshing the map when the panel changes and moving the countdown into the Coast button restored both. Compare `coast27-compare.jpg` and `coast27-look.jpg`. |
| coast27, coast29 | Repeatable framing, live burn | At all seven sizes the restored globe had exactly the original centre and radius. In real time, both paths arrived at 240739, then browser input registered at 240740–41 and 240798–99, one tick apart. |
| coast30–31 | Keyboard wrap after cancelling | A started at the third of four points after reopening a saved deadline with no local selection. It now selects the last point and D returns to the first. The map tests cover both keys. |

For browser checks start the development server, then run from `web` with a fresh output prefix on each repeat.

```sh
export BASE=http://127.0.0.1:4185
ART=../artifacts/verify/FRESH-coast node --experimental-strip-types test/coast.mjs
ART=../artifacts/verify/FRESH-live node --experimental-strip-types test/coast-live.mjs
ONLY=gl,gpu,small,short ART=../artifacts/verify/FRESH-tilt node --experimental-strip-types test/plane-burn.mjs
ONLY=gl,gpu,small,short ART=../artifacts/verify/FRESH-arc node --experimental-strip-types test/manoeuvre.mjs
```

These checks use muted Chromium on the development Mac. The first controls elapsed time. The second uses wall time with the live worker, ordinary input and a page reload. Touch uses emulation. Physical phones, a controller, native UE, audible output and sustained low-end performance remain open. The independent solver checks numerical agreement under the same assumptions. Real flight performance and an operational trajectory remain unknown.
