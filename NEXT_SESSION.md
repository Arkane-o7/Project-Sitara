# Handoff · M0 runtime and geometry

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. At the first check the drive had about 175 GB free and Unreal was still installing. Allow for remaining installer writes.

Run `npm --prefix web run preview` and open 127.0.0.1:4173. See [README](README.md) for clean preparation and [interactive validation](documentation/m0-browser.md). Rebuild the native CMake target and run CTest before modifying physics. Current preview is interactive, but the orbit is a labelled recording of the native fixture.

## Now

Build a live flight view on the typed pilot worker. Run `npm --prefix web run flight` on port 4174 for the loopback path, and `python3 tests/pilot.py build/native/pilot artifacts/flight/pilot.json` followed by `cd web && node test/bridge.mjs`. Recheck the editor, Metal download and SDK. Finish the Sentinel-2 site comparison before judging geographic fidelity. See [verification](documentation/m0-session.md). Check [issues](KNOWN_ISSUES.md) and installer progress. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
