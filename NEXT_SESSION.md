# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before runtime work. In quiet hours keep the machine undisturbed. Use source work and small single-worker checks only. Keep unfinished development on `feature/crew-loop` in the separate .local/crew-loop checkout. After expiry check storage and verify the deferred desktop and browser changes offscreen and muted.

Next wire the orbital attitude exercise into desktop and browser clients. Use the new steering snapshot, role-checked commands 26 and 27, an actual right-window view and the F4 Science circuit. Check day/night, lock, interrupted exposure, bus loss, trim and restoration. Follow with deorbit, entry and recovery. Keep the launch rehearsal distinct from any orbital station visit.

Run the [pointing and drift checks](documentation/m2-attitude.md) on ordinary native and WASM builds, including the 72 h coast, terminal projection and command parity. Model ccc40a12 uses free Euler rotation after qualification. Gravity-gradient torque remains an instructor sensitivity experiment.

Rebuild from matching sources and run the [deferred controller and browser flights](documentation/m2-radio-controls.md) after quiet hours. Verify real output, audio routing, restore and replay, inspect frames and recheck the prior systems route. Rebuild the standalone only after these tests.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

Preserve the main checkout's Mac systems archive in artifacts/package/focus, reference-d925, M1 artifacts/package/isolated and reference-9c. The main web distribution and local game still use d925. The matching radio pilots are in the main checkout's build/r-native and build/r-wasm. See [verification](documentation/m2-attitude.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
