# Known issues and untested targets

These are active gaps. They do not stop the initial C++ and Blender work. Record the command and actual symptom for new blockers. Close an entry only with evidence.

| ID | Gap | What can proceed now | Evidence needed to close |
| --- | --- | --- | --- |
| HW-01 | Windows, a low-end PC and specialist devices have no measurements. | Implement low settings, budgets, input fixtures and reproducible benchmark tracks from the start. | Named platform and device results per [quality standards](QUALITY_STANDARDS.md). Keep simulated device validation separate. |
| DATA-01 | [Integrated trajectory](documentation/m1-ascent.md) passes under estimated conditions. Varying thrust by 1% causes a miss. G1 hardware, winds and site elevations remain uncertain. | Improve flight guidance, compare imagery and refine sensitivity. | Independent evidence bounds and feedback tests. |
| ART-01 | Original vehicle and tower recipes pass interchange tests. The [contour audit](documentation/m0-contours.md) improves the initial asset. Verify G1 paint and author camera-ready finishes, cabin, site, working service release, section caps and audio. Internal details can be uncertain. | Author original assets, begin with the scale rig and HLVM3, track evidence and rights. | Reviewed role and camera views, working section geometry and distribution records. |
| WEB-01 | WebAssembly worker and cross-load checks passed. The separate lab uses recorded ideal orbit and open cuts. Shared renderer chunk 920 kB. | Add integrated inspection and profile. | Capped cuts, clean package and device measurements. |
| ART-02 | [SLP revision 2](documentation/m1-pad.md) has two mast residuals outside the photo target. Fixed service leaves, lift movement, hatch gap, trench, ground registration, atmosphere, coast seam, trees, FLP and lighting remain open. | Check further angles and test walking and moving interfaces. | Independent landmark comparisons, unblocked traversal and review of both LODs. |
| UE-01 | [Mac development game](documentation/m0-desktop.md) runs a live rehearsal with shortcut boarding and three cameras. Black environment and diagnostic lights. Controller test uses engine events. | Build out terrain, lighting, Earth, first person and cabin. | Full M1 runs on the primary desktop client, real controls and packaging. |

## Resolved

When an issue closes, move it here or link a dated report documenting the fix and the repeat test.

- ENV-01 and ENV-02 · 27 December 2026. UE 5.9 compiled, launched, rendered both LODs and passed controller and state checks. Emscripten 7.0.5 compiled the browser worker and passed the C++ suite, Chrome and cross-load tests. See [client verification](documentation/m0-desktop.md).
