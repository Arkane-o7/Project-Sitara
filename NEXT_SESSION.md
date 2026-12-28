# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/pad-readiness` in the separate .local/crew-loop checkout until the playable changes are verified. The earlier hold expired. Always recheck it.

Continue M2 on feature/pad-readiness. Reconcile the verified 4c7c3b5 suit step from main. Then divide the mobile MOUNT from fixed service hardware and build the four removable units using R04, the G26 dimensions and R01/R12. Drive their pivots, yaw, slope and wheel roll from yard.trucks. Preserve service datums and test the real undercarriage sweep before exposing the three readiness segments to players.

See [bay evidence](documentation/m2-bay.md). The rails and two halls are in both clients. The boarding route remains available. At present use the command exercise for ground work. Review the rear SVAB residuals before treating the facade as final. Raw references in research/local/svab and transfer are excluded from Git.

Model 384680e3, ground 2, environment 3, escape 3, vehicle 9, mission 9, propulsion 6. Preserve artifacts/pass/reference-{3e0,9987,84d3,8067,be88,3688,ca8b,98cd} and earlier ordinary flights. Use python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/graded/tilt --full then the two mission flights, abort route and 8 named starts in [the ground verification](documentation/m2-yard.md). Check rejection of recovered.sitara from 3688, ca8b and 98cd. The ground route main log has 432 events and 477 observations. Run build/native/pad_escape, build/native/escape_run and python3 tests/escape_run.py build/native/escape_run.

Launch the branch development client with `python3 tools/desktop.py --mute` or open /flight.html on port 4175. The previous 3688a2e4 physical model is archived in build/escape-site. P, 8, Enter, N, confirm twice, N and 3 for escape. Also use 5 for parachutes, 6 for daylight afloat, 3 for the third night, 4 for stern handoff and 7 for the report. J opens automatic checkpoints from Earth. U then J reaches them during desktop flight. Recheck `python3 tools/desktop.py --mute --offscreen --escape-test` also with `--low --size 1024x576`. Compare `artifacts/ue/offscreen/escape` 08–15 and the two browser profiles in `artifacts/escape/web/` before and after. Use REF=../artifacts/revisit/native/flight.json node test/escape.mjs in web on the prepared site. Run python3 tests/escape_light.py and compare the review frames.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep the articulated grids and 13 socket pairs in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

The registered launcher and revised crew were verified on main at 7fdaf6e, with newer suit work through 4c7c3b5 and port 4173. Its standalone Mac archive artifacts/package/focus and reference-d925 predate that work. Keep artifacts/package/isolated and reference-9c for M1 and the other saved reference pilot directories. Radio pilots are in the main checkout build/r-native and build/r-wasm. See [verification](documentation/m2-bay.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
