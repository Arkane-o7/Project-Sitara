# M2 · Direct passes and crew reports

27 December 2026 · Q03, Q06, Q09, Q16, Q19, Q20, Q22, Q23, Q24, Q37 and Q40. This checkpoint covers the flight library, the portable pilots, recording, event history and the independent propagation check. [Ground station and procedure evidence](../research/control.md#m2--communications-during-orbital-flight). The previous playable [systems build](m2-systems.md) remains usable with its own library.

## What flows

- The launch desk continues to receive locally via the [SHAR path](m1-control.md). In free flight the same control service adds direct communication through Sriharikota and Kourou. The local plot does not silently switch receivers. Site visibility is geographic. A powered radio is also required for a link. The mission planner predicts the next horizon crossing separately using free coast and ignores later burns.
- Command 11 can assign communications role 6 after module separation. The controller can issue 23 to the range with route 0 (automatic), 1 (SHAR) or 2 (Kourou). A queued request can be withdrawn with 25. The crew must receive the request before recording an answer via 24, target 1. An available station can forward the recorded answer. Only the complete answer enters the received report. Telemetry, queued message and delivered report each carry their own times.
- One-way time is range divided by 299792458 m/s plus 0.20 s assumed processing. Receipt is at the first 20 Hz tick at or after that total. In these direct passes that is 0.25 s. The 2 Hz stream shows sample time and receipt separately. Old data stays old until a new complete sample arrives. Each recorded reply retains pressure, CO₂, temperature, demand actually served, available battery fraction and alarm bits at its original sampling tick. The atmosphere keeps evolving while a report waits.
- New exchanges limit the requested time rate to 1× during transmission, for 30 s after a request arrives and for 5 s after receipt of an answer. Unanswered requests persist. Switching off the receiver interrupts an in-progress transmission. Power loss also prevents the crew from recording a new answer. A whole pass ending with the relevant message waiting increments the missed count. An interruption is counted separately from a missed window. Pausing stops both the spacecraft and message delivery.

## Repeat

Configure a native and a WASM release build as in the [README](../README.md). For this comparison the build folders were `build/r-native` and `build/r-wasm`. The [environment](../missions/gaganyaan/environment.json) is revision 2. The model ID begins `e1bcadb78eef`. Use matching binaries for each recording.

```sh
python3 tools/check_kit.py
python3 tests/scenario.py
ctest --test-dir build/r-native --output-on-failure
ctest --test-dir build/r-wasm --output-on-failure
python3 tests/network.py build/r-native/pilot
python3 tests/network.py build/r-wasm/pilot.mjs
python3 tests/portable.py --native build/r-native/pilot --wasm build/r-wasm/pilot.mjs
python3 tests/radio_parity.py --native build/r-native/pilot --wasm build/r-wasm/pilot.mjs
python3 tests/coast72.py --native build/r-native/pilot --wasm build/r-wasm/pilot.mjs --output artifacts/radio/endurance
```

## Observations

The earlier pilot failed the missing network assertion. The next lacked azimuth and the pass planner. See `artifacts/contact/{before,first}.log`. Native and WebAssembly CTest then passed 25/25 each. All subsequent logs are in `artifacts/radio`.

| Exercise | Result |
| --- | --- |
| `console.log` | After certification the first Kourou window ran from tick 195528 until loss at 205885. SHAR rose at 239625. Interrupted the first uplink after 2 ticks. No request appeared in the cabin while the receiver was off. Reconnected and compared the delayed measurement with the precise source snapshot. Verified pause, permissions, cancellation, pinned route, a wholly silent pass, receiver off/on inside one pass, stale data and an action scheduled at acquisition. |
| `parity.log` | Sent the crew response at 205883. Contact ended before delivery. Restored the stored answer in the other runtime. The original sample arrived via SHAR at 239630. Rewound and branched at 205865. Kourou received the earlier reply at 205870, with no interruption. Across 42 snapshots, maximum position difference 2.77 × 10⁻⁷ m. |
| `portable.log` | Nominal, hold and failed orbit runs tested on either side of transitions. Cross-load passed. |
| `endurance.log` | Both pilots matched 264 ordered events through tick 5362000, including cross-loading and replay. Maximum trajectory differences 0.000742 m and 8.45 × 10⁻⁷ m/s. Native took 4.04 s and WASM 5.82 s for the sampled 72-hour sequence on the development Mac. These include startup, serializing and output. |
| Independent orbit | The separate DOP853 integral differed by up to 0.15924 m and 0.000181 m/s. [Topocentric event functions](../tests/pass_times.py) rotated the receiving stations in the inertial frame. All 120 signal edges in the 72-hour interval occurred on the first simulation tick after the continuous crossing, 0.000554–0.049768 s later. |
| Prediction | At the ten-minute sampling points, 577 predictions with observed subsequent transitions matched at the exact tick in each pilot. Several predictions concern the same crossing. Only the unpowered, nominal coast was used for this comparison. |

| Site | Ideal passes | Shortest to longest | Visible time | At an illustrative 5° mask |
| --- | ---: | ---: | ---: | ---: |
| Sriharikota | 27 | 14.3–638.8 s | 14,650.7 s | 24 passes, 10,015.6 s |
| Kourou | 33 | 146.2–640.5 s | 16,397.3 s | 24 passes, 9,049.8 s |

This sensitivity is material. Keep the zero-degree geometric horizon visible. No real station readiness, real-time booking, propagation margins, spacecraft antenna attitude or actual crew procedures were validated. The display, input devices, in-game replay controls and entry blackout need separate live exercises.
