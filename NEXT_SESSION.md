# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/pad-readiness` in the separate .local/crew-loop checkout until the playable changes are verified. The earlier hold expired. Always recheck it.

Continue M2 on feature/pad-readiness. Make [the tested ground sequence](documentation/m2-yard.md) visible in both clients. Use [the evidence](research/pad.md) R01–12, the original drawing and frame caches under research/local/{svab,transfer}, the corridor and both building positions. Begin with an import and contact check for the diverging tracks, original VAB and SVAB approaches. Divide the mobile pedestal from apron fixtures. Reference wheel truck rotation and contact to the same curved rail line in the simulator, authoring recipes, Blender and both renderers. Keep both old pad starts and the separate boarding option. Unreal and web on the prepared checkout still show the previous canopy build until rebuilt.

Model 98cdf48c, ground 1, environment 3, escape 3, vehicle 9, mission 9, propulsion 6. Preserve artifacts/pass/reference-{3e0,9987,84d3,8067,be88,3688,ca8b} and earlier ordinary flights. Use python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/readiness/continuous --full then the two mission flights, abort route and 8 named starts in [the ground verification](documentation/m2-yard.md). Check rejection of recovered.sitara from 3688 and ca8b. The ground route main log has 432 events and 477 observations. Run build/native/pad_escape, build/native/escape_run and python3 tests/escape_run.py build/native/escape_run.

Launch the branch development client with `python3 tools/desktop.py --mute` or open /flight.html on port 4175. Port 4176 retains the previous 3688a2e4 physical model. P, 8, Enter, N, confirm twice, N and 3 for escape. Also use 5 for parachutes, 6 for daylight afloat, 3 for the third night, 4 for stern handoff and 7 for the report. J opens automatic checkpoints from Earth. U then J reaches them during desktop flight. Recheck `python3 tools/desktop.py --mute --offscreen --escape-test` also with `--low --size 1024x576`. Compare `artifacts/ue/offscreen/escape` 08–15 and the two browser profiles in `artifacts/escape/web/` before and after. Use REF=../artifacts/revisit/native/flight.json node test/escape.mjs in web on the prepared site. Run python3 tests/escape_light.py and compare the review frames.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep the articulated grids and 13 socket pairs in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

The registered launcher and revised crew were verified on main at 7fdaf6e and port 4173. Its standalone Mac archive artifacts/package/focus and reference-d925 predate that work. Keep artifacts/package/isolated and reference-9c for M1 and the other saved reference pilot directories. Radio pilots are in the main checkout build/r-native and build/r-wasm. See [verification](documentation/m2-yard.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
