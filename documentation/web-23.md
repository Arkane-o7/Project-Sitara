# Web-23 Insertion · 29 December 2026 UTC

**Local browser build.** [Play](http://127.0.0.1:4340/flight.html) · [Low](http://127.0.0.1:4340/flight.html?backend=gl&quality=low) · [Practice insertion](http://127.0.0.1:4340/flight.html?practice=burn). The source is 54a1eff78da400de598b9f3b0fd1654f50c04420 on main and the annotated tag playable-m1-web-23-insertion. Verified the remote tag object b4c9e222263fd78de64bf1095f5686b03b74214d and its peeled commit separately. The archive stays local.

The ZIP is `.local/crew-loop/artifacts/package/Sitara-Web-23-Insertion.zip` on this development Mac. SHA-256 `4b0d1e60a4017e899e301627cb679ffb27cde2c53674ba5fcf820fe922907bf7`. Extract the whole folder, then run `python3 serve_web.py` inside it. Add `--low` to request WebGL 2 Low. From the main checkout restart the checked copy with `python3 .local/crew-loop/artifacts/verify/launch23-01/Sitara-Web-23-Insertion/serve_web.py --no-open --port 4340`. Each port has separate local saves.

## Fly

- **F** starts the last five seconds of the count. Use W/S, A/D and Q/E for pitch, yaw and roll. Press R for direct flight. Fly vertically for a missed orbit, rewind and try a new turn. **V** selects manual stages. Press **Enter** when a release or upper ignition is ready.
- Use **5–7** to watch climb, propellant and the orbit. Use **4** to open the map. During Transfer take over the service burn with **V**. Press **Enter** to start, then again to stop. Watch the two different cues. Try the [one-minute exercise](piloting.md#time-the-service-burn) with **P**, **9**, **Enter** and **3**. **F5** saves. **F8** opens the recorded path.
- Use **F2** to frame a clean photo or **F3** to begin and finish an in-flight recording. The [controls and constraints](piloting.md#photos-and-video) apply. The sunrise exposure and release lighting from [the Dawn check](ascent-dawn.md) are included.

## Review

M1, M2, M4, M5 and M6. Q06, Q13–15, Q19, Q21, Q24, Q30 and Q40. Gaganyaan seed 271226, model 62b83e90. Apple M4 Max, 36 GiB, macOS 27.3 arm64, Apple clang 21, Emscripten, Chrome 159.0.8154.113 headless muted. Evidence paths below start at `.local/crew-loop/artifacts/verify/`. Check quiet hours in main and the crew worktree and use the outer storage check with the separate Movies path.

| Check | Result | Reproduction and observed evidence |
| --- | --- | --- |
| Package | Pass | In the crew checkout `python3 tools/package_web.py Sitara-Web-23-Insertion` after a 0.53 GB forecast. Use a fresh name to rerun. launch23-01 built a 42,538,821 byte ZIP. Fresh extraction and both default and Low verify-only launchers checked 64 site files. |
| Startup | Pass | launch23-02-entry ran web/test/package.mjs using INDEX pointing at the extracted build-info.json. It verified served resources, blocked external requests and opened the vehicle and boarded. Begin visible at 474 ms on WebGL 2 Low and 323 ms on WebGPU High in two 1280×720 runs. These are individual results on this Mac. |
| Pilot | Pass | launch23-02-peer ran `python3 tests/portable.py --wasm PATH/TO/site/pilot.mjs` against the current native pilot through the nominal, held and failed trajectories. All cross-loads agreed. launch23-02-fly and -live tested steering, holds, lost focus, staging, restart, touch and an emulated controller. Steering changed the position at T+40 by 584.05 m. |
| Practice and manual burn | Pass | launch23-04-practice checked desktop GL and GPU, small and short screen actions. Mid-burn resume and orbit matched the native launch. launch23-04-insertion tested both renderers including an early miss and branch. launch23-04-practice-live achieved a verified turn on High with the keyboard at 61254 and 65788. launch23-04-flight and -pilot-orbit tested Low, failed ascent, retry and restored branches. |
| Photo and video | Pass | launch23-02-capture, -capture-av, -capture-play, -controls. Compare launch23-02-contact.jpg. Both 234-frame VP8/Opus clips loaded, sought and played through with zero reported drops. Low 1024×640 and High 1280×720 gave 341.4 and 335.1 ms flash-to-roar intervals versus 311.8 ms of sound travel. Checked photo, replay, clean return, automatic stop on resize and unavailable video. |
| Platform coverage | Untested | Physical controllers, low-end PCs, phones, Windows, native UE integration and a complete release matrix require separate checks. Vite warns about the shared 933 kB assembly chunk. No performance qualification is inferred. |

For browser tests use a fresh ART folder per test, BASE=http://127.0.0.1:4340 and `node --experimental-strip-types test/NAME.mjs` from web. The launch23-02 set used package, fly, flight-capture, flight-watch, fly-live and capture-controls, with `python3 tests/flight_capture.py artifacts/verify/launch23-02-capture` before playback. The launch23-04 set used practice, insertion, practice-live, flight and pilot-orbit. Keep this cut separate from later features.
