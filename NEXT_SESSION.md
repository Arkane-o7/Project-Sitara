# Handoff · M1 launch pad and cabin

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py` for the Mac game. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Connect the browser rehearsal to the same director and vehicle desk protocol. The first browser check returned role 1 after K. Use the native input sequence in `Control.cpp` as the expected result. Compare key ticks against `artifacts/ue/control` and `control-low`. Then continue M1 camera, orbital map, save, title and demonstrations. See [verification](documentation/m1-control.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
