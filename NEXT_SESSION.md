# Handoff · M1 launch pad and cabin

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py` for the Mac game. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Continue M1 with the SHAR service disconnects using G32, G33, G34 and G17. First sweep the current UMB geometry against both HS envelopes and all working surfaces, then build true mating faces, verify held retraction and replay in the core and both renderers. Continue vent, deluge, ignition and sound propagation. See [verification](documentation/m1-apron.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
