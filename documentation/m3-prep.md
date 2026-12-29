# Suit room and Second Pad approach

This is an optional, fictional exercise before boarding. It uses the existing rehearsal and recorder. The original three-command flight start still works. Read [the evidence and limits](../research/preparation.md) before interpreting a pressure or a location.

## Commands

The shared pilot accepts the following at an idle Second Pad, with the covers sealed, the crew at the initial deck position and no boarding, yard or field operation underway. Enter the exercise with pilot command 57 to service 5 and value 0. The initial crew position remains the handover point. During the exercise use `prep.trip` for road and walking positions.

| Value | Effect |
| --- | --- |
| 1 | Put on the selected crew member's suit |
| 2 | Fit the glove rings, or reseat them after a leak |
| 3 | Run the seated pressure check |
| 4 | Connect the portable fan after a pass and full pressure relief |
| 5 | Depart once three fans are running, leave the van after the door opens, or take control on the deck |
| 6, 7 | Delegate the selected suit check or take it back |
| 8 | Stop an active fill and vent before retrying |
| 9 | Skip the exercise and use the ordinary pad entry without recording a pass |
| 10, 11 | Ask for a stop or continue the drive or walk |

Instructor command 58 to service 5 with a seat from 1 to 3 introduces a loose ring before testing. Crew selection remains command 13. Changing seats or going to a desk leaves unselected crew in the hands of the same timed procedure. No role can board or walk through the exercise. A pause stops both the crew and the clock. A transfer hold stops only local movement. The van decelerates and uses a separate door interlock. The guided walk returns to the existing 0, 4.25, 0 m access point before manual walking resumes. These are pilot protocol commands, not instructions for handling actual pressure equipment.

## Shared core verification · 29 December 2026

Run from the test checkout with the browser toolchain in README. Use both quiet-hour checks first. Configure the native and Wasm builds again when adding a target.

```sh
cmake --build build/native --parallel 3
cmake --build build/wasm --parallel 3
python3 tests/preparation.py build/native/pilot build/wasm/pilot.mjs
build/native/crew_trip
ctest --test-dir build/native --output-on-failure -j 2
python3 tools/check_kit.py
```

- Before the change command 57 failed. Initial square-root flow gave an independent time estimate of 25.3440 s for a 25 s leak sample. Replacing the outlet relation corrected the discrepancy. A separate exit-density and Mach quadrature now checks that case to 0.01 s. The healthy 0.10 to 0.35 atmosphere rise was 43.55 s versus 43.5919 s independently, inside one 50 ms tick.
- On `suit03` a stair test assumed the surface was below −7 m. It is exactly −7 m. The new check reads the configured ground datum and requires equality. A second initially failing assertion found that changing role left one unattended suit waiting. The active manual seat now exists only while the pilot is present and has control.
- `artifacts/verify/suit06-{native,trial,wasm,both}.log` records both builds and 115 paired states. Includes invalid commands without mutation, pause, leak, intervention, vent and retry, handoff, desk change, restore during the leak and drive, braking, guard against boarding, lift arrival and the original direct countdown.
- `artifacts/verify/suit05.log` records all 478 departure-to-kerb ticks with independent stop-and-resume branches. The calculated approach is 98.447 m with a peak lateral acceleration of 1.3985 m/s². Minimum sampled clearance for six outer points of the vehicle against road edges, apron edges and the near equipment stand was 1.1205 m. This does not check every triangle or the mirrors against every fitting. Motion along the walking path takes 63.25 s. The Python test samples once per second and first observes arrival at 64 s.
- `suit06-tests.log` passed 100/100 native tests. `suit06-kit.log` passed the starter guard. This checkpoint does not verify a graphical client, sound, moving bodies, crew animations, low-end hardware or the full release matrix.

## Browser controls

