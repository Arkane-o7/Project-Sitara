# Handoff · M2 orbital systems

Check [storage](STORAGE.md) with `python3 tools/storage.py` before large jobs. Unreal is installed.

Run `python3 tools/desktop.py --packaged` for the Mac systems build. Keep the reference pilots in artifacts/pass/reference-d925. Run `npm --prefix web run preview` and open http://127.0.0.1:4173/flight.html for the WebAssembly rehearsal or / for the lab. See the [README](README.md) for preparation. Rebuild both CMake targets after core changes. Refresh the desktop module, client assets and browser distribution before comparing.

## Now

Check `python3 tools/quiet.py` before runtime work. In quiet hours keep the machine undisturbed. Use source work and small single-worker checks only. Keep unfinished development on `feature/crew-loop` in the separate .local/crew-loop checkout. After expiry check storage and verify the deferred desktop and browser changes offscreen and muted.

Connect both game clients to returnDesk and test player inputs. After the quiet-hours hold, build the complete native and WebAssembly targets and validate the three-day route and both short exercises. Check deferred desktop and web inputs and compare visual output with references.

After quiet hours run [the continuous driver](documentation/m2-throughflight.md) on full pilots. No --exercise for the nominal run. Check station provisioning, day-three energy and every recovery action. Exercise orbit, entry, afloat and recovered restores. The short external fixture reaches 282475. The fixed order test with different holds finishes at 283391.

Run the [egress](documentation/m2-egress.md) cases on both complete pilots. In the short flight manual bypass 281744 permits release 281851, open 281891, recovered 283391 for centre/right/left. The full run needs live gates. Never transfer tick assumptions between landing sites.

Run the [well-deck](documentation/m2-well.md) C++ and tests/well.py command cases with both full pilots. Transfer at 272939, haul after 25 s, latch 276639, closed 276999, dry deck 281744. Keep the exposed patch separate from the sheltered one.

Run [swimmer and towing](documentation/m2-tow.md) C++ and tests/tow.py with the rebuilt native and WASM pilots. Control manual passage uses SI_RECOVER 5 at 250199 and 6 at 250899. It reaches stern hold at 272939. The CM continues to drift.

Repeat the [response boat](documentation/m2-boat.md) checks with both regular pilots. Reserve the local vessel and use role 7, target 6 for tests/boat.py. The order after the readiness gate has to stay distinct from automatic CM uprighting.

Repeat [vessel and beacon](documentation/m2-beacon.md) C++ and pilot tests after quiet hours. Include --wasm and verify the desk only sees received fixes and the prediction. Use preflight SI_STATION 1 on the short recovery exercise.

Verify [timed return](documentation/m2-window.md) after quiet hours. The tested short scheduled flight touched at 245995. The nominal day-three slot at 5053356 and earlier 2922655 are predictions pending full pilots. Use tests/homeward.py with --restore --output artifacts/homeward, first native, then both. Check 170 to 7 km timing against G73 and G75 without assuming a flight bank.

Repeat the [terrain tests](documentation/m2-terrain.md), verify the full 12-ignition corridor and redraw the surface from the common grades. The real ground contact replaces the old sphere event at tick 231881. The original ocean flight still touches at 245999. Check both controlled and hard splash incoming loads.

Repeat [touchdown and seven command cases](documentation/m2-splash.md) with matching pilots. Off-target water contact is tick 245999. Preserve separate apex lines and the unsupported-load nulls. Interactive recovery and the continuous three-day opportunity need work.

Repeat [wave, pressure and righting tests](documentation/m2-buoyancy.md). Confirm the vehicle v6 moment ledger. The mass-centre change moved retrograde lock to 179043, entry to 214559 and observation edges two ticks earlier. Keep the short ocean ignition at the original tick 193041. Run long-duration launch, orbit and controller checks after the hold.

Repeat the [coastline, forecast and ocean tests](documentation/m2-shore.md) in matched native and WASM builds. Tick 193041 is a short off-target ocean ignition. At tick 245980 the capsule descends through 9.37 m. Tick 180000 ignition remains the inland miss.

Repeat [ten canopy checks](documentation/m2-parachutes.md) after the hold, including the three restores, the late and missing openings, the early cover command and all transitions. Public [descent images](research/return.md) are now visible. Obtain the missing cover, paired drogue and pilot motion and compare the rendered lines and lobes.

After quiet hours run [return tests](documentation/m2-return.md), the [diameter sweep](documentation/m2-inertia.md) and the [atmospheric suite](documentation/m2-atmosphere.md) in matching native and WASM builds. Restore across a thermal fault and at the blackout peak. Check live displays of estimated heat, load, bank and carrier in both clients once connected.

Check the [attitude controls](documentation/m2-guide.md) on both clients. The two launch epochs have different sunlight edges. Run the 134-point demonstration, inspect the view through the actual port and check focus and power.

Run the [pointing and drift checks](documentation/m2-attitude.md) on ordinary native and WASM builds, including the 72 h coast, terminal projection and command parity. Model ccc40a12 uses free Euler rotation after qualification. Gravity-gradient torque remains an instructor sensitivity experiment.

Rebuild from matching sources and run the [deferred controller and browser flights](documentation/m2-radio-controls.md) after quiet hours. Verify real output, audio routing, restore and replay, inspect frames and recheck the prior systems route. Rebuild the standalone only after these tests.

The [escape exterior](research/geometry.md) is rebuilt in both clients. Keep its folded hardware in the next camera review. Check an independent side or rear view before locking the paint positions. Retain the hatch and arm sweeps when changing the nozzles.

Keep the [folded camera and joint sweeps](documentation/m2-arrays.md) in the geometry review. The paired wings are live. The shoulder wrap and CM crown need another calibrated view.

Preserve the main checkout's Mac systems archive in artifacts/package/focus, reference-d925, M1 artifacts/package/isolated and reference-9c. The main web distribution and local game still use d925. The matching radio pilots are in the main checkout's build/r-native and build/r-wasm. See [verification](documentation/m2-throughflight.md). Check [issues](KNOWN_ISSUES.md) and storage. Push reviewed source only to the approved origin and compare remote SHA. Preserve concurrent work.
