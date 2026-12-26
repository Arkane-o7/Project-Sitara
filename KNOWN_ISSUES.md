# Known issues and untested targets

These are active gaps. They do not stop the initial C++ and Blender work. Record the command and actual symptom for new blockers. Close an entry only with evidence.

| ID | Gap | What can proceed now | Evidence needed to close |
| --- | --- | --- | --- |
| ENV-01 | Editor binary and Apple Metal 32023.883 now present. `Build.sh SitaraEditor Mac Development` failed RulesError on missing UnrealEditor target in UE5Rules. Engine sources still arriving. | Check Engine/Source/UnrealEditor.Target.cs and retry after installation advances. Use native and web tests meanwhile. | Compile and run the UE scene and compare telemetry and geometry. |
| ENV-02 | SDK 7.0.5 reached the ARM64 compiler download. No working emcc yet. | Temporary native client via an opt-in local bridge. | Pinned SDK produces a WASM module and browser parity test output. |
| HW-01 | Windows, a low-end PC and specialist devices have no measurements. | Implement low settings, budgets, input fixtures and reproducible benchmark tracks from the start. | Named platform and device results per [quality standards](QUALITY_STANDARDS.md). Keep simulated device validation separate. |
| DATA-01 | [Integrated trajectory](documentation/m1-ascent.md) passes under estimated conditions. Varying thrust by 1% causes a miss. G1 hardware, winds and site elevations remain uncertain. | Improve flight guidance, compare imagery and refine sensitivity. | Independent evidence bounds and feedback tests. |
| ART-01 | Original vehicle and tower recipes pass interchange tests. The [contour audit](documentation/m0-contours.md) improves the initial asset. Verify G1 paint and author camera-ready finishes, cabin, site, working service release, section caps and audio. Internal details can be uncertain. | Author original assets, begin with the scale rig and HLVM3, track evidence and rights. | Reviewed role and camera views, working section geometry and distribution records. |
| WEB-01 | [Live flight](documentation/m1-browser-flight.md) uses an opt-in local native bridge. The separate lab uses the recorded ideal orbit, with open axis cuts. Shared chunk 920 kB. | Improve site and plume rendering, add live capped sections, profile, test WASM and real devices. | Cross-runtime checks, cuts, frame distribution and device evidence. |
| ART-02 | [SLP revision 2](documentation/m1-pad.md) has two mast residuals outside the photo target. Fixed service leaves, lift movement, hatch gap, trench, ground registration, atmosphere, coast seam, trees, FLP and lighting remain open. | Check further angles and test walking and moving interfaces. | Independent landmark comparisons, unblocked traversal and review of both LODs. |

## Resolved

When an issue closes, move it here or link a dated report documenting the fix and the repeat test.
