# M1 H · Review a flight, change cameras and try another outcome

27 December 2026 · C++20, UE 5.9 development game on M4 Max and Chrome desktop

## Try the same separation twice

Run from [the Mac or browser instructions](../README.md). Press Enter three times from the launch exterior, request the fastest permitted rate and wait until after T+140. Press F8 or choose Replay this flight. The original session is suspended even if it was running. The time on the scrubber is simulated range time from the start of the recording. T in the flight display follows the countdown and release, including any holds.

| Action | Mac | Browser |
| --- | --- | --- |
| Move to a moment | Drag the strip, Home or End | Drag the slider, Home or End |
| Previous or next event time | Page Up or Page Down | Same, or buttons beside the slider |
| One 50 ms step | Comma or period | Same |
| One second | [ or ], add Shift for ten seconds | Same |
| Play or stop | Space | Space or play button |
| .01×, .25×, 1×, 10×, 100× | 1, 2, 3, 4, 5 | Playback speed menu |
| Change perspective | Y for mounts, C for exterior, X for seat, Z for windows | Same, plus the camera menu |
| Section or orbital map | I then 3 for section, I to leave, L for globe | I then 3, I to leave, 4 for globe |
| Return to the suspended flight | F8 | F8 or Return |
| Fly from the displayed moment | Enter, then Enter to confirm | Branch → Fly from here |
| Try an earlier upper-stage cutoff | N, then Enter before T+550 s | Branch → Branch with cutoff at T+550 s |

At booster release pause, change from the exterior to a booster mount, step backwards and play the release again. Select a section near T+136 s. The inspector stops playback. On return the cursor is still on that moment. For another outcome, go to the first crew arm event and confirm a cutoff branch. After the miss, use F9 on Mac or Flight log → Return to original branch in the browser. The separate [high arc exercise](m1-recordings.md) adds a pitch bias and cuts later. Do not expect a 400 km crossing from the simple cutoff.

## What the clock does

[The shared C API](../simulation/include/sitara/api.h) owns the replay cursor. A recording supplies seed, timing, commands, branch and optional in-memory checkpoints. The cursor can advance from its current state, recover a checkpoint or integrate again from the initial state. It takes commands by issue time, even for actions scheduled to execute later. Same-tick pause and resume are ordered. The scrubber groups simultaneous events and skips rate and pause changes as navigation stops. The simulation applies all of them. Time spent by the player in a pause does not extend the recording.

The cursor refuses commands, ordinary advance and restore. Live replay sound follows the current viewpoint and playback rate. Jumps reset the receiver. On exit the live session is still there. A confirmed branch creates an independent state with the command prefix and uses a separate branch ID. The original is saved before replacing the active flight. Save the new outcome to keep it across launches. On Mac the [recordings](m1-recordings.md) live in the flight library. The browser keeps the last parent separately from its ordinary save on the current origin. Earlier parents are archived in local storage with no library UI yet. Clearing site data removes them.

## Reproduce

After preparing both builds and the client data packs as in the README, run these from the project root. Start both browser servers beforehand. Browser comparison reads the Unreal JSON, so run the desktop passes first.

```sh
ctest --test-dir build/native --output-on-failure
ctest --test-dir build/wasm --output-on-failure
python3 tests/replay.py build/native/pilot build/wasm/pilot.mjs
python3 tools/desktop.py --build
python3 tools/desktop.py --replay-test
python3 tools/desktop.py --low --replay-test
npm --prefix web run build
cd web
ART=../artifacts/replay/reg-replay node test/replay.mjs
BASE=http://127.0.0.1:4174 ART=../artifacts/replay/reg-native-replay node test/replay.mjs
node test/replay-live.mjs
```

## Results

- Both CTest builds passed 20/20. Independent cursors followed scheduled holds, backward seeks after the original closed, a rejected invalid seek and a failed branch. [The protocol check](../tests/replay.py) restored both saves and compared state, event ordering and a detached part forecast. Native and WebAssembly maximum vector differences on this run were 2.03 × 10⁻⁷ m and 2.53 × 10⁻¹⁰ m/s, rounded up.
- [Unreal input test](../tests/desktop_replay.py) on High and Low at 1280 × 720. All 50 JSON snapshots matched between tiers. From the verified orbit at tick 178000, visited release at 1200, booster release at 3920, its adjacent ticks and playback to 3936. The booster, window, cutaway and map all use the selected flight tick. Cancelled the first branch prompt. Forked at 400 with the T+550 s cutoff, stopped at tick 12200 on a surface-intersecting path and saved a second file. Both files matched the standalone executable and the original reloaded. Images and states in `artifacts/ue/replay` and `artifacts/ue/replay-low`.
- [Browser comparisons](../web/test/replay.mjs) passed 15 views at 1280 × 720 WebGPU, 15 at 1366 × 768 WebGL 2 Low and 18 in touch emulation. Repeated on both the WebAssembly and local native servers. Each shared capture checked discrete state and position, velocity, attitude and angular velocity against the corresponding Unreal sample. The high arc report read 421.444 km and failed. The simulated parent restored exactly.
- [Real-time check](../web/test/replay-live.mjs) used a pointer drag from the end into the middle, a slider seek to 40, playback and pause at 52, blocked crew and desk actions and a camera change. The original paused hold restored at 302, including the seat view on returning from control. A second review stopped an otherwise running world and resumed the hold on exit. These wall-clock tick numbers can vary.

## Visual review and limits

Inspection initially called a paused recording live. The label now identifies replay. The map and mount instruments overlapped the transport strip on compact displays. A viewport rotation also stretched the previously rendered Earth over its new projection. Allowing one compositor frame before offline capture and adjusting the projection and panel placement kept the illuminated limb within 4% of radius plus 2 px at 320 × 568, 667 × 375 and 393 × 852. The test measures the rendered pixels and checks panel intersections. Changing back from the control desk originally lost the seat view. The restored pose now comes from the camera parked on entering control. The Unreal sound menu had been accepting input behind the replay HUD. Shots 46–49 show it opening and closing at the same tick. Captions now sit above the transport strip. The separate desktop audio pass measured 5.189750 s to the remote listener against 5.189745 s predicted. Local comparisons in `artifacts/replay/` include `rot.jpg`, `fixed.jpg`, `views.jpg` and `client.jpg` and `mix.jpg`.

These are controller-injected desktop tests and Playwright in desktop Chrome. Physical gamepad, Mac trackpad dragging, real mobile devices, Windows and packaged performance are untested here. No camera keyframe track, exported movie or complete branching library yet. Long recordings can require reintegration before the oldest retained checkpoint. Retain separate tests for the full M1 demonstrations and M4 replay library and M6 shot editor.
