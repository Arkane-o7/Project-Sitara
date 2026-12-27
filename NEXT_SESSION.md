# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Main has [receiving deck revision 2](documentation/m2-transfer.md#receiving-deck-revision-2). Bring it forward when reconciling the separate pad work, then regenerate both recovery GLBs, desktop packs and web data from the merged checkout. Confirm the open faces in the final view with P, 7, Enter. The older archive and separate checkout may still show the dark shields. Keep the visual review open for joint deformation, fabric, facial animation and passive attendants. Matched captures are in artifacts/suit-v2 on main.

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/recovery-world` in the separate .local/crew-loop checkout until the playable changes are verified. The earlier hold expired. Always recheck it.

Implement the pad escape rehearsal. See ISRO's G59 nominal LEM test and G78 decelerator demonstration. Compare with the distinct 2018 PAT-01 mission papers and edited film in artifacts/reference/abort, especially 0089.pdf figures 2, 3 and 11 and 0141.pdf figures 2 to 4. Keep PAT-01 and TV-D1 separate from crewed hardware. Audit motor, pitch, structural mass and wind uncertainty. Check the actual SHAR beach, miss and recovery. Exercise replay and the abort in both clients. Continue M2 playable readiness and close the remaining gates.

Current recovery pack 4 and water pack 3 and well pack 3, digest 3e0b7977. Use artifacts/crew-full and artifacts/crew-early for tests/phase_starts.py --day and --short. Their native and WASM reports, four fresh restores and every phase resume agree exactly. Keep artifacts/pass/reference-a65 and well-{early,full,starts} as well as the previous ea3e9da0 boat-full, boat-early and 900e8c69 verified-flight, bounded-flight, validated-short and starter folders for compatibility tests. Rebuild references in a fresh location after any data revision. tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/crew-full and --exercise for crew-early.

In the branch checkout run `python3 tools/desktop.py --mute` or open local port 4175 /flight.html. P then 5 for parachutes, 6 for daylight afloat, 3 for the third night, 4 for stern handoff, 7 for the final state. Enter, 1 for real time, N to control. Source for cover, chutes, inflated bags, waves optical slopes, boat, swimmer, collar, tow, ship, gate, support, deck crew, suits and transfer chairs is shared. Keep the title and descent checks on both detail settings. The main checkout's older standalone archive predates these changes. J opens the automatic checkpoint library from Earth. U then J reaches it during desktop flight. First abort, playable readiness, extraction contact refinements and night lighting remain open.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

Preserve the main checkout's Mac systems archive in artifacts/package/focus, reference-d925, M1 artifacts/package/isolated and reference-9c. Main has the verified e958cdb title, recording and return UI. Its built preview runs on port 4173 while the recovery branch runs on 4175. The matching radio pilots are in the main checkout's build/r-native and build/r-wasm. See [verification](documentation/m2-checkpoints.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
