# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/pad-abort` in the separate .local/crew-loop checkout until the playable changes are verified. The earlier hold expired. Always recheck it.

Finish the Mac regression batch. Regenerate the internally corrected vehicle with tools/desktop_data.py and tests/desktop_data.py with no active UE session. Verify escape on High and Low again. Then use the thirteen ES outlets and true motor forces for directed exhaust and location-dependent sound. Recheck the physical lighting at MET 12 to 25 and dawn recovery. Revisit the failed land case in the clients. Continue with interactive, skippable assembly, rollout and fueling and the remaining M2 gates.

Digest 3688a2e4, escape 3, vehicle 9, mission 9, propulsion 6. Preserve artifacts/pass/reference-{3e0,9987,84d3,8067,be88} and earlier ordinary flights. Use python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/grid-full and --exercise for artifacts/grid-early. Compare python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/escape-pair then all eight with tests/phase_starts.py --day artifacts/grid-full --short artifacts/grid-early --escape artifacts/escape-pair. Check compatibility with reference-be88/recovered.sitara. Run build/native/pad_escape, build/native/escape_run and python3 tests/escape_run.py build/native/escape_run. Both raw traces show real outcomes.

Launch the branch development client with `python3 tools/desktop.py --mute` or open /flight.html on port 4176. P, 8, Enter, N, confirm twice, N and 3 for escape. Also use 5 for parachutes, 6 for daylight afloat, 3 for the third night, 4 for stern handoff and 7 for the report. J opens automatic checkpoints from Earth. U then J reaches them during desktop flight. Recheck `python3 tools/desktop.py --mute --offscreen --escape-test` also with `--low --size 1024x576`. Compare `artifacts/ue/offscreen/escape` 08–15 and the two browser profiles in `artifacts/escape/web/` before and after. Use web/test/escape.mjs on the prepared site.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep the articulated grids and 13 socket pairs in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

Main at 721ac97 has the verified recovery development build and browser preview port 4173. Its standalone Mac archive artifacts/package/focus and reference-d925 predate that work. Keep artifacts/package/isolated and reference-9c for M1 and the other saved reference pilot directories. Radio pilots are in the main checkout build/r-native and build/r-wasm. See [verification](documentation/m2-grids.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
