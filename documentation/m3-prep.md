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
- This pass verifies input and displayed state. The viewpoint during the exercise still shows the pad. The suit-room scene, road visuals, correct indoor sound, desktop client and an extracted build are separate open checks.
