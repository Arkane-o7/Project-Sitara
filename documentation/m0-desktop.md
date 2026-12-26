# M0 · Shared client verification · 27 December 2026 local

## Reproduce

From [the build instructions](../README.md) prepare the C++ Release library, WASM module, GLBs, desktop packs and browser build. Run one Unreal automation process at a time as it uses a shared screenshot directory. The ordinary launch has no unattended input.

```sh
python3 tests/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --probe
python3 tools/desktop.py --low --probe
python3 tools/desktop.py --keys
python3 tests/desktop_mesh.py artifacts/ue/high/probe.log artifacts/ue/low/probe.log
blender -b --factory-startup --python-exit-code 1 --python blender/calibration.py -- build/assets/rig.glb artifacts/ue/cal
python3 tests/portable.py
python3 tests/long_save.py artifacts/wasm/long.save
# Start npm --prefix web run preview in another terminal first.
(cd web && export ART=../artifacts/wasm && node test/cross-runtime.mjs && node test/flight.mjs && node test/handling.mjs && node test/persistence.mjs)
python3 tests/parity.py --wasm artifacts/wasm/high.json artifacts/wasm/low.json
```

Host M4 Max, 36 GB, macOS 27.3 arm64. UE 5.9.0, changelist 61469031, Xcode 26.5, Metal 32023.883. Blender 5.1.2. CMake 4.2.3, Emscripten 7.0.5 and bundled Node 24.19.0 for the portable build. Chrome 159 via Playwright, with native Metal WebGPU and separate forced WebGL 2. Tests use isolated profiles. Clean CMake trees `build/proof-native` and `build/proof-wasm` each passed 7/7 including the independent [ideal orbit](m0-orbit.md), repeat, reduced speed, mechanics, session, ascent and client checks. The SDK warning about shared libraries does not apply to this static CMake build. See `artifacts/foundation/clean.log`.

## Mac client

Before the engine installation finished the rules compiler could not find the editor target and then xxhash. Both arrived. The first module linked against a library targeting macOS 26.5. Setting both builds to 14 exposed unavailable floating point from_chars. The strict classic-locale parser now handles all 27 bridge transactions including malformed inputs. The linker warning is gone. First launch needed several minutes for initial shader and module preparation. A duplicate cold probe was stopped. The first controller log showed two EnhancedInput errors. Setting the game input classes fixed them. Subsequent runs include no errors. Unused editor plugin warnings still occur. The minimum deployment setting does not establish compatibility with older Macs.

STRM version 2 converts east, north, up metres into north, east, up centimetres. The loader validates indices and lengths and uses one movable component per part. We check the re-read vertices, entity roots and socket offsets. Three orthogonal axes, gauge and a visible 01 travel with the rig. At ticks 0 and 90 a marker rotates from (1, 2, 3) to (−2, 1, 3) ENU m. Blender recalculates both from the imported socket. Unreal reports (200, 100, 300) and (100, −200, 300) cm. The glTF loader and 90° lab check return (1, 3, −2) and (−2, 3, −1) m. The marker and readable 01 agree visually. The turn is an explicit metrology test driven by clock time. Separate live flight checks follow the capsule, west booster and arm.

| Actual game probe | High | Low |
| --- | --- | --- |
| UE sections / distinct part and surface pairs | 228 / 81 | 210 / 71 |
| Maximum combined surface extent difference | 0.00613 mm | 0.00494 mm |
| UE maximum origin difference from independent SI transforms | 0.00706 mm | 0.00706 mm |
| WebAssembly browser maximum origin difference | 0.000017 mm | 0.000017 mm |

Both UE runs agreed exactly with the native line client at 11 snapshots from tick 0 through tick 177000, including 21 events and 30 tracked positions with a 0.1 mm pose budget. The other three position checks exclude a landed booster. Engine-level input injection passed 11 presses through the real player controller, switching views during pause and resuming a hold. This does not exercise OS keyboard layout, physical mouse or gamepad. Inspect `artifacts/ue/{high,low,keys,cal}/`, `artifacts/foundation/components.jpg` and `low.jpg`. The original view in `artifacts/ue/initial-scenes` clipped the mount and had poor instrument contrast. We changed the framing and added translucent backings, moved orbital data off the pad and distinguished pause from hold. The hints still overlap the bottom of the rig. Clean second and fourth frames show the unoccluded model.

## Portability

WebAssembly runs the same C++ and receives only player commands. Native and WASM platform math first differed in the final bits of inclination. Exact native comparisons are still enforced. For the separate portable check require equal discrete state, command ownership, tick and event order, position error under 0.001 m, velocity error under 0.00001 m/s and additional scalar checks at relative 1e−10 or absolute 1e−6. This is tighter than the [M1 allowance](../QUALITY_STANDARDS.md). The ideal orbit is also checked independently in each build.

| Run | Checks around event ticks | Largest distance, m | Largest speed vector error, m/s | Outcome |
| --- | --- | --- | --- | --- |
| Nominal | 42 | 2.88e−7 | 3.16e−10 | Orbit |
| 30 s hold | 39 | 3.44e−8 | 2.14e−11 | Orbit |
| Cutoff at 550 s | 30 | 0 | 6.05e−13 | Failed |

Checkpoints include the ticks immediately before, on and after each post-command transition. Save exchange in both directions returned the same destination state as direct simulation. The browser probe passed both detail levels on all 11 frames with the 21 events. WebGPU, forced WebGL 2 and a phone viewport passed held launch to verified orbit at tick 178142. The real-time controls and two-branch test passed. The native bridge remains available to compare the same rendering path.

A 142355-byte recording with 4096 rate commands originally caused a WASM out-of-bounds error when the automatic JS argument converter used the stack. Heap allocation and guaranteed release fixed the failure. Chrome, Node and native re-encoded the same bytes. Chrome rejected the damaged version and started fresh without changing that slot. See `artifacts/wasm/{long-before.log,heap.log,latest.log,high.json,low.json}` and associated captures. Runtime notices travel with the web pack.

**M0 outcome.** The two clients and authored rig now meet the foundation comparison. This is a Mac development game with a black environment, diagnostic lighting and shortcut boarding. No shipping package, independent hardware claim, walk, full interactive cabin, desktop saves, Earth in Unreal, sound, reentry or M1 completion yet. Next connect physical traversal, ground and flight rendering.
