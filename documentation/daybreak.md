# Daybreak · mission lighting review

30 December 2026. A playable iteration of the fictional rehearsal. The [Afterlight account](https://developers.openai.com/blog/building-afterlight-with-astra) guided the practice of checking the same shots in motion. No external game content is part of SITARA.

## What to look at

Start [a flight](http://127.0.0.1:4383/flight.html) or [open the sunset bookmark](http://127.0.0.1:4383/flight.html?shot=orbit) and choose Fly. Press **A** at the title for assembly. On Earth press **P** and **6** for water contact or **4** for the tow. Keep the flight controls, F2 photo mode, F3 recording and F8 replay available. The [comparison viewer](http://127.0.0.1:4382/) also opens from `artifacts/review/Sitara-Daybreak/index.html` without a server. Select a tier, step with the arrows and click either image for its original resolution. The films are silent and intercut selected parts of the mission. The views in the game are live.

| Moment | Defect and change | Remaining limits |
| --- | --- | --- |
| Assembly and rollout | Uniform fill flattened the galleries and beams. Six directional sweeps of the fixed hall triangles attenuate indirect light. Moving equipment stays out of the bake. | Narrow moving contacts still depend on the real-time pass. The interior and lifting equipment are reconstructions. |
| Crew | Blank visors missed the instruments. The three live panels feed filtered reflections on the curved pressure visor. Adjusted facial shading and local contrast. A covered native window no longer admits the apron floodlight. | Faces, glove placement, seated posture and suit folds remain visibly modelled. Reflections are approximate. There is no measured pressure-suit deformation model. |
| Ignition | The vent and duct cloud missed the first warm flash. Thicker moving steam catches the launch light. Compare the ground, range and tower shots. | Steam and spray use bounded effects. They do not solve fluid dynamics. Booster contours and interfaces retain the [model uncertainties](../research/geometry.md). |
| Coast and ascent | Distant greenery went black before dawn. The same low humid layer now crosses the terrain and the globe. Cloud edges follow the solar direction. | Regional relief and water masks are approximations. Individual structures and foliage are not surveyed one for one. |
| Orbit | The automatic camera put the stack against a bright disc with the Sun behind it. It now crosses the lit quarter at twilight. A blue atmospheric return reaches the paint and metal. | The directed shot is deliberately reframed. Twilight scattering is an approximation. A single weather field cannot reproduce local meteorology. |
| Custom rocket | A level Follow camera lost most of the globe. The simulated radius and height now set the horizon offset. Eastward cloud drift uses the same latitude correction as the crew flight. | The top of the visible atmosphere is above the ideal geometric horizon. Follow eases out of its tilt correction during steep manual moves. |
| Entry and descent | Compare the night side, heated shield, window and descent through the cloud layer. Check the thermal rim against the dark hull and read the bezel controls. | The existing heating effect is illustrative. Canopy spread and projected chord have [known discrepancies](m2-flyout.md). No new heating or parachute dynamics. |
| Water contact | The ring looked regular and the lingering foam followed the vehicle. Wash now disperses about the actual rotating strike site. Reflected clouds and foam share the sea motion. | The disturbed area, colour and dissipation constants are visual estimates. Forces and wind are unchanged. |
| Recovery | The pale marks on the bags collapsed into white triangles. Both renderers use lit conforming strips, three branches per patch and separate free ends. In the browser, shadows underneath the three carriages move with the live wheel centres. | [Measured outlines and hardware uncertainties](../research/recovery.md#daybreak--envelope-review). The deck crew and fixture are fictional. Receiving crew motion still needs work. |

The web rendering changes include browser-specific effects. The native path uses its own Unreal materials and lenses. The coastal and covered-window corrections run there, along with the shared fabric mesh. No claim of full visual parity or photographic accuracy. The existing audio mixer, grade and capture controls remain in place.

## Playable builds and measurements

Use [Web 34c](http://127.0.0.1:4383/flight.html) from `920b149`. In the [workshop](http://127.0.0.1:4383/hangar.html), open a vehicle, launch it and switch to Follow near cutoff. This package precedes the later burn planner on main. The [launch instructions](../README.md#local-playable-package) also cover the separate Mac archive from `d011233`. The earlier 34b package crossed incompatible WebGPU depth formats during two cabin cuts. In 34c a separate close-up target resolves four colour samples per pixel into the final image for eligible views. Manual cuts refresh moving shadows. Test entry and handover in sequence to check both depth paths.

The browser comparison used 100 presentation intervals apiece in orbit, entry, splashdown and recovery on both WebGPU High and WebGL 2 Low, before and after. Each of the 16 series had a median of 16.7 ms and a 95th percentile of at most 16.8 ms. These are fixed-state, headless samples. Both tiers passed the five exact lighting comparisons on 34c. Very small differences on other runs remain [under investigation](../KNOWN_ISSUES.md).

The native measurements below are active frame intervals in milliseconds at 1280 × 720, with the median GPU sample in the last column. Each arc run covers 2,786 active frames. The longer returns cover 33,186 each. The two returns used different builds and ran alongside other work. Treat them as individual observations.

| Packaged Mac flight | Median | p95 | p99 | Slowest | GPU median |
| --- | ---: | ---: | ---: | ---: | ---: |
| Daybreak · arc High | 7.40 | 12.57 | 14.45 | 68.44 | 4.73 |
| Daybreak · arc Low | 6.53 | 11.15 | 30.14 | 162.69 | 3.81 |
| Daybreak · arc Low repeat | 6.07 | 7.98 | 9.09 | 15.67 | 3.68 |
| Daybreak · full return High | 7.66 | 45.39 | 52.05 | 177.20 | 4.18 |
| Daybreak-2 · full return Low | 6.34 | 32.02 | 38.36 | 205.57 | 3.69 |

The two returns agreed on all 4,829 state samples, recorded commands and events. High had eight active intervals over 100 ms. Low had 22. Its largest spike was during the first crew transfer at tick 5,144,892. The render thread recorded 205.57 ms, the GPU 9.87 ms and the flight core 0.036 ms. The separate observation at tick 234,394 took 204.07 ms. Repeat both presets on the same archive in isolation before attributing these delays to any specific effect. Windows, physical phones and sustained frame rate on other hardware remain unverified.

## Evidence and reproduction

Use the [quiet and storage checks](../AGENTS.md) first. The evidence directories are local and excluded from Git. For the browser before build use `fde9528` with its own mission inputs. Keep both clients on the same pilot data. The two float reference views use a second baseline after the light pass and before the new fabric. They are monocular photographs of separate tests, without calibrated intrinsics. The native comparison starts from the original offscreen renderer.

- Set `BASE` to the local site and `PILOT` to the built native pilot. From web run `ART=../artifacts/light/release-flight-motion node --experimental-strip-types test/flight-motion.mjs --full --both-movies` and `ART=../artifacts/light/release-mission-inserts node --experimental-strip-types test/mission-inserts.mjs` on each build with separate output directories. Use Chrome muted and headless. The media recorder needs ffmpeg and ffprobe.
- Compare each tier with `python3 tests/mission_motion.py gpu OLD_FLIGHT NEW_FLIGHT OLD_INSERTS NEW_INSERTS` from the project root. Replace gpu with gl for Low. Each side has 1,029 flight frames and 240 inserts at 20 Hz, one sample per simulation tick within a cut. The comparison checks each logged field. Only the automatic orbital eye and optics may differ. Midpoint screenshots accompany the clips. Recordings are never substituted for flight state.
- The workshop comparison at 696.4 s starts from the pre-fix 34b coast. Run `node --experimental-strip-types test/workshop.mjs` with ART set, then `python3 tests/workshop_light.py ART_PATH` from the project root. This checks the first blue row beyond the vehicle and clear of the telemetry. At 232 km the old frame crossed near 74% of the image height, the revised one near 34%.
- The extra inserts use the phase chooser, crew camera controls, tow, winches, gate, drain, pressure equalisation and hatch release. The first astronaut is already moving when the last shot starts. In the presentation order the crew close-up follows separation. The orbital reveal, entry, splash and handover follow.
- For the fitted float views run `ART=../artifacts/water/web node --experimental-strip-types test/water.mjs` in web. From the root run `node web/test/bag-survey.mjs` and `python3 tools/compare_floats.py`. The overlay accepts locally held references. The numerical checks use landmarks and the actual rendered geometry.
- Run `PACE=1 node --experimental-strip-types test/mission-shots.mjs` with BASE, PILOT and ART set. The 100-interval samples test presentation in a headless browser. They do not measure GPU time or the cost of exporting a film. For Unreal use `python3 tools/desktop.py --packaged --archive PATH --offscreen --mute --size 1280x720 --demo arc --measure 1`, then repeat with `--low`. Arc is the intentionally unsuccessful orbit case. Run the separate return demonstration to exercise recovery.

[Reference index](../research/reference-guide.md) · [ISRO launch images](https://www.isro.gov.in/chandrayaan3_gallery.html) · [LVM3 footage](https://www.isro.gov.in/ISRO_EN/Mission_LVM3M6_Liftoff_video.html) · [Space centre](https://www.isro.gov.in/SDSC.html) · [Recovery trials](https://www.isro.gov.in/Indian_Navy_ISRO_WelldeckRecovery_Gaganyaan.html) · [Detailed test history](../PROGRESS.md)
