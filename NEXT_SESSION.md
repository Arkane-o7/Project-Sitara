# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/crew-loop` in the separate .local/crew-loop checkout until the playable changes are verified. The earlier hold expired. Always recheck it.

Complete the return console on desktop and web. ReturnPanel.cpp and its hooks are in progress in this checkout. The live desktop controls still need their own offscreen demonstration. Wire the in-progress web markup and dispatch helpers to a keyboard and touch panel, verify the assembled output in the browser, then add fast validated bookmarks, visual ascent-to-recovery coverage, the first abort and the other M2 gates. The reference launch command still targets the earlier packaged systems build.

The [matched pilots](documentation/m2-flight-agreement.md) use 900e8c69. Keep artifacts/verified-flight and bounded-flight, validated-short and homeward for comparison. Flight phase saves are direct command histories. The day-three sequence uses SI_WINDOW 1, 3 at 176438. Do not use old 09905b60 bookmarks. Follow the new measured exercise boundaries in tests rather than the first-probe reports. Reproduce via tests/mission.py and both pilots with --restore orbit entry afloat recovered.

The Unreal editor game is built offscreen in the feature checkout. Check [radio](documentation/m2-radio-controls.md) and [attitude](documentation/m2-guide.md) on both clients, including keyboard, focus, short narrow display and both lighting edges. Use actual returned labels and times. Review the visibly stepped coast at the 7.80° N 49.40° E window capture. Prioritize flight readability and enough world detail from the camera.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

Preserve the main checkout's Mac systems archive in artifacts/package/focus, reference-d925, M1 artifacts/package/isolated and reference-9c. The main web distribution and local game still use d925. The matching radio pilots are in the main checkout's build/r-native and build/r-wasm. See [verification](documentation/m2-flight-agreement.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
