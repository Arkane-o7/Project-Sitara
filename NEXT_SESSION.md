# Handoff · M1 launch pad and cabin

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py` for the Mac game. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

M1 G. Add an independently checked coast prediction, surface stop and rotating ground track to the live core. Integrate the map, datums and one-revolution save and restore checks on desktop and browser. Then H replay, title, failure review and all four end-to-end demonstrations See [verification](documentation/m1-ejection.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
