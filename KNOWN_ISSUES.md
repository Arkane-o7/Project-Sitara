# Known issues and untested targets

These are gaps at the starter-kit stage. They do not stop the initial C++ and Blender work. Record the command and actual symptom for new blockers. Close an entry only with evidence.

| ID | Gap | What can proceed now | Evidence needed to close |
| --- | --- | --- | --- |
| ENV-01 | Epic Games Launcher is present. The local probe did not locate Unreal Editor. | Recheck UE_ROOT and local installations. Build the native core, Blender tooling, assets and trace preview. If account access or agreement acceptance is required, report that precise manual dependency. | Compile, open and run the UE project against a recorded engine, SDK and compiler combination. |
| ENV-02 | Emscripten was absent from PATH at inventory time. | Check existing SDK environments, use an authorized project-local free SDK if needed. Keep developing native tests. | Pinned SDK produces a WASM module and browser parity test output. |
| HW-01 | Windows, a low-end PC and specialist devices have no measurements. | Implement low settings, budgets, input fixtures and reproducible benchmark tracks from the start. | Named platform and device results per [quality standards](QUALITY_STANDARDS.md). Keep simulated device validation separate. |
| DATA-01 | The rehearsal brief lacks a validated flight dataset, epoch, atmosphere and site georeferencing. | Run the two-body test and research a consistent scenario with labelled assumptions. | Versioned inputs, source records, sensitivity checks and an independent end-to-end test. |
| ART-01 | No geometry, textures, fonts, audio or engine content are bundled. Internal details can be uncertain. | Author original assets, begin with the scale rig and HLVM3, track evidence and rights. | Reviewed role and camera views, working section geometry and distribution records. |

## Resolved

When an issue closes, move it here or link a dated report documenting the fix and the repeat test.
