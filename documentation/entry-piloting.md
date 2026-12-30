# Fly the capsule home

Start the [entry practice](http://127.0.0.1:4362/flight.html?practice=entry) and press **Enter**, or use **P → 2 → Enter** from the home screen. For [Web-26b](web-26-return.md) restart from main with `python3 .local/crew-loop/artifacts/verify/launch26b-01/Sitara-Web-26b-Return/serve_web.py --no-open --port 4362`. For the [development version](http://127.0.0.1:4185/flight.html?practice=entry), run `npm --prefix .local/crew-loop/web run dev -- --port 4185` from the main checkout. The Web-25 archive predates these controls.

At 120 km look for the [moonlit](../research/moon.md) edge of the heat shield against the lights below. Exposure adjusts as the glow intensifies. Press **U** for a clear view and again to restore the instruments. Watch the requested angle and amber needle as the capsule starts to glow. The six readings on the left come directly from the pilot. Altitude is above the reference sphere. Air speed is relative to the wind. Vertical speed is radial. The load excludes gravity. The last two readings show heat flux and the remaining heat budget as a percentage of nominal capacity.

- Tap **Q** or **A** to bank 15° left. **E** or **D** banks 15° right. **R** requests level. You can use the three on-screen buttons or flick the left stick once per step and press the primary controller button to level.
- The white diamond marks the request. The arrow follows the measured angle. The jets need time and propellant to move it. The first change returns the clock to 1×. Use **2** to request 10× and **1** to slow down. Critical events can cap the effective rate.
- Try three taps left. Wait about 150 simulated seconds until you see **Entry blackout**. **F2** opens photo mode. **F3** records video. **F5** saves your flight. **R** returns lift toward vertical. Do it early enough to make a difference.
- New bank requests close at 35 km or sooner if the capsule loses power, propellant or shield pointing. The descent sequence continues. **N** opens Return and recovery for a finer 5° step, backup options and recovery tasks as they become available.
- Hold the bank until splashdown. Choose **Rewind entry → Branch → Fly from here** to try leveling. For a different starting point, **F8** opens the full replay.

This is a fictional control scheme for a simulated rehearsal. [Evidence and estimates](../research/return.md#steering-the-entry) explain how the signed angle changes lift. The two flights below have the same saved history through T+70:41:35.5. Distances use first water contact and the model's reference sphere, measured from the planned 14.5° N, 72° E target.

| Action at blackout | First water contact | Miss | Peak load |
| --- | --- | ---: | ---: |
| Keep 45° left | 15.961° N, 69.876° E | 280 km | 3.59 g |
| Request level | 14.672° N, 71.949° E | 20 km | 3.21 g |

## From the cockpit

[Fly the approach](http://127.0.0.1:4185/flight.html?practice=entry) or [use Low graphics](http://127.0.0.1:4185/flight.html?practice=entry&backend=gl&quality=low). From the main checkout start `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Enter → X**. From the title use **P → 2 → Enter → X**.

1. Seat 01 opens on Entry. Choose **LEFT** three times, or press **Q** three times. The white diamond moves to 45° left. The amber arrow follows the capsule. On the left, the requested angle is white and measured bank is amber.
2. **2** requests 10×. At blackout read **HOLD** for the predicted miss if you keep this bank. Read **LEVEL** for the alternative if you level now. The target radius is 150 km in this exercise. **F5** saves the moment.
3. Press **LEVEL** or **R**. The marker returns to vertical immediately. Watch the angle move back over time. Compare the heat flux and shield remaining below the dial with altitude and load above. The controls close at 35 km in a healthy flight.
4. Choose **F6** after splashdown. To try again, open **F8**, seek to your decision and choose **Branch → Fly from here**. The cockpit remains selected if you opened replay from your seat. During replay the readout indicates when a landing forecast is unavailable.

**8** alternates between Entry and Data. **Shift+Q** changes seats. Each station remembers its setting for this flight. The screen retains the actual measurements when the overlays are hidden. Use **U** to hide them, **F2** to pause for a still or **F3** to record a live manoeuvre. **X** returns to the exterior view. Steering works from either view. The button labels and controls are a game reconstruction. They do not document a flight-qualified procedure.

## Hold or level

The solid dot predicts contact with your current bank request. The white ring shows the alternative if you request level **now**. North is up. The sea target is the centre of the green circle. A distant miss scales down the circle and both markers together. Compare the two miss distances and watch how late in the descent the second option stops making much difference.

In the nominal exercise, bank 45° left at the start and look for **Outside 150 km zone**. At T+70:41:35 the simulation predicts about 281 km for holding and 21 km for leveling. The observed contacts above differ slightly. The compact display keeps the distances and an In or Out label. A dash means no usable prediction. An unscheduled pass can predict a surface without a recovery target. A land or coastal return needs separate review.

The original deorbit plan remains in Return and recovery. Its pre-burn prediction assumes lift up. The new estimate can move even during blackout because the pilot computes it locally. Radio contact and ship reports remain independent.

## Read the result and try again

At first contact the marker stops moving. **Miss** measures the distance from that point to the centre of the planned zone. **Contact** gives the closing speed perpendicular to the moving surface. **Entry peak** is the highest load during entry. The capsule can drift while these three numbers stay put. **N** opens the recovery controls.

**Rewind entry** opens replay at the interface and finishes a running video. To keep your flight unchanged, leave replay with **F8**. To fly a new approach choose **Branch → Fly from here**. Bank requests already accepted on that tick carry over. In this exercise the three taps left still count. Wait for blackout and press **R**. Compare the second landing with the first in **F6 → Return to original branch**.

The plot only appears for an assigned target. An inland arrival can end the flight without a recovery. A hard splashdown reports the impact limit. A heat shield breach can end the flight before contact, so there is no impact speed to show. To change a return burn, use the log to rewind to a time before the burn.

## Flight log

After first contact press **F6** or choose **Flight log**. The short **Miss** reading on the live panel and the marker still refer to the target. The log gives more detail.

| Reading | Reference |
| --- | --- |
| From zone centre | Surface distance to the centre of the recovery zone assigned to this burn. An unplanned burn can have no assigned zone. |
| From burn forecast | Surface distance to the predicted impact point at return ignition. Steering later can take you far from that estimate. |
| Arrival vs forecast | The first contact time compared with the same prediction. The starting time is the actual ignition tick. |
| Contact latitude, longitude and MET | The first surface hit in rotating coordinates and the elapsed time since release. These stay fixed as the capsule drifts. |

Both distances use the flight model's sphere. Extra digits help compare two runs. Real uncertainty is much larger. The [in-flight estimate](#hold-or-level) updates during entry. The log keeps the original prediction so the effect of steering is clear. The recovery team sees its own instruments during the search. After all three crew are aboard, the report shows first contact again.

In entry practice the 45° left bank held to the end landed 280.116 km from zone centre, 275.633 km from forecast and 61.53 s early. Returning to level 150 simulated seconds after entry changed these to 19.952 km, 11.031 km and 0.07 s early. In both runs the target radius was 150 km. Your timing can change the result. See [career](career.md) for two flights without the bank.

## Listen during blackout

Press **1** to return to normal speed as you approach 80 km. In Chase, air begins to rush past the virtual microphone. Use **X** to hear the cabin, then **X** again to follow the capsule. **F7 → Airborne** adjusts the exterior rush. During fast-forward and in a vacuum the exterior has no continuous sound from this effect. **F3** records the game mix and a clean view. Set **1** before recording to keep the sound running. The [pressure response](../research/acoustics.md#entry-chase-microphone) is a reconstruction. Its level does not represent a measured decibel value.

## Verify

Run `python3 tools/quiet.py --check`, forecast space for captures and start the preview. In `web` use `node --experimental-strip-types test/entry-input.mjs` for the phase link, standard controller API, letter reassignment, letters off, replay, branch and save. This check drives the same WebAssembly pilot as the game. Only the input port is emulated.

Use `test/entry-pilot.mjs` for live left and right bank, the force vector, closeout, pause, photo return and six instrument readings. Use `test/entry-frame.mjs` for 36 independent envelope projections through parachute opening and splashdown. Both use the same Node command. Set `BASE` for another server and `ART` for separate proof directories. The two tests project 48 samples on each of four capsule rings at the measured attitude. The constraint covers the hull in the default live view. Hot gas can extend beyond it. An intentional zoom can fill the screen.

Run `node --experimental-strip-types test/entry-audio.mjs` to change between the moving exterior, fixed cameras, cabin, window and map at one tick. For a real-clock 1280×720 take run `ONLY=gl node --experimental-strip-types test/entry-record.mjs` and repeat with `ONLY=gpu` and a fresh `ART` directory. Both take FFmpeg and FFprobe on PATH. The check decodes the real-time stereo samples, checks for silence in accelerated time and measures packet gaps. System playback stays muted.

With `FLIGHT` pointing at the native directory from the [mission comparison](deck-performance.md#reproduce) use `node --experimental-strip-types test/contact-result.mjs` and `node --experimental-strip-types test/return.mjs` in the web directory. These check a missing or stale forecast, pre-contact state, search visibility, first contact and recovery. Use `node --experimental-strip-types test/entry-contact.mjs` to fly both approaches. A separate haversine calculation checks each distance. See `artifacts/verify/target04-compare.jpg`, `target04-entry`, `target04-return` and `target03-unit.log` for the browser results.

## Prediction checks

`python3 tests/entry_aim.py --peer` from the crew checkout exercises the native and Node WebAssembly pilots. Use `--brief` for the preflight check. The longer test flies the two directions, level, reversals and a late 180° request against actual contact, compares with an independent haversine distance, checks closeout and reads the save before and after each query. `build/native/descent variants` also varies wind and density together. This is an internal consistency check for the fictional model.

- aim01-red exposed a missing pilot query. aim03 used a constant slew rate. A late 150° reversal missed first contact by 9.89 km. A one-axis pulse approximation improved one reversal and worsened another to 11.13 km in aim05. aim07 failed against the tighter 3 km budget. aim08 coupled the real turn to the forecast, reducing the two reversal errors to 0.48 and 0.28 km.
- aim09 and aim12 revealed that a second late reversal could run out of projection time before the roll had settled. aim13-red captured the failure. aim14 passed after allowing the equivalent of two nominal half turns. aim27-red showed that a 5% shield could give a false arrival. aim28-weather checks both a forecastable 90% case and the 5% breach, power loss, cover fault and out-of-bounds bank. The three wind and density cases reported 790, 503 and 753 m error.
- aim11-red exposed the absent display. aim16–21 covered spacing, ring geometry, maximum cache age, branch changes, disabled letters, no stale preview on replay or after splashdown, and a new estimate on restore. The last seven-viewport check and 36 projection samples are in `artifacts/verify/aim21-*`. Minimum tested clearance was 7 px at entry and 5 px over the rig sequence. All browser checks used unattended, muted Chrome with the graphics backends identified in each test.

Run `node --experimental-strip-types test/entry-contact.mjs` to compare the prediction with two actual contacts, check the screen space around the capsule and return to the original branch. With the native pilot built, run `node test/entry-outcomes.mjs` for inland, high-speed and shield failures. `ONLY=gl node test/entry-contact-record.mjs` and `ONLY=gpu node test/entry-contact-record.mjs` film the last three seconds of descent through flotation and save the clip on rewind. They require Python, FFmpeg and FFprobe.

### Verify the recorded frames

The [live capture](piloting.md#photos-and-video) test can compare the raw stream and indexed WebM with `TRACE=1`. From web, use `ONLY=gl DROP_PICTURES=1 TRACE=1 node test/entry-contact-record.mjs` in the development preview to deliberately withhold picture requests for one second. The simulator continues flying and audio continues recording. The test requires both the measured gap and an on-screen warning, then compares every packet hash and timestamp before and after indexing. Rerun without the fault to check a complete recording.

The test uses the [W3C canvas capture model](https://www.w3.org/TR/mediacapture-fromelement/#html-canvas-element-media-capture-extensions). On resume the game waits for the first draw and, where the WebGPU device is exposed, [the submitted queue](https://www.w3.org/TR/webgpu/#dom-gpuqueue-onsubmittedworkdone) before releasing the simulation clock. This check only runs at load. It cannot ensure that the encoder will deliver every frame.

`node --experimental-strip-types test/clip-timing.mjs` checks the timing thresholds independently. Pass `late=PATH` for the archived touch15-gpu case and `ok=PATH` for a complete live take. The Chromium VP8/Opus path reports a start or track-end discrepancy over 150 ms, audio gaps over 150 ms, missing picture intervals over 250 ms and an overall shortfall over 250 ms. The picture gap calculation allows one nominal 30 fps frame interval. These are recording diagnostics. They do not change playback, edit samples, repair missing content or replace the stricter release checks.

## Entry screen checks · 30 December 2026 UTC

In the crew checkout check both quiet files and forecast the work from main with the movie folder included. Use the matching native pilot, WebAssembly client, generated flight data and local server. From `web` use a fresh proof directory for each run.

```sh
export BASE=http://127.0.0.1:4185
node --experimental-strip-types test/entry-cue.mjs
ART=../artifacts/seat-test node --experimental-strip-types test/bezel-entry.mjs
SEAT=1 ART=../artifacts/seat-branch node --experimental-strip-types test/entry-input.mjs
ART=../artifacts/seat-live node --experimental-strip-types test/bezel-entry-live.mjs
ART=../artifacts/seat-gl node --experimental-strip-types test/entry-seat-layout.mjs
ENGINE=gpu ART=../artifacts/seat-gpu node --experimental-strip-types test/entry-seat-layout.mjs
```

Evidence below is under `artifacts/verify` in that checkout.

- `bank33-01` saw an inert row on the old instrument. Compare `bank33-03-before` with `bank33-12-entry` at ticks 5088110 and 5091110. High and Low show the flight page changing to bank guidance. The old 320 × 568 caption obscured the upper readings. In landscape the old procedure panel covered the screen. Compare `bank33-14-comparison.jpg` and `bank33-14-low.jpg`.
- The first blackout sweep found 24 obstructed layouts in 78. Two remained after moving the captions. A separate 768 × 1024 start found an event over the return button. `bank33-11-entry-seat-layout` and `bank33-11-gpu` checked both times, both pages, both graphics paths and 39 sizes from 320 × 568 through 2560 × 1080. The projected display cleared the sampled panels, the targets met 44 CSS pixels and all nine hit tests per switch passed. The full nine-viewport flight also exercised the keys, seat change, pause, switching outside and returning from a photo.
- `bank33-10-seat` and `bank33-10-entry-input` made the same turns from inside and outside. The seated flight used a remapped key, saved at tick 5091110, flew on, sought back and branched. **Enter** on the focused **LEVEL** key changed the landing. The original branch and the saved flight were restored. Both routes also checked disabled letter keys and standard gamepad events. Physical hardware remains untested.
- `bank33-12-native` recorded the same 19,951.52 m contact as the two desktop browser runs. At 450 seconds after interface, the corrected approach still allowed steering at 38,345 m. By 475 seconds, steering had closed at 33,857 m. Checking the altitude matters since the time to cross 35 km depends on the bank.
- `bank33-11-bezel-entry-live` and `bank33-13-bezel-entry-live` recorded the freely running game after a simulated jump to blackout. Inspected the decoded frames at 0.4 and 3.9 seconds of all three VP8 clips. The instrument remained visible and the HUD was absent. The amber reading fell from 44.7° to about 40.3° while the diamond indicated zero. The 1280 × 720 WebGL, 1440 × 900 WebGPU and 320 × 568 WebGL captures ran 4.59, 5.07 and 4.59 seconds. `bank33-14-audio` decoded both stereo channels from Opus. The quietest measured channel exceeded 0.006 RMS across the two windows. Median and 95th percentile animation intervals during the sampled 3.3 seconds were 16.7 and at most 16.8 ms. Other checks ran concurrently. These measure this Mac's display cadence only.
- The worker projects both possible trajectories in copies of the core. It can reuse a forecast for less than two simulated seconds if the command and event history are unchanged. The client also rejects a stale tick, the wrong run, branch, model, event count or demand and a same-tick attitude mismatch. Actual bank, load, heat flux and reserve use the current snapshot. Replay keeps the historical measurements without making a live prediction. For background see [entry steering](../research/return.md#steering-the-entry).
