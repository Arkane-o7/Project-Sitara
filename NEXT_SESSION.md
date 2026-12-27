# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/recovery-world` in the separate .local/crew-loop checkout until the playable changes are verified. The earlier hold expired. Always recheck it.

Build the visible deck team, cradle transfer and crew extraction against simulation/src/egress.cpp and the live hatch. Check the hatch axis against each seat and the collar, use real suit and transfer references and verify both clients. Preserve the shipped well sweep and close-up G11 review. Check night views for 4 and 7 and watch the wet edge near the fenders. G109/G108 defects are listed in documentation/m2-ship-view.md. If other work is blocked take automatic recovery saves, playable readiness and the first abort in M2.

Current recovery pack 4 and water pack 3, digest 1e1f8197. Use artifacts/well-full and artifacts/well-early for tests/phase_starts.py --day and --short. Their native and WASM reports, four fresh restores and every phase resume agree exactly. Keep the previous ea3e9da0 boat-full, boat-early and 900e8c69 verified-flight, bounded-flight, validated-short and starter folders for compatibility tests. Rebuild references in a fresh location after any data revision. tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/well-full and --exercise for well-early.

In the branch checkout run `python3 tools/desktop.py --mute` or open local port 4175 /flight.html. P then 5 for parachutes, 6 for daylight afloat, 3 for the third night, 4 for stern handoff, 7 for the final state. Enter, 1 for real time, N to control. Source for cover, chutes, inflated bags, waves optical slopes, boat, swimmer, collar, tow, ship, gate and support is shared. Keep the title and descent checks on both detail settings. The main checkout's older standalone archive predates these changes. Automatic recovery saves, first abort, playable readiness and visible crew extraction and night lighting remain open.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

Preserve the main checkout's Mac systems archive in artifacts/package/focus, reference-d925, M1 artifacts/package/isolated and reference-9c. Main has the verified e958cdb title, recording and return UI. Its built preview runs on port 4173 while the recovery branch runs on 4175. The matching radio pilots are in the main checkout's build/r-native and build/r-wasm. See [verification](documentation/m2-ship-view.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
