# Known issues and untested targets

These are active gaps. They do not stop the initial C++ and Blender work. Record the command and actual symptom for new blockers. Close an entry only with evidence.

| ID | Gap | What can proceed now | Evidence needed to close |
| --- | --- | --- | --- |
| ENV-01 | UE_5.9 files are appearing under the shared Epic folder, but no Mac editor binary yet. Xcode 26.5 reports MetalToolchain 17F42 uninstalled. `xcrun metal -version` fails. | Recheck UE_ROOT and local installations. Build the native core, Blender tooling, assets and trace preview. If account access or agreement acceptance is required, report that precise manual dependency. | Compile, open and run the UE project against a recorded engine, SDK and compiler combination. |
| ENV-02 | No emcc found. Project-local emsdk 7.0.5 needs Python ≥3.10. Python 3.9 failed at a match statement, retry with Homebrew Python in progress. | Check existing SDK environments, use an authorized project-local free SDK if needed. Keep developing native tests. | Pinned SDK produces a WASM module and browser parity test output. |
| HW-01 | Windows, a low-end PC and specialist devices have no measurements. | Implement low settings, budgets, input fixtures and reproducible benchmark tracks from the start. | Named platform and device results per [quality standards](QUALITY_STANDARDS.md). Keep simulated device validation separate. |
| DATA-01 | [Integrated trajectory](documentation/m1-ascent.md) passes under estimated conditions. Varying thrust by 1% causes a miss. G1 hardware, winds and site elevations remain uncertain. | Improve flight guidance, compare imagery and refine sensitivity. | Independent evidence bounds and feedback tests. |
| ART-01 | Original vehicle and tower recipes pass interchange tests. The [contour audit](documentation/m0-contours.md) improves the initial asset. Verify G1 paint and author camera-ready finishes, cabin, site, working service release, section caps and audio. Internal details can be uncertain. | Author original assets, begin with the scale rig and HLVM3, track evidence and rights. | Reviewed role and camera views, working section geometry and distribution records. |
| WEB-01 | Preview uses an explicitly labelled native test CSV and approximate lighting. The JS chunk is 943 kB. Sections are open and axis-based. | Profile, build caps and arbitrary planes, load data on demand and bring in the live core. | Parity, profile, cut topology, mobile and keyboard evidence. |

## Resolved

When an issue closes, move it here or link a dated report documenting the fix and the repeat test.
