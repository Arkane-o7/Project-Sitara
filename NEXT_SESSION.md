# Handoff · M0 runtime and geometry

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. At the first check the drive had about 175 GB free and Unreal was still installing. Allow for remaining installer writes.

Run `npm --prefix web run preview` and open 127.0.0.1:4173. See [README](README.md) for clean preparation and [interactive validation](documentation/m0-browser.md). Rebuild the native CMake target and run CTest before modifying physics. Current preview is interactive, but the orbit is a labelled recording of the native fixture.

## Now

Run `cmake --build build/native && ctest --test-dir build/native --output-on-failure`. Use the mechanics in an integrated launch. Start with the failing local `python3 tests/ascent.py build/native/ascent` and build the shared API. Recheck prerequisites in `.local/` and UE_5.9. See [verification](documentation/m0-mechanics.md). Check [issues](KNOWN_ISSUES.md) and installer progress. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
