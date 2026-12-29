# Web-25 Orbit · 29 December 2026 UTC

[Fly](http://127.0.0.1:4360/flight.html) · [Low](http://127.0.0.1:4360/flight.html?quality=low&backend=gl) · [Practice insertion](http://127.0.0.1:4360/flight.html?practice=burn) · [First orbit](http://127.0.0.1:4360/flight.html?practice=orbit)

**Local browser game** · The game source is 638217e9ca31891865930ec7b06084393c5dc937. The package guide adds the Nav, steering and orbit controls. No build is published. The 42,554,184 byte archive on this Mac is `.local/crew-loop/artifacts/package/Sitara-Web-25-Orbit.zip` with SHA-256 `de615f7c8565caee0f7843c3b0c6e21247a5892b338146bebdac8587f39e3601`. Extract it fully and run `python3 serve_web.py` inside. Add `--low` for WebGL 2 Low. Restart the verified extraction from main with `python3 .local/crew-loop/artifacts/verify/launch25-01/Sitara-Web-25-Orbit/serve_web.py --no-open --port 4360`. Saves are separate per port.

Verified [playable-m1-web-25-orbit](https://github.com/Arkane-o7/Project-Sitara/tree/playable-m1-web-25-orbit), annotated object 2283a08d2eb2d3bb1e9c32f35518f84bddf5fb60, peeled to f81250bcb2e53cc8416ce003a1bebf4f2f6af296 on main including the new guide. The later [service effect](service-light.md) is in development.

## Try a change of orbit

1. Choose **Fly HLVM3** or press **F** to steer through the ascent. **8** opens Nav. **V** takes over staging, **Enter** releases a spent stage when ready. During Transfer, use **V** for a [manual insertion](piloting.md#time-the-service-burn).
2. For a short flight choose **First orbit** with **P**, **1**, **Enter**. **R** gives you [attitude control](piloting.md#turn-in-orbit). Turn with **W/S**, **A/D**, **Q/E**. Release and watch the attitude jets brake and settle.
3. **V** opens [Orbit burn](piloting.md#change-your-orbit). Compare both 60 s previews. Pick **Retrograde**. Press **Enter** to align if required. Press **2** to speed up the turn. Return to **1**, then press **Enter** when ready to ignite. Watch the engine time count down. Press **4** for the exterior view. Try an early cutoff with **Enter** and compare **Plan** against **Flown**. Open **N** to plan the return.
4. For a photo press **F2**, drag to aim and choose **Save photo**. Tap **F3** to record while flying and again to finish. **Shift+X** cycles cabin views, **X** returns to instruments. See the [camera checks](web-24-crew.md) and [recording limits](piloting.md#photos-and-video).

## Verification

M1, M2, M4, M5 and M6. Q06, Q13–15, Q19, Q21, Q24, Q30 and Q40. Fictional Gaganyaan, seed 271226, model 62b83e90. Mac arm64, M4 Max, Chrome headless with output muted. Evidence in `.local/crew-loop/artifacts/verify/`. Commands run from that checkout, browser tests from its web folder. Forecast storage from main including Movies and Unreal. Check both quiet holds before running.

| Check | Outcome |
| --- | --- |
| Rebuild | arc29 rebuilt and compared the native and browser pilots on main. Both WebAssembly files matched the peer. Portable, orbit burn, web inputs and kit passed. |
| Package | launch25-01 ran `python3 tests/browser_package.py`, then `python3 tools/package_web.py Sitara-Web-25-Orbit` with 0.53 GB budgeted. Use a fresh name for another build. The extracted default and Low verify-only launchers checked 64 site files. |
| Startup | launch25-02 ran `python3 tests/portable.py --wasm PATH/TO/site/pilot.mjs` against the extracted pilot. Nominal, held and failed flights cross-loaded. Set BASE to the new site, ART to a fresh path per check and INDEX to the extracted build-info.json. `node --experimental-strip-types test/package.mjs` verified served bytes, blocked external requests, explored the vehicle and boarded. Begin visible at 476 ms on Low and 335 ms on High in these two runs. |
| Pilot | launch25-02-fly on Low, High and phone viewport showed a 584.054 m split at T+40 with steering. Nav passed on both renderers. orbit-stick and manoeuvre covered both, 320×568 and 568×320. Compare launch25-02-look.jpg. Live clocks in manoeuvre-live reloaded tick 178321 on Low and 178318 on High, then cut early with 0.2633 and 0.2494 m/s delivered. launch25-03-insertion reached verified orbit in both and recovered an early miss by branching on Low. |
| Photo and video | launch25-03 ran flight-capture, `python3 tests/flight_capture.py FOLDER`, flight-watch and capture-controls. Saved clean photos on four layouts and tested map, replay, resize, touch and unavailable media. Compare launch25-03-films.jpg. VP8/Opus clips each had 374,400 stereo samples. Flash to roar measured 339.4 and 337.4 ms against a calculated path of 311.8 ms. |
| Playback limits | Low recorded 234 frames at 1024×640, High 232 at 1280×720. Longest picture intervals were 50 and 112 ms. Both sought and ended at 7.835 s. Chrome reported zero playback drops for Low, two for High and zero in launch25-04 replay of the same High file alone. Use Low if recording skips. This does not qualify frame pacing. |
| Open | The night-side engine light looks too broad and blue. The jet count changes during steering, but small jets lack matching exhaust. Service authority, tank reserves and arm geometry include [estimates](piloting.md#orbit-change-model). Physical controllers, other operating systems, phones, low-end hardware and native UE parity remain unverified. |
