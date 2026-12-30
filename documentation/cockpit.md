# Fly from the cockpit

[Quick launch](http://127.0.0.1:4185/flight.html) · [Board from the access arm](http://127.0.0.1:4185/flight.html?arm=1) · [Low WebGL](http://127.0.0.1:4185/flight.html?arm=1&backend=gl&quality=low)

From the main checkout run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Web-30 Drift predates these keys.

## First flight

Press **F** at the title, then **X**. If you want more time to look around, press **H** during the last five seconds. The amber key **RESUME** continues the count. Use the lit keys below your instrument by mouse, tap or Tab and Enter. Each legend tells you what a press will do. The current control setting appears beside the stick.

| Key in the cabin | Action | Other control |
| --- | --- | --- |
| ASSIST, DIRECT, AUTO | Take assisted control, switch to direct or give control back to guidance | R |
| MAN SEP, AUTO SEP | Take over staging or return staging to the automatic sequence | V |
| STAGE, IGNITE | Release the spent boosters or core, or ignite C32-G once permitted | Enter or the named stage control |
| STEER, FREE | Hold the current attitude in orbit or release it | R |

Begin with gentle inputs after ignition. Use **W** to pitch forward. Release the key and watch the nose respond. **A/D** turn across the track. **Q/E** roll while piloting. With **MAN SEP** selected, wait for **STAGE** at booster burnout, around T+136 s in the nominal rehearsal. Watch the change on the vehicle display or press **Y** to ride a booster. See [the flight guide](piloting.md) for the next releases, orbital manoeuvres and return.

## Fly the reference

Seat 01 opens on guidance while the launch vehicle accepts steering. The cyan circle marks nominal elevation. The pilot's command is a white diamond. Amber wings show where the nose is pointing. Try **W + A** briefly and release. In assisted mode the diamond returns towards the circle while the wings continue to follow the rocket. The pitch and yaw columns give angles in degrees. A filled diamond or a dot at the centre of the wings means that direction exceeds the 7° scale. Read the numbers for the full excursion.

Use **8** or **DATA** to see altitude, inertial speed and climb again. **GUIDE** brings back the steering display. Every crew member can use either page. Page choices stay with each seat during this session. A fresh launch or a save loaded after restarting uses the initial pages. These display choices do not change the saved flight. **Shift+Q** changes seats while piloting. **Q** still rolls left or increases the left bank in entry. If you remap that key, Shift uses the new letter too.

Try **MAN SEP** after ignition. Look for **HS200 READY** around T+136 and press **STAGE**. Wait for **L110 READY**, release the core, then wait for **C32 READY** and press **IGNITE**. Do not rely on a clock alone. The keys depend on the actual cutoff and clearance state. The right panel handles engine cutoff. Automatic cutoff and orbital insertion were used for the test below.

## Fly the full count

1. Choose **Begin mission** on the access arm. Hold **W** until you reach the hatch, release, then press **O**. Wait for the covers to open and press **F**. The keys become available after the turn into the seat.
2. **BELT** secures the selected restraint. **UNBELT** releases it. **SEAL** closes both covers. During travel the hatch key goes dark. **OPEN** reopens both before the poll. **B** and **O** still work. Select a different crew member with **Next seat**. The crew take care of their own restraints unless you intervene.
3. When every belt is secure and the covers have latched, use **READY**. **COUNT** starts the automatic count. **HOLD** stops countdown and arm motion. The station clock continues. Press **K** to check the same hold from mission control.
4. Try **Crew systems → No go** during countdown. Return to the seat with **K**. **CHECK** sends a reply. The ground operator must receive and review the reply, call a fresh poll and release the hold. The cockpit cannot override the veto.

**F5** saves your flight. **F8** opens review. **F2** freezes the scene for a still. **F3** records while you fly. The video includes the physical instruments and game audio when enabled. Keyboard hints and clickable outlines stay on the playing screen. Use **U** to hide the overlays or **Home** to centre the view. The original buttons and keyboard commands remain available when the panel is hard to reach.

## What is modelled

The three clocks and instrument panels use the active simulation snapshot. The numbers on the restraint row are seat IDs. The underline changes with each corresponding bit of `access.restraints`. Only the selected bank has live key outlines. The [source comparison](../research/cabin.md#instrument-controls--30-december-2026-utc) distinguishes the modeled switch positions from actual hardware. The game does not claim to reproduce operational procedures.

Each target follows the front of a modeled cap through the actual camera projection. Dragging off and returning cancels the press. The input path checks the current crew member, key action and mode again at activation. It delegates to the existing flight controls. Paused, replay, ingress, hatch-facing, floating, photo and unpowered views cannot issue an order from a key. The compact portrait view reserves space for the stick and stage controls without moving the eye. If the caps project too close together, use the standard controls. Off-axis viewing and extreme zoom can still obscure the keys. The hand and plastic caps do not move with a press.

## Verification · 30 December 2026 UTC

Run from the active checkout after checking quiet hours in both trees and forecasting storage from main. Use a fresh location under `artifacts/verify` for each run. The examples assume the server above, local Chrome and FFmpeg.

```sh
cd web
node_modules/.bin/tsc --noEmit
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/cabin-input node --experimental-strip-types test/bezel.mjs
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/cabin-modes node --experimental-strip-types test/bezel-modes.mjs
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/cabin-movie node --experimental-strip-types test/bezel-live.mjs
```

- `keys02-red` failed before the keys existed. At 40 ticks after boarding, seat 02 has already fastened its belt. The expected mask is 2 before the player action and 3 after. `keys05` detected an accidental press when a drag left and returned. Pointer capture now retains that motion. `keys06` first passed on WebGL and exposed the first WebGPU tracking pause.
- With `TRACE=1`, the diagnostic allows longer input waits and reports independent pipeline counts and timings. `keys07` measured 52 new desktop pipelines on the first switch from seat to tracker. The following return click waited 9,184 ms. The 393 × 852 run took 10,897 ms. `keys09` queued 52 of 52 and 48 of 50 asynchronously. Opening and preparing took 881 and 632 ms in the instrumented steps. The following clicks took 37 and 39 ms. Shader cache state can differ. These measurements come from separate browser runs on one Mac.
- `keys08-diagnostic` and `keys09` caught a covered legend on hold and a covered switch at 360 × 740. Inspect `keys09-bezel/touch-flight-360.jpg` against `keys10-bezel/touch-flight-360.jpg`. With the original eight-second input limit, `keys10` passed all three routes, including checks at nine points on each visible target in the sampled views. The same flight continued through a cockpit hold, a received crew veto, a reply, review, repoll, manual control, stick release and actual booster separation. `keys11` repeated the existing crew desk and hatch tests. One WebGL run skipped one intermediate display tick. WebGPU showed every tick of the turn.
- `keys12` and `keys13` restored the held flight at tick 1132, saved a PNG, matched state and optics on return, sought to tick 1116 during review and returned to the same flight. The orbital practice run exercised STEER, FREE and the interlock during unbuckling. Compare `keys14-review.jpg`.
- `keys15` showed that starting a movie hid RESUME. In `keys16` the first press resumed the same held count during a live take. All three flights selected direct control and released the stick. FFprobe read 199 VP8 frames and 110 stereo Opus packets per take. Compare `keys17-monitor.jpg` and the decoded portrait frame in `keys16-bezel-live/touch-last.jpg`. No claim for other codecs, devices, precise sync, long takes or a first station change while filming.

### Guidance and staging checks

Use the same web commands with `test/bezel-guide.mjs`, `test/seat-binding.mjs` and `test/flight-cues.mjs`. The browser check observes canvas calls in the isolated test page and compares the actual writing and translations with worker reads before inspecting gameplay frames. [Source and projection details](../research/cabin.md#ascent-instrument--30-december-2026-utc).

- The old bank failed in `sight01-bezel-guide.log`. In `sight04-seat.log` the seat button still announced Q during roll. `cmdpanel05` caught a reversed expected sign in the new test. The core encodes positive roll as E minus Q. Kept the control mapping and tested both directions.
- In `cmdpanel06` and `cmdpanel07`, the pilot flew two opposing requests, changed modes and crew, and made three manual staging decisions. At T+1.45 a command of 88.2° pitch and −1.8° yaw had reached 89.879° and −0.124°. At T+3.45 the command was 91.8° and +1.8°. The measured nose was still at 89.837° and −0.167°. At T+5.25 the neutral command had returned to 90° and 0°. The actual values were 90.309° and 0.306°.
- In this run the boosters released at T+136.0, core clearance began at T+302.0, and C32 lit at T+304.0. The previous 50 ms ticks blocked the core and upper actions. At T+9304.1, the core reported a verified 388.963–410.520 km orbit over the qualification revolution. All three browser paths agreed. Compare `cmdpanel08-phases.jpg`.
- The new key edge checks failed in `cmdpanel09-touch`. Compare `cmdpanel07-bezel-guide/touch-ignition.jpg` with `cmdpanel10-touch/touch-ignition.jpg`. In portrait play the upper controls now use one six-button row above 349 pixels of width. The seat frame reserves the lower edge for pilot input. `cmdpanel10-touch` and `cmdpanel11-bezel-guide` passed 13 sampled steering states plus orbital review on WebGL, WebGPU and touch. These checks require reachable keys, a clear clock and targets at least 44 pixels for the visible pilot buttons. Shorter and wider aspect ratios remain to test.
- `cmdpanel11` repeated controls and live recording. Inspect the two decoded `*-6.jpg` frames in `cmdpanel11-bezel-live`. `cmdpanel13` restored a held save, compared still and review state, tested the guarded bus switch and saw every in-world key disappear on loss of power. The binding test remapped Q to J, checked Shift+J under roll and entry bank, then disabled the letter keys. `cmdpanel14-angles.log` exercised both dial scales, the wrap through ±180°, clamping and sign.
