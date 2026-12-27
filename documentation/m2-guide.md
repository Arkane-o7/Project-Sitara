# M2 · Pointing the spacecraft

27 December 2026 · Client source in `feature/crew-loop`. The installed [systems build](m2-systems.md) predates these changes. [Physics, timing, estimates and power](m2-attitude.md) refer to the shared core. The controls and observation rules are original rehearsal design. This is a geometric observation, with no image analysis, geographic recognition or guarantee of clear weather.

## Exercise to check after a rebuild

After the certification lap, leave the map. G opens the sight from the crew station and centres the actual right window. The window axis and [flight ray](../tests/pointing.py) are parallel. The optical origin is the modelled window socket and the surface calculation uses the centre of mass. The few metres between them are below the reported precision. The centred mark refers to the direction, with separate numbers for angular distance from nadir and rate. The sight disappears on an exterior view or power loss.

1. Use arrows and Enter for Window. Watch the current attitude catch up with the target and the decreasing error. Check the rate cap while turning and at acquisition. Z goes outside for the wing view and returns to the sight.
2. E closes the experiment breaker in the same cabin system as F4. If the ground is dark, leave it on and select 3 for accelerated coast. Check that the timer stays at zero until the Sun is high enough **at the intercept**. Compare live coordinates with the final recorded pair.
3. Open the breaker during a reading. The timer should restart from zero. Once complete, the location stays stored even if power is removed. F4 from the sight goes directly to cabin systems. Restore main power and reselect a target after a bus interruption.
4. Select Hold, use R for the trim axis and Q or W for five-degree increments. Compare the target change and the subsequent movement. Drift ends control. Closing the panel retains the current camera and flight commands. A retrograde attitude alone never starts a burn.

Desktop controller bindings in the panel include the right trigger to open or close, D-pad to select, bottom face to command, top to change view, left face for experiment power and right face to leave. Press the right stick for axis, shoulders for trim, left trigger for clock speed and special buttons for systems or pause. All sixteen clickable controls use the same grid for layout and hit testing. The browser has native controls with an arrow-navigable target group, focus markers, captions, warnings, and narrow-screen shortcuts below the sight.

## Lightweight observations

Local quiet hours were active. The isolated C++ command check in [the pointing report](m2-attitude.md) provided physical states. No app launches, browser automation, audio or rendering. `--native` accepts a matching ordinary pilot after rebuild. Commands are relative to this branch checkout.

```sh
python3 tools/quiet.py
python3 tests/attitude_console.py --native .local/command_check --quick
python3 tests/attitude_console.py --native .local/command_check --frames > .local/observations.json
node --experimental-strip-types web/test/sight.mjs < .local/observations.json
clang++ -std=c++17 -Wall -Werror -pedantic -Idesktop/Source/Sitara/Private tests/guide_panel.cpp -o .local/guide_panel
.local/guide_panel
clang++ -std=c++17 -Wall -Werror -pedantic -Idesktop/Source/Sitara/Private tests/radio_panel.cpp -o .local/radio_panel
.local/radio_panel
PYTHONPATH=tests python3 -c 'from demonstration import plan; print(len(plan("attitude")))'
node --check web/test/attitude.mjs
(cd web && GOMAXPROCS=1 ./node_modules/.bin/tsc --noEmit)
```

Following the [diameter change](m2-inertia.md), the source checks use these revised ticks. Earlier residuals apply to the earlier model.

| World tick or result | Full boarding epoch | Quick launch epoch |
| --- | ---: | ---: |
| Start attitude exercise | 178100 | 176900 |
| Tracking declared | 178499 | 177299 |
| First qualifying light | 235374 | 234243 |
| Experiment switched off at 9.95 s | 235572 | 234441 |
| First complete measurement | 235773 | 234642 |
| Recorded point | 7.34° N 50.55° E | 7.26° N 50.74° E |

- [Command traces](../tests/attitude_console.py) passed 42 states each with restore and a power cycle. Only core inputs are exercised here. The full epoch uses the same count time as the walk. Removing the 1200-tick boarding delay affects solar geometry. Subtracting it from all test ticks initially gave 6.45 s at the attempted interruption. Bracketing the light threshold at single ticks gave a 70-tick offset in mission time in the original model and 69 ticks in the revised model. Both checks require the same 9.95 s interrupted exposure.
- [Instrument test](../web/test/sight.mjs) passed against all 42 full-epoch snapshots including a powered-off sight, missed intercept and ground role. The HTML check caught an ID collision with the cutaway slider. The trim group now has a unique name. 279 unique IDs and 35 static guide targets checked. Browser test script syntax and TypeScript passed.
- Both C++ [sight](../tests/guide_panel.cpp) and [radio](../tests/radio_panel.cpp) panel tests passed with the shared viewport transform. The controller plan has 134 points. Existing plans still generate 74 visit, 77 watch, 121 radio and 138 systems points. The independent mass check requires every drop to equal service jet use in the new exercise and retains constant mass in the original coast tests.

## Deferred during quiet hours

After the hold and storage check, rebuild UE, native and WASM from the same tree. Run `python3 tools/desktop.py --demo attitude --offscreen --mute --size 1280x720` and repeat at low quality. Run `cd web && node test/attitude.mjs` against a matching preview. Inspect centres and axes, camera resets, wing motion, controller navigation, focus, small screens, captions, clock transitions, signal events, load, replay and switch guards. Recheck radio and systems, both quality levels, and the eventual package. Engine compilation, live rendering, timing, actual controllers and touch hardware are untested here.
