# Handoff · M1 launch pad and cabin

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py` for the Mac game. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

M1 H. Launch `python3 tools/desktop.py --packaged` on Mac. Current checks use `--archive artifacts/package/isolated`. Run `python3 tools/flight_bench.py proof --archive artifacts/package/isolated --offscreen --resume` if interrupted. The log `artifacts/pass/isolated-proof-off.log` shows current progress, High passed. Run `compare` and `python3 tests/flight_matrix.py artifacts/package/checks/isolated/offscreen`, then `time --resume` with the same archive and offscreen flag. Add a long exterior coast workload. Keep `build/native` and `build/wasm` fixed while testing. Prepare the M2 systems and orbit model separately. Offscreen timings do not include display presentation. See [verification](documentation/m1-demonstrations.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
