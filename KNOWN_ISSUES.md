# Known issues and untested targets

These are active gaps. They do not stop the initial C++ and Blender work. Record the command and actual symptom for new blockers. Close an entry only with evidence.

| ID | Gap | What can proceed now | Evidence needed to close |
| --- | --- | --- | --- |
| ART-ES | [Crew escape exterior](research/geometry.md) is fitted to illustrations. Aft-side paint, mount angles and exact crewed hardware remain estimates. | Inspect the folded configuration in both clients. | Independent integrated views, marking review, and separate abort motion and effects tests. |
| HW-01 | Windows, a low-end PC and specialist devices have no measurements. | Implement low settings, budgets, input fixtures and reproducible benchmark tracks from the start. | Named platform and device results per [quality standards](QUALITY_STANDARDS.md). Keep simulated device validation separate. |
| DATA-01 | [Integrated trajectory](documentation/m1-ascent.md) passes under estimated conditions. Varying thrust by 1% causes a miss. G1 hardware, winds and site elevations remain uncertain. | Improve flight guidance, compare imagery and refine sensitivity. | Independent evidence bounds and feedback tests. |
| ART-01 | [Capsule reconstruction](documentation/m1-capsule.md) front landmarks meet targets. Rear 6.77 px median on 320 px exceeds the target. The shroud mechanism, actual G1 fittings and crew layout are unresolved. | Keep the reconstruction labelled. Check a third view, hardware and livery, seat, launcher interfaces, service release and sections. | Matched role and camera reviews, physical and import checks and distribution records. |
| WEB-01 | [Coast and limb](documentation/m1-limb.md) passed nine fixed views. Differences in shade, exposure and trees remain. Renderer chunk 921 kB. | Check foreground and map lighting, mobile scaling and download sizes. | Clean package, physical touch and low-end device measurements. |
| ART-02 | [Launch comparison](documentation/m1-plume.md) corrects spray banks. Early light, billows, long trail, stairs, pipework and foliage still approximate. [Tower review](documentation/m1-apron.md) m625 near maximum 2.35%, rear median 1.10% and P21 misses remain. FLP pending. | Continue reference comparisons and correction. | Both presets, moving hardware, terrain and photos. |
| UE-01 | [Mac and browser replay](documentation/m1-replay.md) verified seeking, failure branches and recovery. Desktop title, full camera and crew controls, physical control room, long seeks and shot editor pending. | Implement the title, camera direction and four M1 evidence runs. | Demonstrations, package and named devices. |
| DATA-02 | [A18 historical coverage](research/earth.md) now available, packed and confirmed in both engines. Fixed-height layer, uniform advection and global shadows remain approximate. | Check against independent observations and build scenario weather. | Multi-height wind, storm presets, regional appearance and motion. |
| SND-01 | [Acoustics](research/acoustics.md) are original estimates. Compact sources, bounded range, limited occlusion and pitch shifting. No calibrated SHAR microphones. Radio speech, localization and score missing. | Add a real call delivery model, bilingual presentation and inspect audible controls. | Source review, languages, communication faults, stereo equipment and export sync. |
| ART-03 | [LV 7](documentation/m1-ejection.md) opens and fires on both tiers. Motion residuals M4 3.92/9.65%, M5 5.19/8.28%, M6 3.41/7.78%. Unknown HS200 geometry and impulse. | Find an independent trajectory angle and camera evidence. Improve joint forms and plume width without changing the measured stack dimensions. | Matched views, calibrated optics, revised clearance sweep and documented uncertainty. |
| MAP-01 | [Both globe clients](documentation/m1-map-web.md) assume fixed configuration, two geometric horizon stations and a passive body. The browser detector matched 2003/2040 visible samples. | Add the M2 descent model and M4 radio, burn and dispersion assumptions. Check occlusion and thin lines on real mobile screens. | Playback versus forecast residuals, contact and splash region tests. |

## Resolved

When an issue closes, move it here or link a dated report documenting the fix and the repeat test.

- ENV-01 and ENV-02 · 27 December 2026. UE 5.9 compiled, launched, rendered both LODs and passed controller and state checks. Emscripten 7.0.5 compiled the browser worker and passed the C++ suite, Chrome and cross-load tests. See [client verification](documentation/m0-desktop.md).
