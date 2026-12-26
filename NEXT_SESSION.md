# Handoff · M0 orbit proof

[Native orbit review](documentation/m0-orbit.md) and [build commands](README.md). Run `python3 tools/check_kit.py`, rebuild, run CTest and repeat `python3 tests/orbit.py build/native/orbit --trace artifacts/m0/orbit.csv`. No launch or player build yet.

Next, finish the [scale reconstruction](research/geometry.md), run `python3 tests/asset.py build/assets`, inspect the neutral renders and consume it with the core. Asset tests, references and web dependencies may be in the working tree. Preserve these. Check [environment issues](KNOWN_ISSUES.md) and SDK downloads under ignored `.local/`. An incomplete UE_5.9 install is present. Recheck the editor and Metal before integration.
