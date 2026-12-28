# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before automated work and `python3 tools/storage.py` from the main checkout for the full storage picture. Keep jobs muted and offscreen. Keep the current work on `feature/pad-readiness` in the separate .local/crew-loop checkout until the playable changes are verified. As of 16:34 IST the owner is gaming until 20:34 IST, 28 December. Only lightweight text and single-worker checks during the hold. Recheck both copies of tools/quiet.py.

Continue M2. Check ground checkpoint boundaries, labels and accurate recovery to the last decision in both players while quiet hours apply.

After quiet hours and storage checks, BEFORE re-exporting copy the old build/assets pad and vehicle GLBs and assembly.json into artifacts/verify/before-approach. Compare their raw frames with the new ones per [platform checks](documentation/m2-platforms.md). Run the registered G05 study on both tiers and run the common-pose crew and rollout checks again. Keep AP2.E, AP2.A and AP2.B visible. Check the evidence labels on short and narrow screens.

After quiet hours recheck storage. Rebuild native and Wasm, export both asset tiers and refresh both clients before any live checks. The revised wheel tread and listener module have to travel together with the player changes. Run the 44-state ground_scene test, node ground-motion.mjs and tests/ground_contact.py as detailed in [the motion study](documentation/m2-carrier.md#moving-the-exported-parts--28-december). The current old Low export fails the new polygon bound. Run the carrier_survey.py overlay on mobile-c, then repeat muted offscreen Mac surveys and probes at 1280 × 720 High and 1024 × 576 Low. The far southern terrain rows were refreshed and the packs matched byte for byte. The first new survey was stopped for the owner's game.

After the earlier post-hold steps, follow [three-entry tests](documentation/m2-ground-starts.md) and the [expanded camera sweep](documentation/m2-ground-optics.md). Keep the 44-state yard-scene.json separate from the denser yard-optics.json. Check A, 1 to 3, Enter and C, return from inspection, manual control, time and equipment rates, saved holds and delegation to boarding. Run BASE=http://127.0.0.1:4175 node test/ground.mjs in web and inspect screenshots. Recheck P and the original eight starts before merging.

After exporting both tiers, run [the hoist checks](documentation/m2-hoist.md), including the real GLB wire endpoints, tools/stack_frame.py, the 159-state ground-sight sweep and matched renders. Keep the earlier failing logs. Confirm UE local-pivot winding and vertical stretch. Verify clearances before the first source merge.

Rebuild the effects and pilot modules together. Check the 51.2 s vent window using [the actual interrupted charges](documentation/m2-vent.md), including the cross-client --effects comparisons. Keep pressure and receiver delays computed from the supplied pilot samples. Verify the listener and mist in both real clients.

Run the new [ground controller test](documentation/m2-ground-input.md) in both UE presets. It must prove an actual saved stop, three starts, the applied optics and rig, a returned camera, the last loading tick and boarding. Rerun the Three.js numeric test without --recipe after the exports. Verify web F8, Home, C, C, F8 from a panned ground view. Check the related title, files and replay suites.

After the new exports and effects builds run [the assembly lighting checks](documentation/m2-bay-light.md), including tests/hall_lighting.py without --recipe and web/test/hall.mjs --effects. Existing pad.glb lacks the east fixtures. Inspect the nine and four groups, exterior spill, beams and G05 pose under actual gameplay lighting.

Model 62b83e90, ground 3, environment 3, escape 3, vehicle 9, mission 9, propulsion 6. Preserve artifacts/pass/reference-{3e0,9987,84d3,8067,be88,3688,ca8b,98cd,3846} and earlier ordinary flights. Use python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/cleared/continuous --full then the two mission flights, abort route and 8 named starts in [the ground verification](documentation/m2-yard.md). Check rejection of recovered.sitara from 3688, ca8b, 98cd and 3846. The ground route main log has 441 events and four restored readiness saves. Run build/native/pad_escape, build/native/escape_run and python3 tests/escape_run.py build/native/escape_run.

Launch the branch development client with `python3 tools/desktop.py --mute` or open /flight.html on port 4175. The previous 3688a2e4 physical model is archived in build/escape-site. P, 8, Enter, N, confirm twice, N and 3 for escape. Also use 5 for parachutes, 6 for daylight afloat, 3 for the third night, 4 for stern handoff and 7 for the report. J opens automatic checkpoints from Earth. U then J reaches them during desktop flight. Recheck `python3 tools/desktop.py --mute --offscreen --escape-test` also with `--low --size 1024x576`. Compare `artifacts/ue/offscreen/escape` 08–15 and the two browser profiles in `artifacts/escape/web/` before and after. Use REF=../artifacts/cleared/escape/native/flight.json node test/escape.mjs in web on the prepared site. Run python3 tests/escape_light.py and compare the review frames.

The [170 km to 7 km interval](research/return.md) is still too long against the G75 ground demonstration. Investigate the actual bank envelope, deployment, physical breakup and feed stronger evidence into the rig, atmosphere and night approach. Keep the [launch model audit](MODEL_ACCURACY.md) active. Recheck terrain, pad and orbital shots against independent data. No public release. See ROADMAP.md for the remaining M2–M8 gates.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep the articulated grids and 13 socket pairs in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

The registered launcher and revised crew were verified on main at 7fdaf6e, with newer suit work through 4c7c3b5 and port 4173. Its standalone Mac archive artifacts/package/focus and reference-d925 predate that work. Keep artifacts/package/isolated and reference-9c for M1 and the other saved reference pilot directories. Radio pilots are in the main checkout build/r-native and build/r-wasm. See [verification](documentation/m2-bay-light.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
