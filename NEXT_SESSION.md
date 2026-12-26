# Handoff · Live launch and desktop integration

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Allow for the remaining Unreal installer writes.

Run `npm --prefix web run flight` and open http://127.0.0.1:4174/flight.html for the rehearsal, or / for the separate inspection lab. See [README](README.md) for clean preparation. Rebuild the native CMake target and run CTest before modifying physics.

## Now

Recheck UE source and build SitaraEditor, verify the calibration rig and native snapshot in an actual game. Keep the assembly packer and UE draft separate until tested. Then connect a walk from pad to crew arm, improve site lighting and engine effects, replace the browser bridge as soon as emcc is ready. See [verification](documentation/m1-browser-flight.md). Check [issues](KNOWN_ISSUES.md) and installer progress. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
