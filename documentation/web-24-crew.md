# Web-24 Crew · 30 December 2026 IST

[Play on this Mac](http://127.0.0.1:4357/flight.html) · [Low](http://127.0.0.1:4357/flight.html?backend=gl&quality=low) · [Start at T−5](http://127.0.0.1:4357/flight.html?fly=1) · [Launch film](http://127.0.0.1:4357/flight.html?film=launch)

Use **Fly HLVM3**. With the crew aboard, press **Shift+X** to move from the wide shot to the centre, port and starboard portraits and both window profiles. **X** returns to instruments. Use the Camera selector for direct access. **F2** opens Photo and **F3** starts or finishes a live recording. Selecting a photographic angle leaves the pilot in the same seat.

The local ZIP at `artifacts/package/Sitara-Web-24-Crew.zip` is 42,539,621 bytes. SHA-256 `da45d85214e8be2c7c04f8107e2fa78121856d2e30a626a712e8af5ec41f4280`. The approved remote's annotated tag `playable-m6-web-24-crew` resolves to `9b5f9cf5dc3ecbc21fc3dcccb9893b39facea54a`. This package precedes the Nav display in later source. No external package distribution.

## Review files

All media is local in `artifacts/review` at the main checkout. The screenshots and clips come from the live renderer. The offline package uses simulation data throughout.

| File | What to check |
| --- | --- |
| Sitara-24-mission.jpg | Eighteen gameplay and editor frames from assembly to crew recovery, including the hardware, crew route, vehicle, Earth, plasma and sea. |
| Sitara-24-cuts.mp4 | Matched F3 flights. Before on the left, Web-24 on the right. Low above High. At about 4.4 seconds look for the original Low hold on the exterior. Composited at 30 fps with the new High audio, so use packet timestamps for timing. |
| Sitara-24-cabin.webm | Original 39.033 s High F3 file with game sound. The pilot stages the boosters at +136.3, switches to the cockpit at +138.4 and cuts to the crew. |
| Sitara-24-portraits.jpg | T+138.4, before and after the portrait finish and framing work. Both columns use the new live mounts. The wide frame keeps the two outer helmets and the profiles include the window. |
| Sitara-24-portrait-phone.jpg | 393 × 852 emulation on Low. Left pair is the centre lens and right pair the port profile. The old profile missed the astronaut. |
| Sitara-24-flight.mp4 | Silent gameplay montage from the package. 1,029 successive 50 ms samples across 13 selected intervals. Includes the wet apron, ignition, ascent, the orbital horizon, entry, parachutes and splashdown. |

## Reproduction

Start the checked package from main with `python3 artifacts/package/Sitara-Web-24-Crew/serve_web.py --no-open --port 4357`. From web run `BASE=http://127.0.0.1:4357 ART=../artifacts/NEW node --experimental-strip-types test/NAME.mjs` with a fresh output per test. For package.mjs set INDEX to the extracted build-info.json. Earlier source development tests used port 4350. Evidence below is under `.local/mission-light/artifacts/cut`. Use the matching pilot and model 62b83e90. All tests on this machine used muted headless Chrome.

| Check | Observed result |
| --- | --- |
| Offline integrity | Verified the complete file set, 75 ZIP CRCs and every extracted byte. zip-package checked the served assets and offline opening, vehicle inspection and boarding on both tiers. |
| Pilot | tests/portable.py with the extracted site/pilot.mjs matched native nominal, hold and early cutoff. The cross-load checks passed. tests/cabin_actors.py matched all 36 joints across both mesh tiers at handover within one micrometre. |
| Camera and optics | zip-flight-crew-cuts verified the same flight, eye, optics, clean photo, instrument return and narrow crops. Eight full-size frames per tier matched the source JPEGs byte for byte. film-cabin and film-cabin-light on the source verified editor reopening, powered lighting and reverse seeking across shell separation. |
| F3 and audio | record-ascent with SEAT=1 on Low and CREW=1 on High. Before at bd0af5c the largest gap at X was 2.216 s Low and 133 ms High. After, both were 50 ms. Full-take maxima were 52/50 ms for video and 63/63 ms for audio. Checked the original files with ffprobe and decoded both streams. The pre- and post-change flights are separate real-time takes, so individual presentation times can differ. |
| Assembly to stage | GROUND=1 film-crew replayed the full delegated exercise against native. The 110 observations in each tier's JSON matched across tick, events, camera mount, pose, eye and axis. |
| Clearances and recovery | tests/cabin.py passed on both tiers. tests/visor_fit.py checked 110 headset rotations per seat against the shipped shell triangles. The smallest plane margins were 16.03 mm on High and 16.75 mm on Low. crew-finish passed three transfers, both survey views and restoration at tick 5146158 on both renderers. |
| Sound propagation | sound.mjs passed the hold, arrival, cabin, pause, resume and map checks. The audio worklet reproduced a simulated 124.958 ms delay at the Low tower and 5.22046 s remotely on High within one audio sample. These are comparisons to the pilot's path model. |
| Phase performance | PACE=1 mission-shots opened all seven phase bookmarks, compared telemetry and restored control. 100 warmed requestAnimationFrame intervals per measured scene at 1280 × 720. p95 was 16.7–16.8 ms on both tiers for orbit, entry, splashdown and recovery. These are held-state intervals. They exclude phase startup and do not establish sustained moving-scene performance on other hardware. |
| Motion and controls | flight-motion --movie --full matched 1,029 ticks per tier. flight-capture passed F2 on desktop and emulated touch plus desktop F3. practice passed save, reload, cutoff and orbit on both tiers. replay-live restored seat, time and hold. |
| Preparation | A cold High screenshot hit the existing 6 s limit at the first bend. Isolated runs of preparation with ONLY=gpu and ONLY=gl passed all 20 states without changing the test. See warm-gpu-preparation and warm-gl-preparation. |

## Remaining limits

The first launch on a cold graphics cache can take tens of seconds. The countdown waits. The prototype cameras, expressions, visor coating and crew procedures are [illustrative](../research/cabin.md#live-flight-close-ups--30-december-2026). No physical phone, Windows device, low-end PC or linked Unreal run was verified in this pass.

The native source at 0aff6c3 is on `feature/native-crew-cameras`. It uses SI_COUCHES and adds six cockpit angles, replay restoration and seven new proof images. Five translation units passed syntax checks using the installed Unreal headers. The 4 GB editor build allowance and 8 GB cold capture allowance exceed the project budget. Verify both native tiers with the new 25-frame cabin test before integrating the branch.
