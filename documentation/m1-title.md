# M1 H · India before sunrise

27 December 2026 · playable-m1-dawn-01 · Q03, Q07, Q12, Q31 and Q40

Scenario gaganyaan.rehearsal.01 revision 1, seed 271226. Tested macOS 27.3 arm64, M4 Max, 36 GB, Apple Clang 21, UE 5.9 development game on Metal, Chrome 159.0.8154.113 on WebGPU and WebGL 2. These are functional and visual checks. A packaged benchmark is still needed.

## Enter a rehearsal

[Launch instructions](../README.md). The opening camera moves slowly over the Indian Ocean. The mission clock stays at tick zero until you take action. At the title, Enter begins Gaganyaan, V starts the walk and Space toggles motion. On Mac, use I to inspect, F1 for information and Escape to go back. Try the arrows and Enter, or the directional pad and bottom face button. In a flight press U then Home. R resumes the suspended flight in place. New mission and walk shortcuts require a second selection before replacing a suspended session. With no suspended flight, Resume loads the most recent recording if present.

Browser Explore opens the engineering lab and Resume uses the on-device recording. Use the motion control in the footer. System reduced motion suppresses automatic title movement on the web. On desktop pass `--steady`. Desktop `--pad` skips the opening. The product name comes from [DefaultGame.ini](../desktop/Config/DefaultGame.ini) on both platforms. Rebuild the web distribution after a name change. The project ID, file format and mission identifier remain unchanged.

## Opening and handoff to V01

Both clients now use their in-flight ray model on the title. No prerendered Earth. At zero camera elapsed time, look from 94° E, 14° N, with a 0.22 rad roll. The apparent radius is the smaller of 35.4% of width and 68.4% of height. The principal point is displaced horizontally into the right portion of the frame. Portrait web uses a separate, higher composition at 72° vertical field of view. The camera moves in longitude. The planet, solar vector and atmospheric flow retain their actual state throughout. [Comparison, sources and uncertainties](../research/earth.md).

| Mac development window | Opening | After About | Median opening offset |
| --- | --- | --- | --- |
| 1280 × 720 | 10/10 | 10/10 | 0.374 px |
| 1280 × 720 Low, steady | 10/10 | 10/10 | 0.460 px |
| 1680 × 720 | 10/10 | 10/10 | 0.351 px |
| 1024 × 768 Low | 10/10 | 10/10 | 0.381 px |

Counts measure proximity to a warm pixel independently projected from A24. Target at least eight within the larger of 3 px and 0.4% of image height. This measures gross orientation and whether the cities survive rendering. Position of the closest luminous sample cannot establish subpixel city accuracy. Browser scores were 10, 9, 10, 10, 10 and 8 at 1280 × 720, 1024 × 768, 1680 × 720, 768 × 1024, 393 × 852 and 320 × 568 respectively. The 667 × 375 landscape phone run checks the interface and state only.

## What broke and what changed

* The first off-centre camera was ignored, text vanished in the development game and F1 activated wireframe. Move the shift to the camera component, pair Slate font information with the engine canvas font, and remove that debug binding. Check the wordmark, the globe after returning from About and the blue sky over the launch pad.
* At 1680 × 720 the disc measured about 378 px against a requested radius of 492.48. Zero of ten points passed. At 1024 × 768 one passed. Unreal was adjusting a horizontal angle already computed from viewport size. Keep that angle on fitted lenses. Give fixed lenses the extra field needed on wide displays. The portrait web view initially resolved only six points on tablet. A closer eye and wider lens preserve the disc radius with more detail at the centre.
* Repeated polar rows crossed the sky in bands. Changing synthetic detail from a sphere to a periodic cylinder with reflected latitude reduced row mean deviation from 26.79 to 9.43 levels. Edge contrast rose from 1.04 and 1.14 to 90.4 and 79.14. Both shaders estimate a pixel footprint for each octave. Geographic coverage still comes from A18.
* Packed city, cloud and detail channels bled into one another under block compression. The Unreal texture now uses linear RGBA8. The city check rose from nine to ten at 720p. A full 2048 × 1024 mip pyramid costs about 10.67 MiB, roughly 9.33 MiB above a 4-bit block format. That is a format estimate. Real GPU residency needs profiling.

## Reproduce

After [building](../README.md) with fresh data and materials, run

```sh
python3 tests/weather.py
python3 tests/earth_pack.py
python3 tools/desktop.py --title-test
python3 tools/desktop.py --title-test --low --steady
python3 tools/desktop.py --title-test --size 1680x720
python3 tools/desktop.py --title-test --low --size 1024x768
cd web
node test/identity.mjs
BASE=http://127.0.0.1:4173 ART=../artifacts/title/reg-title node test/title.mjs
```

Each Mac run injects 33 input steps, including a virtual gamepad choice, section and restore, cancelled replacement, hold, pause, disk recording and resume. The test library is temporary. The native CLI also restores the resulting file and must agree exactly. Browser checks run against the preview with real keyboard or touch events, including a return after reload. Controls must occupy at least 44 CSS pixels vertically. The returning player layout on the smallest screen originally started 1.6 px below the horizon. Tighter spacing now leaves at least 16 px.

Local evidence includes `artifacts/ue/title*/title-*.png` with JSON siblings, `artifacts/title/reg-title/`, `artifacts/title/sizes.jpg` and pre-correction `axis-classic.png`, `axis-ultrawide.png`, `wire.png`, `compression.png` and `streaks.png` in `artifacts/title/`. Inspect 00, 04, 05, 09 and 11. These checks cover the opening. Manual controller hardware, physical phones, Windows, text fit after arbitrary renames, entry latency on a minimum PC and the complete M1 demonstrations still need evidence.
