# M0 · Metre-scale rehearsal assembly · 2026-12-27

**Checkpoint** Author the first inspectable HLVM3, pad and calibration packs. Q02, Q10, Q11, Q18, Q34, Q35 and Q37. macOS 27.3 arm64, M4 Max, 36 GB, Blender 5.1.2 factory startup, Cycles CPU neutral review. No third-party art in these files. [Evidence and design estimates](../research/geometry.md) and [credits](../assets/credits.csv).

Run from the root with `python3 tools/assets.py --review artifacts/m0/final`, then `python3 tools/assets.py --out build/recheck` and `diff build/assets/assembly.json build/recheck/assembly.json`. Both runs include `python3 tests/asset.py` on the emitted pack. The asset check first failed on the missing manifest. The scale and topology check reads the GLB positions, indices and extras, including reversed-edge pairs on closed shell layers.

| Check | Observed | Result |
| --- | --- | --- |
| CAL | 1 m, 01 index and socket (1, 3, −2) after export | Pass for interchange |
| Vehicle only | Base 0, tip 53 m, two distinct HS200s, all seven components exported with closed designated shells | Pass |
| Rebuild | Identical sidecars including 5 file hashes. Vehicle 156,264 triangles and 4,842,180 bytes, low 60,440 and 1,715,840. Pad 17,672 and 857,652, low 7,256 and 383,144 | Pass |
| Clearance | Initial overhead beams reached 1.045 m north, failing 2.5 m keep-out. Moved the tips back and reran on both LODs | Pass for fixed structure and 90° arm, excludes detachable services and mount |
| Neutral renders | Inspected files below. Early materials and incomplete site | Development only |

**Front and perspective** in `artifacts/m0/final/` show paired white shoulders and the reduced escape mast cross-section, a visible 01/02 distinction and shallow hardware relief. Fasteners read in `joint.png`. In `side.png` the arm terminates at the shroud, the gantry now clears it, but the rails are hard to read against the truss. `section.png` shows two domed C32-G volumes with a void between. The diagnostic is an open bisection, no claim of runtime section caps. The engine plumbing, markings, hatch, finishes, wear, interior and tower require further work. No gameplay, performance, flight or UE import validation here. Next check the rig, export and changing numerical trace in a runtime.
