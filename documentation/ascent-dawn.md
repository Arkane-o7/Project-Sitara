# Crossing into sunlight

29 December 2026 · M1, M4 and M6 · SKY and LV · Fictional Gaganyaan rehearsal, seed 271226. Reviewed reconstruction.

[Launch](http://127.0.0.1:4185/flight.html?fly=1) and stay in chase view. Press **2** to advance, then **1** by T+105. Watch the shadow side of the stack at T+110 and the edge toward the Sun from +121 through +135. Use **6** for the fuel state or **F2** to take a picture. The real flight controls remain active during **F3** recording.

## What changed

The same [atmospheric calculation](../research/earth.md#sunrise-on-the-vehicle--29-december-2026) now supplies both client light sources. The primary vehicle position, current Sun vector, apparent solar size and optical path determine reddening and transmission. The browser chase lens also opens gradually above 30 km, up to a factor of 2.85 near the limb. Green transmission brings it back to the daylight setting. This is a bounded photographic response for legibility. Fixed exposure and prepared camera settings keep their existing control. There is no frame history to lose on replay.

Rechecked ISRO's [July 2023 M4](https://www.isro.gov.in/media_isro/video/chandrayaan3/LVM3_M4OnboardVideo.webm), [November 2025 M5](https://www.isro.gov.in/Mission_LVM3M5_CMS03_Liftoff_onboard_video.html) and [December 2025 M6](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Liftoff_video.html) booster shoulder views. See the [elapsed times, original frames and differences](m1-track.md#geometry-and-camera-review). The two faces have sharply different illumination in M4. M5 shows a narrow lit rim against a dark shoulder. The M6 sightline resolves a cast shadow and a concentrated highlight. These real daylight cameras bound the range of visible contrast. None establishes the exposure or exact colour for our earlier morning or the geometry of an external chase lens. The ignored comparison is pilot14-flightref.jpg. No reference pixels ship.

## Measurements

Local evidence is in artifacts/verify in the crew checkout. pilot15-ascent-dawn is the baseline and pilot26-ascent-dawn the revised build. Compare the same 20 instants per renderer with the cockpit and overlays hidden. pilot26-matched.jpg arranges three High views before and after. The test projects an axial strip 16 m long and 2.3 m wide about the centre of mass and samples the rendered pixels there. This gives a repeatable on-screen brightness measurement, in weighted 8-bit sRGB code values. The footprint changes at separation. These measurements are neither calibrated radiance nor panel geometry measurements.

| View | Low WebGL 2 before / after | High WebGPU before / after |
| --- | --- | --- |
| T+110, still in shadow | 20.88 / 50.95 | 24.67 / 56.95 |
| T+124.40, centre hidden | 11.81 / 33.57 | 10.88 / 31.15 |
| T+124.45, centre visible | 99.13 / 33.60 | 93.20 / 31.18 |
| Step across that tick | 87.32 / 0.03 | 82.32 / 0.03 |

At +130 the linear direct fractions were 0.24113 red, 0.04325 green and 0.00094 blue on both paths. At +170 green exceeded 0.92 and the normal exposure returned. The colour response of the paint and the faint appearance of unlit panels still need a calibrated reference. Exhaust layers remain visible in some plume edges. The earlier [mission-light tests](m1-limb.md) cover the atmosphere itself.

## Reproduction

Follow both quiet checks and [storage preflight](../STORAGE.md) in the crew checkout and main. Build with the scoped Emscripten environment. Use a fresh output folder for each command.

- Run `cmake --build build/native --target plumes -j2`, `build/native/plumes`, `cmake --build build/wasm --target effects -j2` and `node tests/beam.mjs`. Update web data using the [build instructions](../README.md) and run `python3 tools/web_inputs.py`. pilot16-red rejected the original module, pilot17 passed 126 mean-distance cases. The revised pilot25 test passed 378 cases from 25 to 405 km at 0.983, 1 and 1.017 au. Independent spherical ray marching at 1 km intervals on 128 solar strips differed by at most 0.000272 absolute transmission. The limit is 0.002. pilot26-stale confirms the old prepared effects loader fails with the missing function.
- In web, set BASE=http://127.0.0.1:4185 and a fresh ART path per run. Use `node --experimental-strip-types test/ascent-dawn.mjs`, `test/sky-crossing.mjs` and `test/earthlight.mjs`. pilot20 caught an earlier exposure change at 29.9 km. Moved the start to 30 km. The original cloud and indirect-light checks passed unchanged including deep eclipse. pilot21 and pilot26 also compared the same post-seek state, exposure and beam. pilot21-optical Low and pilot26-optical High passed the separate optical controls. pilot26-flight-capture verified real Low photos and the first 7.75 simulated seconds through liftoff.
- pilot25-Landscape used the existing Mac editor Clang response file with compilation and dependency outputs replaced by `-fsyntax-only`. It passed. pilot23-ue-forecast reported 28.41 GB free after the standard 4 GB build allowance. The project floor is 30 GB. A new Unreal link, matched High and Low renders, Windows, and physical low-end measurements remain open. The previous signed Mac game stays unchanged.

### Live recording failure

In web use a fresh ART and `node --experimental-strip-types test/record-ascent.mjs`. This is a reproduction driver. Its success checks controls, release, stream presence and output, leaving playback continuity to independent decoding. pilot27-record-ascent recorded a real WebGPU flight from about +107 and attempted manual separation at +136.3. Attached bits changed from 127 to 124. The downloaded 36.270 s WebM had 873 video packets and 604 audio packets. pilot28-frames.jpg and FFprobe show a 6.473 second video gap starting at 29.533 s. The exterior channel measured silence in FFmpeg. This attempt fails as a take. Investigate shader changes and emitted sound reaching the supersonic chase lens. Preserve this first attempt.
