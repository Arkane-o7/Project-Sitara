# Handoff · M1 launch pad and cabin

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py` for the Mac game. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Retain the [service module survey](documentation/m2-service-survey.md) camera. Rebuild SM with six main faces and two five-leaf arrays. Fit ten boards and two yokes inside the straight shroud. Preserve the five existing nozzle sockets until stronger layout evidence. Compare fully deployed and folded states in both clients. Avoid treating the gross board area as a measured active area.

M1 controller flights verified. Keep build/native and build/wasm intact while the six sustained timings in artifacts/pass/isolated-coast-time-off.log finish. Run python3 tools/frame_report.py artifacts/package/checks/isolated/offscreen after this, inspect watch captures, retest windowed manual-low and hold-low. Current Mac launch is python3 tools/desktop.py --packaged. Preserve earlier archive artifacts/package/isolated for old recordings.

Systems clients are in progress. Current TypeScript passes static checks. The old preview failed web/test/systems.mjs for absent habitat as expected. Test F4 and --demo systems after refreshing both pilots and rebuilding the editor. web-data has the new WASM pilot for development, preview still has M1. Do not run concurrent GPU tests with the coast benchmark. See [verification](documentation/m2-service-survey.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