At the pad choose **Suit up** or press **A**. **Enter** performs the lit action. **Q** selects the next member, **D** gives the current seat to the team or takes it back. Use **O** to add a leak before starting the test. **H** vents the suit before a retry or asks the van and guide to stop or continue. All actions have pointer control. Skip returns to the normal pad flow and never awards a completed check. The original Board crew and Walk the pad options remain.

On a standard controller press the top button before boarding. In the exercise use the bottom button for the checklist, the left button to change seats, the top button to delegate or take over, and the right button for an interruption. Remapping changes these positions.

Prepared pilots and web data were rebuilt and verified with `python3 tools/web_data.py` and `python3 tools/web_inputs.py` in `artifacts/verify/suit10-*.log`. Repeat from `web` against a fresh dev server or extraction. First check both quiet markers in the test worktree. Browser tests run headless with muted output.

```sh
node_modules/.bin/tsc --noEmit
export BASE=http://127.0.0.1:4185
for suite in preparation keyboard-route controller walk ingress
do
  ART=../artifacts/verify/crew-$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
```

- `suit08` initially failed at the missing pad choice. `suit13` caught the event label across the phone tray at 320 × 568. `suit14` found a pre-existing wind caption over the walk controls after the handoff. `suit15` found a displaced caption in landscape. The portrait captions now sit inside the task and the wide view leaves a lane between panels. Review `suit14-debug.jpg`, `suit14/small-lift.png` and `suit16-compact.jpg`.
- `suit16` passed 15 WebGPU 1440 × 900 views and 12 Low WebGL 2 views each on 320 × 568 and 740 × 360. `suit18` passed 15 Low WebGL 2 views at 1280 × 720 and 12 at 393 × 852 with touch. The last two include crew delegation, a visit to crew systems, a seek in review, skip and restarting the exercise. Both desktop paths ran a leak and manual vent and retry. All five drove from the starter to walk control on the deck.
- `s18-{keyboard-route,walk,ingress,controller}.log` cover the original walk, key changes and seat actions through orbit. Expanded `suit19.log` ran a controller-only nominal exercise including stopping on the road, in WebGPU and Low WebGL 2. It uses an emulated standard pad. The physical controller and real phones remain untested.
- This controls pass used the pad view during the exercise. The room was added below.

## Fitting room

Begin mission → Suit up. Use C or the footer selector to see the pressure gauge, side of the chair and a wider view. Q cycles subjects. The scene uses the original three heads and articulated garments. The body starts seated with the lower garment already on. Donning the upper layer is represented by a privacy screen and a clothing change. Visor motion, seal and gauge state follow the recorder. The mechanical pointer sweeps from −130 to +130 degrees around the 40 kPa scale. There are no imported people or reference images in the room.

