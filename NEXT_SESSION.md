# Handoff · M0 runtime and geometry

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. At the first check the drive had about 175 GB free and Unreal was still installing. Allow for remaining installer writes.

Run `npm --prefix web run preview` and open 127.0.0.1:4173. See [README](README.md) for clean preparation and [interactive validation](documentation/m0-browser.md). Rebuild the native CMake target and run CTest before modifying physics. Current preview is interactive, but the orbit is a labelled recording of the native fixture.

## Now

Recheck `python3 tools/storage.py` and the `UE_5.9` editor, Metal toolchain and Emscripten. 19.12 GB counted at last check, 109.41 GB projected free after a further 48 GB. Build the C lifecycle, command log, persistence, cadence and client bridge on `Flight`. Run CTest and `python3 tests/ascent.py build/native/ascent artifacts/flight`. See [verification](documentation/m1-ascent.md). Check [issues](KNOWN_ISSUES.md) and installer progress. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
