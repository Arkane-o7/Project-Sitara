# Carrying the escape motors · M2

**Comparison only.** After the nominal trials, H13 p. 7 showed that the motor subtotal alone exceeds the first reserve. This is a regression baseline. Correct this allocation before any escape performance study or integration into main.

This normal rehearsal trial includes a dormant 2.1 t escape motor inventory inside an estimated 8.6 t escape system. [Sources, competing evidence and the mass calculation](../research/escape.md). Vehicle 7, propulsion 5 and mission 8 use input digest `9987c0c9`. Recordings from the preceding `3e0b7977` pack require that earlier build. This checkpoint tests carrying and discarding the load. It does not yet fire the motors.

## Transfer comparison

The original rehearsal had an estimated 3.2 t for all escape hardware. Moving 5.4 t from the two booster dry allocations higher in the stack without any steering or engine adjustment still permitted one unpowered orbit. The time of certification moved from 8821.85 to 8985.25 s from the start of the range clock. A fixed-epoch diagnostic using the old upper cutoff changed the orbital module position by 11,707 m and speed vector by 20.153 m/s.

We deliberately retained the previous **training transfer**, to keep the return window and rescue exercise comparable. This is a calibration to an educational target. It cannot validate real Gaganyaan performance. To reproduce the comparison, take `ascent` CSV from `721ac97` at range 878.40 s. For each trial in a separate development driver hold the upper cutoff at 875.40 s and sample the six inertial coordinates three seconds later. Form forward differences with steps 1e−5 times the scales below and minimize the scaled adjustment from the original parameters under the linearized six terminal constraints. Repeat until the mixed SI residual is below 2e−5, then restore the ordinary live energy crossing and check the full mission.

| Degree of freedom | Trial scale | Selected result |
| --- | ---: | ---: |
| Pitch trim | 0.3° | 4.19491° |
| Upper horizon angles | 2° each | 34.61988°, 28.07432°, 12.13097° |
| Departure azimuth | 0.01° | 107.99939° |
| Upper yaw, linear from first to second upper knot, then held | 0.01° | +0.00185° |
| Effective booster vacuum specific impulse | 1 s | 272.593 s |

