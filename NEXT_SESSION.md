# Handoff · M1 launch pad and cabin

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py` for the Mac game. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Mac M1 is playable with `python3 tools/desktop.py --packaged`. All nine controller proofs verified in `artifacts/package/checks/isolated/offscreen`. Keep `build/native` and `build/wasm` unchanged during M1 timing. `tools/flight_bench.py time --archive artifacts/package/isolated --offscreen --resume` is followed by the separate `--coast` proof and time. Check `artifacts/pass/isolated-*-off.log`. Uncommitted `watch` test changes are needed for that. Compare, inspect and report results. Windows, full graphics residency and displayed frame latency are still open.

M2 is in `build/orbit` and `build/orbit-wasm`. Connect the cabin data and actions 21 and 22 to the desktop and browser without losing power interlocks or paused inspection. Add communications passes, ground response, attitude duties and return. Compare solar geometry against agency views. Keep `artifacts/package/isolated` for prior-model recordings. See [verification](documentation/m2-habitat.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
