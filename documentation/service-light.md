# Service engine and jet review · 29 December 2026 UTC

**Playable in the development build** · [First orbit](http://127.0.0.1:4185/flight.html?practice=orbit). Press **Enter**, then **R** and hold **W**. The small attitude jets brake and settle when you let go. Choose **V**, **Retrograde**, then **Enter** to align. Wait for lock. Press **Enter** again when ready and **4** to watch from outside. **F2** pauses a shot. [Evidence and estimates](../research/service-light.md) · [Control assumptions](piloting.md#orbit-change-model).

Q02, Q06, Q13–15, Q18, Q21, Q34, Q37, Q40. M1, M2 and M6. Model 62b83e90, seed 271226, Apple M4 Max, Chrome headless muted on Mac. Evidence paths start in `.local/crew-loop/artifacts/verify/`. Check quiet hours in both trees. Before builds or capture, run the outer storage forecast including Movies and Unreal. Work from the crew checkout. Use fresh evidence folders.

## Compare the pictures

Use the **same** camera, playback time and lighting. At tick 180775 the three High runs had identical complete state records for every sampled step. Inspect service07-compare.png, service07-low.png and service07-jets.png. The rows below measure the 1440×900 WebGPU output. For each case, subtract the RGB values of gpu-cut.png from gpu-exterior.png in x[595,875), y[360,550). Count pixels with any signed channel increase above 30 of 255. Both images are from the same tick, before and after the pilot's early cutoff.

| Review | Folder | Changed pixels | Appearance |
| --- | --- | ---: | --- |
| Offline Web-25 | launch25-02-manoeuvre | 4,662 | Blue, overlapping and wider than the visible mouths. |
| First correction | service04-burn | 2,301 | Five separate cones. Bands visible along the axis. |
| Soft density falloff | service07-burn | 1,634 | Dark gaps at the bells. Soft tails in both renderers. |

The counts describe the change in this framing. They do not establish a measured brightness or exhaust length. At tick 176596, the first control interval under W, both clients reported four attitude jets and 0.0072 kg used. The first pulse is visible at the lower edge on the Sun side. Occlusion and the 50 ms duration can make the others hard to see. At 176675 the controller was between pulses and there was no visible exhaust.

## Reproduce

- service01-red failed on a width above 0.390 m at the modeled outlet. service02 and service06 rebuilt native plumes and the effects module. Use `cmake --build build/native --target plumes plume_bench` and `cmake --build build/wasm --target effects`. Refresh **both** effects files in build/web-data. `python3 tools/web_inputs.py` verifies the 1579-double input with the browser contract. Old builds have a different layout.
- service08 ran `build/native/plumes` on Low and High. Verified the lip, near and far views, cutoff, coast, 27 signed combinations of three torques, per-outlet selection, pause and separation of the two flow channels by exact vertex comparison with simultaneous firing. Existing tests cover vent history, pad contact, ejection and escape. `build/native/plume_bench` measured the launch effect alone over 2,001 frames, p95 14.708 µs Low and 39.834 µs High on new ticks. This is CPU geometry work only.
- service09 ran `python3 tests/pad.py build/assets` and `python3 tests/desktop_data.py`. All 21 propulsion outlets on both mesh levels match their authored inner rim centres within 0.01 mm and their packaged, transformed sockets within 0.001 cm. This verifies internal alignment. Hardware dimensions remain estimated.
- From web run `npx --no-install tsc --noEmit` and `BASE=http://127.0.0.1:4185 ONLY=gl,gpu RETRO=1 ART=../artifacts/verify/NEW node --experimental-strip-types test/manoeuvre.mjs`. Repeat with orbit-stick.mjs and a fresh ART. service04 checked TypeScript. service07 verified both live effects. service09 covered 320×568, 568×320, the normal prograde case, insertion, a miss and branch recovery. service10 ran plume.mjs and booster-transition.mjs with no ONLY filter. Twenty frames through inactive coast on both and the light transition probes passed.
- service05 and service10 checked the UE 5.9 Plume.cpp adapter with its generated compiler arguments in syntax-only mode. The browser and native adapters feed the same C++ geometry. The UE editor build, picture parity in a running UE client, Windows, physical low-end devices and the capsule's separate attitude system remain open.