- [Reference record](../research/preparation.md#seated-test-geometry). `suit20` initially failed in the High hose detailing call. The first successful export was `suit21`. `suit22-both.log` compared 115 paired states including room positions, joint rotations and the pressure pointer.
- `suit23-look.jpg` and `suit24-look.jpg` show the early Low and High builds. `suit25.log` confirmed the gap visible in the side view. Minimum helmet and seat separations in the sampled zones were +119.53 and −50.81 mm respectively. The first contour change passed High but left up to 16.77 mm air under a Low heel. Raising the foot trays 13 mm passed both tiers in `suit29-dims.log`. All six headrest cuts were within 3.31 mm, hips within 7.04 mm, boots within 3.78 mm. Negative values indicate cushion overlap. This samples vertical sections every 5 mm in four planes and does not rule out intersection elsewhere.
- `suit28-before.jpg` and `suit30-look.jpg` show the first and corrected privacy corner, support and gauge lettering. The earlier raised-visor capture was still venting. The revised test requires portable state on all seats. `suit30-{front-match.jpg,fit.log,inputs.log,ts.log}` record a lateral comparison and asset and type checks. The initial side view remains too low at the heel and lacks the raised upper arms in G135.
- Regenerate with `python3 tools/assets.py` after preparing the authoring requirements in README. For just the crew assets, use Blender in background factory mode with `--python-exit-code 1 --python blender/rescue.py -- build/assets`. Follow the shared pilot commands above. Run `python3 tests/suit_room.py build/assets` and `python3 tests/fitting_contacts.py build/native/pilot build/assets`. Refresh the client packs before running `preparation` and `fit-reference` as above. `artifacts/verify/suit30/{gpu,gl}.json` and adjacent images contain actual views and states.
- At this checkpoint the staged room is a browser feature. External pad sound is suppressed during its indoor view. Indoor ventilation, the travel scene, desktop operation and an extracted build remain to be verified.
- `suit31.log` passed 20 High WebGPU and 20 Low WebGL 2 desktop states, plus 16 each in three touch layouts. Every visible room part was compared to its simulated transform. The reported physical viewer and display-hardware qualification are still open.

## Moving shoulders and contact checks

The room now uses shoulder and elbow sockets on both arms of all three suits. The lower hand starts on opposite sides for different seats. A two-second arc driven by fixed simulation ticks clears the knees. Stopping a charge returns the hands over the same arc. Seated extraction retains the original cuff, wrist and shoulder centre locations. The instructor can stop a test while it is in progress. This is an estimated demonstration of posture and movement, with no effect on pressure or score.

- [Reference picks and remaining differences](../research/preparation.md#fit-from-the-near-side). Check the first seat with U to hide the controls and C twice to reach Side. The reference camera is fixed only for this comparison. The HUD adapts to the space around the actual controls. `suit37` failed at 320 × 568 with the head centre at (−20.51,55.68). `suit38-portrait.jpg` records the corrected framing. `suit45-progress.jpg` compares earlier and revised renders.
- Rebuild the two pilots and the recovery GLBs. Run `python3 tests/preparation.py build/native/pilot build/wasm/pilot.mjs` and `ctest --test-dir build/native -j 2 --output-on-failure`. `suit44-both.log` compared 115 states. `suit49-both.log` raised this to 125 with a stop halfway through the lift and an exact restore check on the return. `suit44-tests.log` passed 100 of 100.
- Run `python3 tests/room_gloves.py build/native/pilot build/assets`. The first High sweep measured 62.129 mm of intrusion at tick 960. The revised arc left 12.568 mm on the third right glove. The tailored rest angles then passed 258 samples per tier at minimum clearances of +0.807 and +5.323 mm. The sweep includes the glove check, charge, stop and relief. `suit42.log`, `suit43-hands.log` and `suit44-hands.log` record this sequence. The rays are normal to the lap. These are discrete garment checks. They do not cover material deformation or every possible contact.
- With the same two arguments run `tests/fitting_contacts.py`, `tests/visor_fit.py`, `tests/glove_fit.py`, `tests/crew_fit.py` and `tests/deck_fit.py`. Run `tests/suit_motion.py` with the two pilots. See `suit44-dims.log` for the revised frame and `suit36-*.log` for all six egress orders and the unchanged rescue poses. The worst pad overlap on the stand was 8.84 mm. All orders cleared the hatch and deck. No mismatched seated sockets were found.
- Repeat the browser commands above with `test/fit-reference.mjs`, `test/preparation.mjs` and `test/rescue.mjs`. `suit45-ref` includes eleven comparisons per tier, `suit45-ui` includes 88 rendered states across five layouts with projection checks on the dial, heads and boots. `suit40-rescue` exercised 45 views and 21 commands per layout across four layouts including 320 × 568. The later changes to the charge pose affect room states only.
- Run `python3 tools/desktop_data.py` and `python3 tests/desktop_data.py`. See `suit45-{export,mac}.log`. The native asset reader found 789 and 672 recovery sections with 55 sockets in each tier. This is a data test. Interactive room operation in Unreal is still pending.
- `python3 tools/desktop.py --mute --build` succeeded (`suit46-ue.log`). Run `python3 tools/desktop.py --mute --offscreen --rescue-test --proof-label suit47`, then change the label to `suit48` and add `--low --size 1024x576`. Use new labels on repeat. Both compared 45 actual views and actor positions with the pilot. Inspected frames 36, 39 and 44 during the transfer and after all three were seated in `artifacts/ue/offscreen/rescue/suit47` and `rescue-low-1024x576/suit48`.

## Shuttle

Use the current development server. Choose **Begin mission → Suit up**. D delegates. Once all three suits are ready, **Join the van** (Enter) starts the last 98.447 m. Use C or the camera selector to switch between the front quarter, forward passenger view, crew, following view and the two side views. Use H to request a stop and again to resume. Watch the brake lamps from Follow. After braking at the apron, watch the door move outwards then back. **Leave van** starts the guided walk. The first-person camera follows the route on the way to the lift. **Skip to pad** remains available.

### Evidence from 29 December

- [Shuttle source record](../research/preparation.md#shuttle-measurements). In the ignored `artifacts/verify` directory inspect `road13-gpu-match.jpg` and `road24-gpu-opening-match.jpg`. The first long lens hit a tree. The revised view makes the full comparison on the open leg then shortens the range on the bend. `road15-turn.jpg` checks the exposed view on both renderers. `road22-bonnet.jpg` shows the hood before and after recessing the dashboard. The first part protruded by up to 102 mm relative to the outer chord.
- Rebuild native and WASM pilots. Run `python3 tests/preparation.py build/native/pilot build/wasm/pilot.mjs` and repeat with `tests/van_motion.py`. `road05` first lacked a vehicle, `road16` lacked the brake state. `road17-{both,motion}.log` passed 125 preparation states and an independent 115 approach states including 8 slider positions, wheelbase, track, spin, individual steering angles, seats, pressure checks, hold, release and exact restore.
- Run the assembly and recovery exports, then `python3 tests/van_mesh.py build/assets`. `road08` detected the oversize arch trim. The corrected `road22-audit.log` found length 5.458 m, body width 1.905 m, width across mirrors 2.255 m, height 2.670 m, floor 495 mm and four centred tyres in each GLB. `tests/van_fit.py build/native/pilot build/assets` measured a 32.6 mm intrusion into the inside of the front wheel well (`road10-fit.log`). The front housings now extend further inboard. `road22-fit.log` found at least 21.4 mm of inside clearance, 58.6 mm at the curved cover, 651 mm above the seated suits, 1.02 m of horizontal door clearance, boots within 3 mm of the mats and at most 12 mm of overlap at the cushions.
- `python3 tests/approach_pad.py build/native/pilot build/assets` initially confirmed a 20 mm road-to-apron gap. The new bay passed 964 tyre samples per tier (`road18.log` then `road19-tread.log`), with no surface gaps to two decimals in mm and no body-envelope warnings. This conservative sampled test does not model slip, tyre flattening or full suspension response.
- Rebuild web data, run `python3 tools/web_inputs.py`, then the TypeScript check. From web, run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/road-fresh node test/road.mjs`. Change the output path before each repeat. The early manual HUD toggle sometimes retained the old projection, 8.582° instead of 6.184°. The view now refreshes on toggle. `road23` and `road24` each passed 16 views per backend including the 33 moving parts, camera projection, lamp response, braking and disembarkation. `road20-show.jpg` is the lighting sheet. `road24-ui` captured 88 states with `test/preparation.mjs` across 5 layouts. High uses two headlamp sources and an overhead cabin light, Low one headlamp source. Both have the physical lamp faces. The beam pattern and driver are illustrative.
- The camera transfers directly from parked seats to the walking route. No individual step through the opening is yet animated. The earlier service geometry had no supporting flights, with a blocked view at `road15-ui/gpu-inside.png`. Stair and approach clearance, vehicle audio, native interactive prep, real touch and controller hardware tests and the next packaged build remain open at this checkpoint.

## Service stairs

After Leave van, a guide leads the player through the open front entrance and onto three flights over a 7 m rise. H stops or resumes your progress. Drag or use the arrow keys to turn and Home to recenter. At the deck, Enter hands over to normal walking. The clock continues during a guide stop. [The entrance and exposed stair](../research/preparation.md#service-stairs) are photo-informed. The path beneath the landing, timing and use by crew are estimates. This is a mean-grade first-person path. Individual animated foot contacts, the exit step, secondary upper branch and native first-person prep are still open.

Results on 29 December, in `artifacts/verify` in the test checkout.

- Run `python3 tests/service_stair.py build/native/pilot build/assets`. With the earlier GLBs, `stair03-red.log` reported 486 unsupported samples and a rail through the walk on each tier. Re-export with Blender in background using `blender/assembly.py -- build/assets`, run `tests/pad.py`, `tests/carrier_fit.py` and `tests/path_geometry.py` with build/assets. See `stair06` and `stair07`. All tower, pedestal, road, 15 body corridors and lift checks passed.
- The broad bounds of a sloped stringer intersected the landing. Use the triangle normal and all nine edge cross products after checking axis bounds. `stair08-sat.log` and `stair13-sat.log` show clear swept boxes every 25 ms, 634 poses, 1,266 foot rays per tier and an 89.06 mm peak difference from the mean slope. Tests account for leg clearance over the next tread. The 21 mm crossing seam has a separate limit between 15 and 25 mm. No simulated shoe contact forces are claimed.
- `stair10-result.log` failed with upward pitch into the wall. Rebuild and run `crew_trip`, both pilots, `tests/preparation.py build/native/pilot build/wasm/pilot.mjs`, then `tools/web_data.py` and `tools/web_inputs.py`. See `stair11` for 478 possible braking instants, 63.25 s traversal, direction and speed bounds, 125 paired samples. The tread view now leads turns and rises as the sky comes into view.
- From web run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/stair-new node test/stairs.mjs`. Compare `road15-ui`, `stair09-view`, `stair12-view` and `stair14-look`. Both backends passed 21 views, drag, arrow, Home, a 3 s guide hold and lift handover. At the first and exposed steps, 45 fixed-tick intervals after ten warm ups gave 16.7 ms median, 16.7–16.8 ms p95. Display-limited on this Mac. No physical low-end or standalone results inferred. `stair13` also passed all 88 responsive states, both sets of 16 road views, TypeScript, 964 tyre heights per tier and the offline kit check.

## Unreal preparation route

In a prepared Development editor game choose Begin mission. At the initial pad position use A to begin. Enter carries out the indicated task. Q selects the next suit. D delegates the checks or returns them to you. K switches to launch control and back. O sets a loose ring on the selected suit while a fault is still available. H stops a pressure test for venting, or asks the driver or guide to stop and continue. C cycles four room or six van cameras. Use the arrows and + or − for aim and zoom, Home to restore the lens and Tab to hide the instruments. Space pauses, 1–3 request the existing simulation rates and Backspace skips to the pad. Enter on the deck returns you to free walking. Boarding directly is still available at the original pad view.

The client consumes metres, quaternions, seats, individual instrument values, door, brake, wheel and guide states from the C++ pilot. A separate visual set uses an isolated origin. No distance or journey from the set to the start of the final approach is claimed. Gauge needles follow pressure in the shared poses. A local hinged lens follows each visor. Return to recovery restores its ship-specific material. During preparation the soft ceiling illumination and wall return replace exterior tower flooding only while indoors. The optics override resets on leaving the route. Lens 3 with the display hidden and seat 1 selected uses the G135 reference framing.

### Repeat the native check

Use a fresh proof label on every run. Check the outer storage forecast including Unreal. The commands below use the test tree after native assets, the archive and materials are current.

```sh
python3 tests/desktop_suites.py
python3 tools/desktop.py --mute --build
python3 tools/desktop.py --mute --offscreen --preparation-test --size 1280x720 --proof-label high01
python3 tools/desktop.py --mute --offscreen --preparation-test --low --size 1024x576 --proof-label low01
python3 tests/preparation_light.py artifacts/ue/offscreen/preparation/high01 artifacts/ue/offscreen/preparation-low-1024x576/low01
```

On 29 December 2026 UTC the initial unrecognised command is in `artifacts/verify/prepue01-before.log`. A shadowed camera field blocked the first compile. After renaming it, the High and Low baselines were prepue04 and prepue05. The 45 shots per run use real key events and integrate at 20 Hz between observations. For every rig pose, `tests/desktop_preparation.py` independently converts pilot coordinates and compares them with the rendered component transform. It also checks the hinge rotation and pivot offset, visibility set, lighting commands, seat selection, failed seal, hold, retry, delegation, transit, step height and deck handoff. The complete High and Low paths each checked 1,320 visible transforms. Shot checks use simulation steps rather than real-time frame pacing.

The original two-tier test failed. The unshadowed fill on Low illuminated an indoor wall and the closed curtain. In `prepue06-light-before.log` the largest central mean difference was 135.43 on an 8-bit scale. Repeating the test in prepue07 and prepue08 with the calibrated pad lamps isolated reduced the maximum across eight matched indoor frames to 5.58. At the van door the means were 138.39 and 138.66. See `prepue04-route.jpg`, `prepue05b-match.jpg` and `prepue08-correction.jpg` under artifacts/verify. The High and Low 132-view `--ground-test` checks in prepue09 and prepue10 each passed 74 camera poses, 2,616 components and the manual save check.

After the lighting review, the renderer now leaves active crew sections visible between frames. Build prepue11, repeats prepue12 and prepue13 and postchecks prepue14 passed. The new and earlier light-corrected versions match exactly for all 90 JSON reports. The largest per-channel mean absolute change was 0.012 of 255 across the matched frames. This is an image continuity check. It does not measure frame-rate improvement. See `prepue14-frames.log` and `prepue14-tone.log`. All 100 native tests, the starter check, the 11 desktop suite selections, their 55 conflict checks and the quiet-hour guards passed. The native lighting test requires Pillow.

After the new materials, repeat with `--rescue-test --proof-label prepue15` on High and `--rescue-test --low --size 1024x576 --proof-label prepue16` on Low. Each passed all 45 records against the native pilot. Against suit47 and suit48, 27 High and 29 Low frames have identical RGB pixels. The largest per-channel mean absolute errors were 0.00687 and 0.000089 of 255, respectively. See the prepue15 and prepue16 comparison logs and review sheets in artifacts/verify. These checks precede the individual leg pivots below.

This used the Mac editor with muted audio. Standalone packaging, physical Windows and controller runs, audible prompts, a continuous vehicle exit and daylight headlight switching remain open. The covered side of the stair, travel timings, van and suit hardware are estimates. The seated posture still needs work against the [photographic comparisons](../research/preparation.md#fit-from-the-near-side).

## Individual legs and fitted webbing

At the fitting station, start the delegated procedure with D. Use U to hide the roster and press C twice during charging for the side view. Restore U to follow the checklist. The released Web-11b package on 4202 predates the new geometry. In the development checkout the preview uses 4185. See [the independent side and foot-end checks](../research/preparation.md#independent-checks-of-the-seated-pose). Each astronaut now has six leg parts in place of three paired parts. The suit, van and ship use a common joint function. A knee's cloth follows the normalized midpoint of its two rotations. This leaves 42 moving parts on the van approach. The new bindings are an asset and presentation change. They do not change the mission state, event clock or stored checklist.

The support of each strap is calculated on the actual knee vertices in Blender. The heel pads and inclined foot plates sit against the fitted boots. The gloved forearms rise outside the knees. These are visual kinematics without strap tension, dynamic clothing, restraint forces or physical hose flow. Webbing is already mounted on the fixture. The trouser and sleeve approximations, unseen belt attachments and handle details remain inferred.

### Reproduction and failures

- Old fixed camera geometry failed `tests/fit_posture.py` in pose10. Its last landmark was 63.77 px below the top of the frame. The initial split-leg sweep sent a glove through the thigh by 42.668 mm in pose12. Pose14 passed the local lap check, but a front view showed a disappearing hand. A triangle check found jacket and harness intersections in pose15. The first flare still failed with 15.827 mm at tick 504 in pose18. The temporary angle search originally used component multiplication for quaternions. After correcting this and rechecking the pilot motion, pose21 left 12.36 mm High and 15.665 mm Low at the nearest measured glove-to-lap points across 2,304 hand and leg pairs per tier.
- Repeat the background recovery export from [the fitting room](#fitting-room). The original circular strap intersected the raised knee seam in pose22. The first routed line touched a Low sleeve in pose23. Moving it also exposed contact with a thigh in pose25. The measured corridor in pose26 and new elbow path passed pose27. Run Blender headlessly with `--background --factory-startup --threads 2 --python-exit-code 1 --python tests/fit_clearance.py -- build/native/pilot build/assets`. This uses the actual exported triangle faces and pilot transforms for 192 samples per tier, including each tick through closure and lift and the interrupted return. It checks selected cloth pairs, the knee restraints and the feed. No intersections in the tested pairs. It is a sampled geometry test.
- Run `python3 tests/fit_posture.py build/native/pilot build/assets` and use the same arguments with `room_gloves.py`, `fitting_contacts.py`, `van_fit.py`, `visor_fit.py`, `glove_fit.py`, `crew_fit.py` and `deck_fit.py` in tests. Pose12 and pose16 include all six recovery orders with the new pivots. No rack intersections. Minimum measured hatch edge clearance 36.66 mm. Local pilot archives in pose21 and pose28 matched across 125 preparation samples and passed 100 CTests. Regenerate data with `tools/web_data.py` and `tools/desktop_data.py`, then check with `tools/web_inputs.py` and `tests/desktop_data.py`. Pose28 verified all 68 native recovery sockets and 947 High and 814 Low sections.
- On the local preview, pose24 covered the early hose route with the revised straps. It passed TypeScript, 32 road captures, 180 ship observations over four layouts, 88 preparation states and the live browser clock during three segments at each tier. The measured frame interval p95 was 16.7–16.8 ms on this Mac. With the corrected hose, pose29 repeated the 88 preparation states and 22 fitting views, including the revised right sleeve. Inspect `artifacts/verify/pose29-comparison.jpg` and `pose29-front.jpg`. Other comparisons include pose21-before and the original suit45 and prepue12–13 captures. No physical touch or low-end PC test in this run.
- Rebuild the Mac editor with `python3 tools/desktop.py --mute --build`. Run with `--mute --offscreen --preparation-test --proof-label pose30` and with `--low --size 1024x576 --proof-label pose31` changing the label each time. The house21 storage procedure was necessary before the Low test. Each passed 45 views and 1,644 poses including the failed ring, vent, retry, delegation, brake, stairs and lift handoff. Inspect the actual comparison in `artifacts/verify/pose31-match.jpg` and earlier views in `pose30-ue.jpg` and `pose31-unreal.jpg`. The two clients still use different faceplate reflections. With the separate joints, the Mac editor passed all 45 ship and boat poses again on each tier. See pose32 and pose33 using `--rescue-test` instead of the preparation suite. Inspect `pose32-compare.jpg` and `pose33-compare.jpg` against prepue15–16. Physical controller and Windows remain open.
