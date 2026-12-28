# When the upper stage runs dry

28 December 2026 · M2 · Q02–04, Q06, Q09, Q10, Q19, Q33–37, Q39 and Q40

During a quarter-rate loading rehearsal I briefly ran the pump, held until the upper stage emptied, waited one second and restarted. At tick 511207 the original snapshot reported 37.112037 seconds of continuous vapour after 0.05 seconds of new loss. It divided the total vented mass by a nominal rate. The second discharge inherited the first one's duration. Residual mist and sound also vanished as soon as the store emptied. See `artifacts/verify/vent-dry-first.log`.

## Source and limits

Keep the [R16, G17, R09 and R17 distinctions](../research/pad.md) for this operation. This is an illustrative engineering exercise. The estimated combined liquid loss remains 0.004 kg/s. Holding the main pump permits further evaporation. The shutdown, the first wet tick and the partial last tick come from the simulated stock balance. There is no separate pipe vent or measured C32-G source strength here. This change concerns **when** the existing stylised cloud can emit and when sound can reach an observer. The weakest final fraction of a tick still counts as emitting for that 50 ms interval.

The session keeps the uninterrupted duration and the last 1,024 solved samples as a bit mask. The newest bit covers the preceding 50 ms. A boundary exactly one sample old belongs to the previous sample. A new boundary test first failed at this limit in `vent-boundary-first.log`. The 51.2 s history exceeds both the existing 6.4 s cloud and ground sound travel to the 8.5 km cutoff. Older uninterrupted runs stay valid. The mask travels in the current snapshot only if there is a separate earlier discharge. Both clients clear all 32 words on every transfer including rewind. A negative age is dry now, a positive age records the current run, and zero retains the existing preloaded launch or completed handover. The model, command log and mass ledger are unchanged. Replay reconstructs this history during execution of the ordinary commands.

## Evidence on the feature branch

The quiet-hours checks used one small, low-priority worker, no devices and no game windows. Recompiled the session-dependent objects and linked them with the current yard and pilot objects and the local native archive as `artifacts/verify/works-pilot`. Built the plume, listener and trace probes directly. All evidence below is local in `artifacts/verify/`.

- `vent-cycles.log` and `vent-windows.json` come from `python3 tests/yard_vent.py artifacts/verify/works-pilot --effects artifacts/verify/vent-paths --output artifacts/verify/vent-windows.json`. Three fills of two, one and four ticks produced 0.10, 0.05 and 0.20 seconds of current discharge at the sampled holds. Five held and dry saves matched the live state in reverse seek and sliced file restore. The handover at tick 624181 retained 142,000 kg with 22.4786685 kg vented. All 18,432 bit positions agreed with independent wet intervals computed from the delivered contents and loss. A 65 s wait cleared the window.
- The numerical effects test subtracts single-run cloud counts at ledger endpoints and compares them with both quality tiers. For eight listening points, it checks the unrestricted path delay against the actual wet intervals. All 36 cloud counts and 144 paths matched, including 39 arrivals from an earlier interval and 14 dry views with residual mist. At tick 511207 the 3 m east station received the fresh discharge. The 37, 170 and 352 m stations were between waves. The three farther in-range stations received the earlier discharge. The 8,700 m station was beyond the cutoff. These are samples at the vent elevation in the launch frame.
- `vent-check.log` covers 9,623,552 midpoint and exact boundary checks. `acoustics-result.log` and `plume-result.log` include travel time, held vent, corrupt words, ignition, vacuum, repeatability and peak card budgets of 968 High and 364 Low. `node --experimental-strip-types web/test/vent-trail.mjs artifacts/verify/vent-windows.json` checked 36,864 transferred bits forward and backward plus dry reset, guards and oversized input rejection. Web type checking passed.
- `ground-panel-path.log` records delegated and manual handovers at tick 620242 and a held path at 626247. The 44 and 159 state checks, 2,355 camera projections, three start points and 152 command choices passed. The 159-state lens test includes the five moving loads and level two shutters.

## Rebuild and verify after the hold

Reconfigure the native and WebAssembly builds. Refresh both players. Use the new listener and plume modules together. The web application explicitly rejects a stale effects module.

```sh
ctest --test-dir build/native -R '^(vent_trace|ground_vent|ground_lenses|ground_scene|acoustics|plumes)$' --output-on-failure
python3 tests/yard_vent.py build/native/pilot --compare build/wasm/pilot.mjs --effects build/native/vent_paths --output artifacts/verify/vent-windows.json
node --experimental-strip-types web/test/vent-trail.mjs artifacts/verify/vent-windows.json --effects
```

Those refreshed CMake, Wasm, UE and live player runs are pending. Inspect the charge, residual cloud, remote silence, subsequent arrival, replay and ordinary countdown in both players. The numeric tests do not establish appearance or perceptual audio quality.