The extra input digits keep the numerical solution reproducible. They have no measurement significance. A second trial keeping the original impulse required about −1.37° and +4.28° on core steering knots. The chosen solution stays inside the [G23](https://www.iprc.gov.in/iprcquestion.html) general 260–275 s range, needs smaller steering adjustments and brings the core start height closer to [G24](https://www.isro.gov.in/ISRO_EN/GSLVmk3_CON.html). The flight executable still integrates forces and torques, senses energy, and uses the 100 km escape-release gate. It contains no prescribed end state or cutoff time. The actual six-coordinate residual at 878.40 s against the educational target was below 1 µm and 3e−9 m/s. This small residual describes only the fit. Half-step discretization error is much larger.

| Flight event | Old altitude / speed | Revised altitude / speed | Independent context |
| --- | --- | --- | --- |
| Core ignition T+108 s | 40.71 km / 1.566 km/s | 41.294 km / 1.579 km/s | G24 family estimate 41.5 km. M1 43.94 and M6 45.13 km |
| Booster release T+136 s | 66.62 / 2.013 | 67.514 / 2.027 | M1 62.00 and M6 73.20 km |
| Core release T+302 s | 181.27 / 4.590 | 182.572 / 4.587 | M1 170.78 and M6 261.62 km |

Cross-check against the [original ascent sheet and the two different payload missions](m1-ascent.md). Peak dynamic pressure moves from 32.635 to 33.004 kPa and peak proper acceleration from 3.447 to 3.464 g. Escape jettison now occurs at range tick 4659 instead of 4688. Permanent evidence is the versioned inputs, derivation and checks. Local trial logs are under `artifacts/verify/` in `escape-study-{base,larger}.{csv,txt}`, `aim.log`, `alt-aim.log` and `knots.log`. The isolated driver and numerical worksheets remain in the ignored `.local/abort-reference` directory.

## Verification

Check `python3 tools/quiet.py` and storage first. Rebuild `build/native` and `build/wasm` with CMake and the project Emscripten environment. Run CTest in both trees with `--output-on-failure`.

- The mass test first failed on the paired mass and reserve. The new mechanics check compares full and empty centres and inertia and preserves 640,000 kg total. See `artifacts/verify/{escape-mass-red,revised-mass}.log`.
- `python3 tests/ascent.py build/native/ascent artifacts/revised-mass` verified an unpowered 388.909–410.465 km coast and exact repeat. Maximum 2× integration differences 0.3539 m and 0.000402 m/s. The 426.98 km high shortfall still intersects Earth. `python3 tests/sensitivity.py build/native/ascent` includes both ±1% thrust failures. Density ±10% and drag ±25% passed. Removing drag failed. See `revised-{ascent,sensitivity}.log`.
- `python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/mass-full` and again with `--exercise` in `artifacts/mass-early`. Daylight recovery at tick 282480, 154 events and 21 actions. Three-day recovery at tick 5148565, 381 events and 28 actions. All 20 critical events at real time on each flight. Native and WASM reports and four fresh restores agreed exactly. Relative to the prior training run, the two splash points moved about 0.52 and 3.32 m respectively. Final prediction errors 876.4 and 552.5 m. Full-flight stern arrival was 2.5 s earlier.
- Five initially failing regressions localized contact and recovery transitions. The inland case now hits terrain at 231881 and the daylight boat arrives alongside a tick earlier. Sampling the crossing at 275256 exposed stale boat visibility between lookout scans. Now the hull masks the target on the crossing step. The previous fix ages normally until it expires. Assert sight, epoch and range on each side. See `ctest-mass-{red,visibility-red}.log`, `mass-{events,well}.log` and `well-mass-green.log`. Rebuilt pilot inputs, phase starts and controller checks from observed events, keeping the original physical criteria.
- After `python3 tools/desktop.py --build` run `--probe --offscreen --mute` and `--camera-test --offscreen --mute --size 1280x720` then the camera test with `--low --size 1024x576`. The offscreen launcher formerly refused the camera proof. The new probe matched 16 states, 34 events and 93 origins and checked 935 sections, 254 surfaces. Both chase checks matched 53 captures and 705 adjacent frame pairs. Worst relative eye step 0.357 m. `web/test/continuity.mjs` checked the exact release masks at −1 and 0, including the new 4659 crossing, on WebGPU, WebGL and touch. Inspect `artifacts/ue/offscreen/manual{,-low}/camera-11.png`, 19 and 30–34. The folded tower leaves with the correct release. Early ascent shadow and the night handoff are still too dark.

## Previous playable integration

Main at `721ac97` was fast-forwarded and verified on GitHub including the peeled `playable-m2-recovery-world-01` tag. In the main checkout rebuilt both Release CMake trees, ran `tools/assets.py`, `tools/web_data.py`, `npm --prefix web run build`, `tools/desktop_data.py` and `tools/desktop.py --build`, then `SITARA_RECOVERY_ONLY=1` with `--materials`. Both CTest suites passed (71 and 70). The offscreen muted Mac probe matched 16 states and 34 events with a largest section extent difference of 9.11 µm. The 91-frame title proof checked live and previous snapshots, manual save and damaged input. Both browser backends passed at three sizes. See main `artifacts/verify/recovery-main/`, `artifacts/main-recovery/web-{4173,4174}` and `artifacts/ue/offscreen/title/title-{57,69,77}.png`. The previous standalone app remains separate. Windows and physical low-end hardware are still untested.

## Resume and return controls

The mass branch passed all 71 native and 70 WASM CTest cases (`artifacts/verify/ctest-mass-{n,w}.log`). On both pilots, `tests/phase_starts.py --pilot PILOT --incompatible artifacts/pass/reference-3e0/recovered.sitara --day artifacts/mass-full --short artifacts/mass-early --output artifacts/mass-starts/PLATFORM` matched seven continuous checkpoints, resumed crew receipts and command histories and refused incompatible data without disturbing the active session. The mass pilot pair and recovered recording are kept under `artifacts/pass/reference-9987`. From web with BASE set to the branch preview on port 4175, run `REF=../artifacts/mass-starts/native node test/starts.mjs` and `FLIGHT=../artifacts/mass-full/native node test/return.mjs`. Both passed five layouts including WebGL at 320×568. See `artifacts/verify/web-mass-{starts,return}.log` and screenshots in `artifacts/mass-return/web`. Reviewed flight plan, boat, tow, cancel, completion and report. Portrait controls need more room to see the actual tow.

`python3 tools/desktop.py --demo return --offscreen --size 1280x720 --mute` passed 117 controller and observation points, 383 events and the saved recording. The interactive proof adds pause and resume to the automated flight's 381 events. WASM replay maximum position and velocity differences were zero. Crew received at 5147565, 5148065 and 5148565. Inspect `artifacts/verify/ue-mass-return.log` and `artifacts/ue/offscreen/return-30-high-1280x720-proof/{handoff,firstTransfer,receivedAll,report}.png`. In the night shot the action panels cover much of the boat and capsule. Correct framing and exposure. No new packaged or Windows results.
