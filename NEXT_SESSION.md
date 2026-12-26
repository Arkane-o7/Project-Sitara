# Handoff · M1 launch pad and cabin

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py` for the Mac game. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Continue M1 step B. Review the pressure vessel, crew opening, seat orientation and service-module interface using G29 and G30 and images from the 2026 tests. Build the cabin and controls. Then capped inspection, moving air, local scenery, sound, title and all four M1 demonstrations. See [verification](documentation/m1-earth.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
