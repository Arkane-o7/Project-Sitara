# Handoff · Live launch and desktop integration

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Allow for the remaining Unreal installer writes.

Run `npm --prefix web run flight` and open http://127.0.0.1:4174/flight.html for the rehearsal, or / for the separate inspection lab. See [README](README.md) for clean preparation. Rebuild the native CMake target and run CTest before modifying physics.

## Now

Verify the Unreal game and browser WebAssembly probe against native, then connect lift and cabin traversal. Check m625 near and m631 far errors against a better resolved view. See [verification](documentation/m1-pad.md). Check [issues](KNOWN_ISSUES.md) and installer progress. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
