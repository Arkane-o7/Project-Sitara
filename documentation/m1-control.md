# M1 · Hold from the vehicle desk

[Play on Mac](../README.md#fly-on-mac) · [Evidence and assumptions](../research/control.md) · [Native test](../tests/desktop_control.py)

## Reproduce

Build the [native and WASM targets](../README.md). Use the prepared UE game data and materials. From the root run these checks.

```sh
ctest --test-dir build/native -C Release --output-on-failure
ctest --test-dir build/wasm --output-on-failure
python3 tests/portable.py
python3 tools/desktop.py --build
python3 tools/desktop.py --control
python3 tools/desktop.py --low --control
```

## Results on the M4 Max

Each CTest suite passed 16 tests. The [control test](../tests/control.py) exercises early rejection, a saved partial poll, a hold with a moving mechanism, the need for a new sample, timeline restoration, a sibling scrub, one release and data loss. The three native and WebAssembly portability runs cross-loaded their recordings. The largest measured final position difference was 2.88×10⁻⁷ m or less. Rebuilt browser data and repeated the existing flight and cross-runtime suites with 16 matching snapshots and 25 matching events per backend.

The Unreal test injects actual controller events at the keyboard boundary. It advances one 50 ms world step per running frame at 1×. Two explicit later integrations skip drawing intervening frames to examine the horizon. The test never edits a vehicle, polling or telemetry value. Both settings produced identical JSON across all 19 captures at 1280×720.

| Local evidence in `artifacts/ue/control/` and `control-low/` | Observation |
| --- | --- |
| `desk-00` through `02` | First poll fails on an empty cabin. An early Enter fails. Five replies clear round two after boarding and readiness. Count starts at tick 181. |
| `desk-03` through `05` | Engineer veto at tick 641 holds T−37 with 5.792% arm travel. A premature review fails. Withdrawal without a new poll leaves the director unable to release. Round three clears. |
| `desk-06` through `10` | Plot frozen at 759, cursor one sample back. Pause and resume at 773. Crew sees the same held clock and arm. Pilot release fails. Cancelled scrub preserves the attempt. Received wind changes from 3.392 to 3.290 m/s during the hold. |
| `desk-11` through `14` | Release of hold at 1241 after 600 ticks. One liftoff at 1981. Wind and pressure displayed independently. The first graph after release uses only packets already received. |
| `desk-15` and `16` | At 14020, age 42 s, 38 samples still visible. At 14920, age 87 s, no recent samples. Same stale packet at tick 13180, video unavailable. |
| `desk-17` and `18` | Fork 77 from tick 891. Y cancels the attempt. Both director and crew see the terminal scrub without a running hold or an authorization to release. |

Each numbered capture has a PNG and the corresponding JSON. Inspect the separate `probe.log` for source and reception ticks, direct command feedback and the hold history. The first review caught three defects. Revoked votes survived in the list, T−0 could be shown before zero, and the caption obscured the launch table. Fixed the vote reset and countdown rounding. Reframed the tracker, then compared the two views in `artifacts/control/compare.jpg`. See `artifacts/control/low.jpg` for the reduced setting. The branch test caught residual hold and authorization flags after scrub. The arm readouts now consistently show the completed whole percent, so a partially parked arm never reads 100%. See `artifacts/control/scrub.jpg`. An early test also assumed the plot was empty 42 seconds after loss. It now checks partial history followed by a separate expiry frame.

Also ran `--probe` on both presets, `--keys`, `--route`, `--low --cabin` and `--sound` on both settings during integration. See `artifacts/ue/control-reg.log`. The probes matched 16 snapshots and 25 events at each setting. The 32-input, lift, cabin and sound tests passed before the final scrub and rounding changes. Repeated the desk proofs afterward.

## Coverage limits

This is the simplified console for M1. The model uses a single assumed receiver, a direct camera and simulated processing times. The overlays use a local station clock. The ground crew's practical checks and commands are distinct from guidance. The five reports, limits and logic are illustrative. The crew-only shortcut still delegates the poll when the director has never requested manual clearance. The physical room, route, wider ground network, speech and the additional mission desks remain open. Physical gamepad use, Windows, lower-end hardware and an installed build have separate pending checks.
