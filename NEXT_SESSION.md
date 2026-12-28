# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/pad-readiness` in the separate .local/crew-loop checkout until the playable changes are verified. The earlier hold expired. Always recheck it.

Main has [receiving motion revision 4](documentation/m2-transfer.md#receiving-motion-revision-4). Reconcile the parallel pad work with these changes without rewriting either branch. Refresh the native and WASM pilots, both recovery GLBs, STRM packs and Unreal module as a set. Keep seven segments per person. Repeat the motion, glove and clearance checks, then inspect the daylight and night deck. Next crew review should cover attendant responses and face movement. Local evidence is under artifacts/suit-v4.

Verify the integrated build after the merge. Rebuild both clients on main, verify the public source SHA and check the live preview. Use feature/pad-readiness for the measured vegetation and assembly site. Pin red, NIR, scene class and ESA cover data first. Compare the two dates and the actual inland view before implementing SVAB readiness, rollout and propellant loading.

Digest ca8b66ed, environment 3, escape 3, vehicle 9, mission 9, propulsion 6. Preserve artifacts/pass/reference-{3e0,9987,84d3,8067,be88,3688} and earlier ordinary flights. Use python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/rail/full and --exercise for artifacts/rail/early. Compare python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/rail/escape then all eight with tests/phase_starts.py --day artifacts/rail/full --short artifacts/rail/early --escape artifacts/rail/escape. Check compatibility with reference-3688/recovered.sitara. Run build/native/pad_escape, build/native/escape_run and python3 tests/escape_run.py build/native/escape_run. Both raw traces show real outcomes.

Launch the branch development client with `python3 tools/desktop.py --mute` or open /flight.html on port 4175. Port 4176 retains the previous 3688a2e4 physical model. P, 8, Enter, N, confirm twice, N and 3 for escape. Also use 5 for parachutes, 6 for daylight afloat, 3 for the third night, 4 for stern handoff and 7 for the report. J opens automatic checkpoints from Earth. U then J reaches them during desktop flight. Recheck `python3 tools/desktop.py --mute --offscreen --escape-test` also with `--low --size 1024x576`. Compare `artifacts/ue/offscreen/escape` 08–15 and the two browser profiles in `artifacts/escape/web/` before and after. Use REF=../artifacts/revisit/native/flight.json node test/escape.mjs in web on the prepared site. Run python3 tests/escape_light.py and compare the review frames.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep the articulated grids and 13 socket pairs in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

The registered launcher and revised crew are integrated on feature/pad-abort. Verify a clean main and rebuild before relying on port 4173 for the registered launcher. Its standalone Mac archive artifacts/package/focus and reference-d925 predate that work. Keep artifacts/package/isolated and reference-9c for M1 and the other saved reference pilot directories. Radio pilots are in the main checkout build/r-native and build/r-wasm. See [verification](documentation/m2-receipt.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
