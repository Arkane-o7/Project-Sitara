# M2 · Flying home and bringing the crew aboard

27 December 2026. Development clients on M4 Max, macOS. The nominal Gaganyaan rehearsal uses original checklists and the [estimated landing and recovery model](m2-flight-agreement.md) at data revision `900e8c69`. The previous standalone application predates these controls.

## Fly it

Start `python3 tools/desktop.py --mute` in the prepared development checkout or open `flight.html` in the [local preview](http://127.0.0.1:4175/flight.html). From Earth begin the rehearsal, board the crew, check readiness and begin the count. Request 1,000× with 3. The actual rate is limited by the flight. Wait for one complete unpowered orbit in band. Leave the map or other open panel before using N.

1. Open **N** and choose **Plan day three**. Read the landing estimate. Apply **Approve timed return**, then confirm. Cancelling before approval leaves ignition unscheduled. If approved, the support ship starts making way. Keep an eye on the cabin. T opens the radio and G the sight after you close the return panel.
2. The controller points for the burn, fires, coasts and releases the service module. Watch the left-hand measurements change on entering the atmosphere and during the loss of radio contact. Leave bank at zero for this exercise. Cover deployment, the chutes and initial flotation are automatic if the equipment is healthy.
3. At water contact select **Recovery team** and wait for a location and ready crew. Launch and follow, send the swimmer, tow, transfer to the stern winches and haul. Secure on the fixture, close the gate and drain. Equalize pressure and open the hatch. Pick a seat and wait for the handover. Repeat for the two others. The order used here was centre, left and right.
4. F6 opens the report. In Unreal press Right for events, Up and Down to turn pages, End for boarding, Home for latest, Left for the summary. The web report has a scrollable event list. F8 opens replay.

Use Up and Down to select, Left and Right to preview a setting, Enter to issue, Space to pause and N to return to the flight. Where shown, confirm a second time before applying the setting. The browser also has buttons for taps. The Unreal bindings include right stick press, D-pad and the lower face button. Automated input went through the game's input path. A physical gamepad and a physical phone remain untested.

## Checks and evidence

The [Unreal controller route](../tests/return_console.py) enters from the title, uses the map, approves the day-three burn, stops and resumes, observes Earth, works a real radio pass and recovers all three crew. It exercises denial during pause, a premature backup, replay during planning, F5 at recovery and navigation of the completed log. The run uses the actual accelerated clock and the [C++ flight](../simulation/src/return_desk.cpp). The test harness has a longer wall-time allowance for a three-day flight.

```sh
python3 tools/desktop.py --build
python3 tools/desktop.py --demo return --offscreen --mute --size 1280x720
python3 tools/desktop.py --demo return --offscreen --mute --size 1024x576 --low
```

High at 1280 × 720 and Low at 1024 × 576 both passed 117 controller observations, 383 ordered events, 30 commands and the final recording. Across the 33,288 timed frames, 4,832 sampled states and 3,841 independent orbital checks, the reported apsis residual was 0.0 m. The two pilot positions and velocities compared by this test agreed exactly. Both recording hashes were `72f6b3e2347887da72a90ea068e2e6b1a8300db3edb373f63892d96708186db9`. Also reviewed the Low report, latest page, approach to the fixture and the plan in `return-30-low-1024x576-proof/`. At the fixture a tiny negative cross offset reads −0.00 m in Unreal. Suppress that sign if all printed digits are zero. The end tick was 5,148,587. Reported elapsed time was 71:29:29.35 with 35:22.40 from first contact to the last crew receipt.

Inspect local `artifacts/ue/offscreen/return-30-high-1280x720-proof/`. Compare `report.png` and `mains.png` with the first run retained in `artifacts/before-log`. Earlier the report said the crew were in flight, showed inappropriate orbit elements, and overprinted two readings. Now the heading, three receipt times and recovery measurements agree with the events. The earlier warning treated a third canopy still opening as a failure. `python3 tests/parachutes.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore` now distinguishes opening and actual failure on both. Reviewed `logNewest.png` through `logFirst.png`, entry, contact and the radio fix. The exterior capsule is too dim, set against distant cloudy sky even at sea level. Chutes and lines, entry effects, floats, near water, splash, ship, small craft, swimmer and crew transfer need visible treatment. The simulated operations are ahead of the exterior.

### Browser

Build both pilots and prepare the web data per [README](../README.md), then use these commands. The preview is a separate process.

```sh
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/bounded-flight
npm --prefix web run build
npm --prefix web run preview -- --port 4175
```

```sh
node --experimental-strip-types web/test/return-controls.mjs artifacts/bounded-flight/native/flight.json
export BASE=http://127.0.0.1:4175
cd web
ART=../artifacts/return/web node test/return.mjs
node test/attitude.mjs
node test/radio.mjs
node test/systems.mjs
```

[Chrome test](../web/test/return.mjs) in headless, muted manual-clock mode. Each advance runs the actual WASM worker. The screen drives the orders. It checks the title, six field labels, action availability, locked inputs, pause, confirmation, dial changes, final position and velocity and the receipt event sequence. The browser uses two extra role changes in this route. Its full command history differs from Unreal. The resume cases start with an ordinary exported recording in a fresh browser context, use the visible Resume button and check the entire initial state and event prefix. This does not exercise a built-in phase picker.

| Viewport | Renderer | Start | Result |
| --- | --- | --- | --- |
| 1280 × 720 | WebGPU | Title | Recovered and report opened |
| 1024 × 576 | WebGL 2 Low | Entry | Recovered and report opened |
| 393 × 852 | WebGPU Low | Afloat | Recovered by touch |
| 320 × 568 | WebGL 2 Low | Orbit | Estimate, pause, confirmation and cancellation by touch |
| 812 × 375 | WebGL 2 Low | Recovered | Log opened by touch |

All five passed. Local captures and observation lists are in `artifacts/return/web`. The small monitor found a dark-on-blue touch state at 1.99:1. Scoped hover to pointers that actually hover. Reran with at least 4.5:1 computed button contrast, 44 CSS pixel targets, focus containment and overflow checks. This test covers the shown return controls. No physical low-end performance or screen reader conclusion follows.

### Radio and sight checks

The [radio route](../tests/radio_console.py) passed 121 points and 72 events in Unreal High and Low. The [pointing route](../tests/attitude_console.py) passed 134 and 65 in High. See `artifacts/ue/offscreen/{attitude,radio}-*`. Inspected held versus fresh time stamps, the right window, light and dark and the stored observation. The coast near the desktop sight is visibly stepped. These earlier checks precede the report revision.

The browser ran eight radio and six sight views each at 1280, 1024, 393 and 320 px. Keyboard, touch, locked input, interrupted delivery and exposure, power and manual trim passed. The first sight test wrongly counted the desktop's hidden mobile jump bar and the clipped scroll contents. It now asserts the bar breakpoint, tests the entire opaque scrolling obstruction, and taps a locked control at its verified screen centre. A real one-pixel overflow in the 320 px orbital header enlarged the layout viewport to 321 × 570 above a 320 × 568 canvas. Corrected competing CSS selectors. The sight centre now passes both viewport and optical-axis checks. Local logs are under `artifacts/verify/web-*.log` and captures in `artifacts/{attitude,radio}/web/`.

Reran the four WebAssembly cabin-system routes after the header correction. CO₂ rose to 689.92 Pa and cleared at 248.92 Pa on all four. Both Chrome render backends passed.

The browser build still reports the known 924.36 kB shared rendering chunk. Late loads replay from launch. Replay cost, new saves on an installed user profile, audible output, adverse recovery visuals, alternate platforms and repackaging this revision remain open.
