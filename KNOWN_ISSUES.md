# Known issues and untested targets

These are active gaps. They do not stop the initial C++ and Blender work. Record the command and actual symptom for new blockers. Close an entry only with evidence.

| ID | Gap | What can proceed now | Evidence needed to close |
| --- | --- | --- | --- |
| HW-01 | Windows, a low-end PC and specialist devices have no measurements. | Implement low settings, budgets, input fixtures and reproducible benchmark tracks from the start. | Named platform and device results per [quality standards](QUALITY_STANDARDS.md). Keep simulated device validation separate. |
| DATA-01 | [Integrated trajectory](documentation/m1-ascent.md) passes under estimated conditions. Varying thrust by 1% causes a miss. G1 hardware, winds and site elevations remain uncertain. | Improve flight guidance, compare imagery and refine sensitivity. | Independent evidence bounds and feedback tests. |
| ART-01 | [Capsule reconstruction](documentation/m1-capsule.md) front landmarks meet targets. Rear 6.77 px median on 320 px exceeds the target. The shroud mechanism, actual G1 fittings and crew layout are unresolved. | Keep the reconstruction labelled. Check a third view, hardware and livery, seat, launcher interfaces, service release and sections. | Matched role and camera reviews, physical and import checks and distribution records. |
| WEB-01 | [Live inspection](documentation/m1-web-inspect.md) works with browser and native bridge, with 100 cuts per preset. Renderer chunk 921 kB. | Keep the input and memory tests. Add timeline inspection and measure real hardware. | Historical behaviour, clean package and device measurements. |
| ART-02 | [Revised SLP](documentation/m1-apron.md) improves three views. m625 near maximum 2.35%, rear median 1.10% and P21 misses remain. Steel endpoints, vegetation, true pad heading, galleries, trench and FLP structures unresolved. | Check service sweep, further camera references, both sides of the pad, dawn lighting and regional detail. | Matched photos, motion, terrain and hardware checks for both LODs. |
| UE-01 | [Unreal inspector](documentation/m1-inspect.md) passed high and low keyboard sequences on Mac. Pointer drags and device input need exercise. Missing complete engineering suite, title, crew, launch effects and sound. | Continue connected M1 controls and effects. | Four runs, package and named devices. |
| DATA-02 | [Cloud imagery](research/earth.md) NASA EOImages timed out and replacement URL returned 404. Current coverage is illustrative. | Continue synthetic clouds and test alternate open atmospheric observations. | Independent cloud comparison, consistent moving wind and storm presets. |

## Resolved

When an issue closes, move it here or link a dated report documenting the fix and the repeat test.

- ENV-01 and ENV-02 · 27 December 2026. UE 5.9 compiled, launched, rendered both LODs and passed controller and state checks. Emscripten 7.0.5 compiled the browser worker and passed the C++ suite, Chrome and cross-load tests. See [client verification](documentation/m0-desktop.md).
