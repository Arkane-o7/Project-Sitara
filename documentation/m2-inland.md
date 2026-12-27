# A second decision at the same tick

On macOS start `python3 tools/desktop.py --mute`. On the browser open the flight client. Use the ordinary mission, board and confirm, then start the count. Hold at T−7.00 with H. Open N, confirm twice, close with N and accelerate with 3. The default wind carries the capsule back inland. The separate phase 8 exercise specifies an offshore wind.

On impact open F6, then R or gamepad Y on the summary and confirm with Enter. Backspace cancels. Browser players can use Flight log, Return to the escape decision, then Save flight and return to hold. Release the hold with H. The old recording remains available in F9 or Return to original branch in the browser log.

## What the player is changing

A seek includes commands already issued on the desired tick. A hold followed by an escape at tick 1060 therefore cannot be revisited by seeking to either 1059 or 1060. The live session locates the immediate escape command, replays only the command prefix from the seed and the same run, and retains the same tick. If there was no hold, the branch issues one using the actor and sequence of the excluded command. A pre-scheduled order cannot be undone this way. A replay handle is read-only. The parent remains available if creation fails. The clients preserve a copy of it before switching.

In model 3688a2e4 the unmodified run stops at tick 4765, T+185.25 s, with 65 events, including coastal uncertainty, ground contact and land impact. There is no boat recovery. The hull contacts local relief at a substep. The centre of mass remains about 1.68 m above the estimated surface at 5.24 m over the simulation sphere. Vertical velocity is about −8.57 m/s and horizontal velocity 2.94 m/s. The terminal image shows the instant of impact. It does not simulate a post-impact injury or fabric collapse. Both instruments now distinguish that centre height from altitude over the sphere. The former browser display switched to orbital elements at this point.

## Reproduction and observed checks

Use the normal native, WebAssembly, UE and web builds in the [README](../README.md). Run from the checkout root unless shown. Command output in `artifacts/verify/` is local. No user library is opened by the Mac tests.

```sh
ctest --test-dir build/native --output-on-failure --parallel 3
ctest --test-dir build/wasm --output-on-failure --parallel 3
python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/revisit
python3 tools/desktop.py --build
python3 tools/desktop.py --mute --offscreen --inland-test
python3 tools/desktop.py --mute --offscreen --inland-test --low --size 1024x576
python3 tools/desktop.py --mute --offscreen --escape-test
python3 tools/desktop.py --mute --offscreen --replay-test
cd web
BASE=http://127.0.0.1:4175 node test/inland.mjs
BASE=http://127.0.0.1:4175 REF=../artifacts/revisit/native/flight.json node test/escape.mjs
node test/brace.mjs ../artifacts/revisit/native/flight.json --expect-intersection
```

Native 75/75 and WebAssembly 74/74 passed. See `inland-{n,w}-all.log`, `revisit-{native,pair,ue-*,ui}.log` and `web-inland-gpu-gl-touch-small.log`. The native and Wasm comparison includes invalid branch IDs, a scheduled order, firing without a hold, saving the new branch, releasing it, and reloading the first outcome. Chrome WebGPU and WebGL 2 at 1280×720, 1024×576, 393×852 and 320×568 cover cancellation, retry, ignition, restored failure and the separate water recovery. Check `artifacts/inland/web/` and `artifacts/escape/web/`. The viewport tests ran on a Mac. Physical phones remain untested.

Both Mac presets matched independent native state and events through the 22-view input sequence including title, the keyboard and injected gamepad buttons. Inspect `artifacts/ue/offscreen/inland{,-low-1024x576}/inland-11.png` through 21. The Mac water regression still matched 119 events through crew recovery. The 50-view replay sequence also passed. No physical gamepad, Windows, standalone archive or low-end GPU was tested in this change.

## An unresolved contact in this revision

The live view raised a geometry question. With the old pad axes coincident with ENU, the middle main crosses a brace of the near right lightning tower. A segment versus triangle test using the actual opaque fabric buffers found the crossing at (41.609, −54.773, 25.700) m in High and (41.590, −54.775, 25.668) in Low above the local deck datum. The test with no expectation flag requires a clear brace. Its baseline flag reproduces the defect. This test covers one member at impact. Swept collision checks remain open. The simulation includes ground contact and omits tower snagging. Compare the documented [pad fit](../research/pad.md) with independent route registration before changing structural placement or flight dynamics.
