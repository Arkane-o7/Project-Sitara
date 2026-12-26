# Handoff · M0 runtime and geometry

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. At the first check the drive had about 175 GB free and Unreal was still installing. Allow for remaining installer writes.

Run `npm --prefix web run preview` and open 127.0.0.1:4173. See [README](README.md) for clean preparation and [interactive validation](documentation/m0-browser.md). Rebuild the native CMake target and run CTest before modifying physics. Current preview is interactive, but the orbit is a labelled recording of the native fixture.

The [first booster correction](documentation/m0-contours.md) passed its GLB and browser checks. About 6.46 GB counted, 172.48 GB free and 116.48 GB projected after a 56 GB allowance for engine and tool work. Installer size remains uncertain. Next implement the shared C interface, mission model and live parity. Recheck UE_5.9 progress, local MetalToolchain export and emsdk 7.0.5 in `.local/`. [Issues](KNOWN_ISSUES.md) stay open. Push reviewed source only to the named origin, confirm remote SHA and preserve concurrent changes.
