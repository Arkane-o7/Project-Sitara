# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/pad-abort` in the separate .local/crew-loop checkout until the playable changes are verified. The earlier hold expired. Always recheck it.

Integrate a real departure command. Use [H03 Fig. 11 and H04 Figs. 11–13](research/escape.md), including the post-flight measurements. An initial sensitivity sweep using the actual motor functions in .local/pad-rig.cpp with trial mass, drag, normal force and damping showed 30 kg of pitch propellant at full lateral impulse overshoots the H04 envelope. Refine the pitch split and pressure centre, check the parked residual, CM reorientation and clearance, current parachutes, attainable water contact and inland failure. Use the dated nozzle and fin references in [the geometry sheet](research/geometry.md). Add true firing effects, controls, proof paths and local standby response. Recheck the full Mac proof artifacts/verify/ue-h13-return.log and web-water.log. Readiness still open.

Digest 84d389f5, escape 1, vehicle 8, mission 9, propulsion 6. Keep artifacts/pass/reference-{3e0,9987,84d3} and the crew, mass and h13 flight folders for earlier versions. The h13-full and h13-early pair each matched native/WASM, four fresh restores and all seven starts. Use tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/h13-full and --exercise for h13-early. Use both with tests/phase_starts.py --day and --short. Rebuild in fresh folders on the next data revision.

Launch the branch development client with `python3 tools/desktop.py --mute` or open /flight.html on port 4175. P then 5 for parachutes, 6 for daylight afloat, 3 for the third night, 4 for stern handoff, 7 for the final state. Enter, 1 for real time, N for controls. J opens automatic checkpoints from Earth. U then J reaches them during desktop flight. Verify the pad, camera continuity, return, menus and proof paths at both detail settings on the new motor pack. Interior and night lighting remain open.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

Main at 721ac97 has the verified recovery development build and browser preview port 4173. Its standalone Mac archive artifacts/package/focus and reference-d925 predate that work. Keep artifacts/package/isolated and reference-9c for M1 and the other saved reference pilot directories. Radio pilots are in the main checkout build/r-native and build/r-wasm. See [verification](documentation/m2-jettison.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
