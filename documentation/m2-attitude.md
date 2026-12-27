# M2 · Orbital attitude and a window observation

27 December 2026 · Source work on `feature/crew-loop`. Input model `ccc40a1267995ba976ae66acc13789b1811717fd4805babe7835832a35f8d7e5`. [Hardware evidence, controls and estimates](../research/orbit.md). These results cover focused, single-worker C++ and command tests. No new playable delivery is implied.

## Flight mechanics

After the unpowered qualification lap, the insertion steering law disengages. On default drift Euler rotation carries angular momentum without propellant use. The original ascent, transfer and qualification controller still uses an effective angular acceleration limit. It has no individual jet timing or consumption model. Modelled axial inertia uses the vehicle pack cylinders and moving mass centres. Separate wing inertia, flexible modes, pressure transients and nozzle misalignment are unresolved.

A commanded turn uses two opposed service jets for each actuated axis. Net translation from the jets cancels. Pulse mass is number of active jets × 100 N × elapsed time / (285 s × standard gravity). The body torque is twice jet thrust times the selected effective arm. The integration uses the same pulse over both halves when refining, draws from the shared service inventory and scales down the final impulse when nearly dry. `firing` and `thrust` still describe main propulsion. `steering.jets`, `torque` and `flow` describe the last control interval. `parts[SM].flow` includes its consumption. No individual jet commands or flight procedures are inferred.

The target uses a right-handed frame. Track aligns +Z with the local horizontal velocity and +X with orbit normal. Retrograde reverses +Z. Sun places the undeflected panel normal +Y toward the solar direction. Window puts +X at nadir with +Z along track. Hold captures the current inertial orientation. Trim changes that target alone. The controller derives the shortest quaternion error and compares the requested and measured rates in the current body axes. Tracking commands include the rotating frame rate. No pose is assigned to the requested target.

The controller at 20 Hz commands up to 1.5°/s *relative* slew with a braking margin. A small-angle deadband allows coasting after a pulse. The acquisition flag requires less than 0.5° error and 0.08°/s rate error for two seconds. Both acquisition and the subsequent observation limit time acceleration. Losing bus power or exhausting the service propellant leaves the craft drifting until the player makes a valid new choice. Restoring the bus cannot start a burn.

## Small checks completed during quiet hours

Before the change the scenario test failed on `rcs_force`, the flight test on the missing pointing command and the pilot trace on `steering`. For each focused check the new pack was generated with `python3 tools/scenario.py missions/gaganyaan .local/generated/sitara/data.hpp`. Used Clang C++20, single worker, low process priority, contraction disabled, changed sources and the existing reference archive for unchanged numerical functions. The short command check compiled the flight, pointing, duties, access, forecast, network, control, session, recorder, API, serializer and command adapter together in a local test unit. The source units and scripts are versioned. Temporary executable, generated header and measurements stay outside Git.

- `python3 tools/check_kit.py` passed 41 decisions and 133 indexed sources. `python3 tests/scenario.py` passed, including five new rejected packs. No division by zero for an empty propellant tank.
- [Pointing](../simulation/tests/pointing.cpp) checks sign invariance of a 180° turn, a 45° principal-plane gravity moment, the nadir and night rays, a horizon miss, fuel starvation and exact paired impulses. An initial solar test used a vector already aligned at the start. The test now starts away from the goal. For a 300 s equatorial run with a common 20 Hz controller the following results held at both 20 and 40 Hz physics.

| Target | First inside limits, s | Peak absolute rate, °/s | Peak error after 180 s, ° | Total used, kg |
| --- | ---: | ---: | ---: | ---: |
| Reverse | 127.75 | 1.5613 | 0.1817 | 0.465134 |
| Right window | 65.95 | 1.5121 | 0.2937 | 0.228989 |
| Sun | 46.90 | 1.5307 | 0.2846 | 0.808617 |

A two-sided correction originally used 0.665499 kg during the window hold alone. Subtracting an angle deadband still used 0.500913 kg. It kept counter-firing as soon as a single pulse drove the residual rate past the opposing threshold. Allowing that correction to traverse the admissible interval cut consumption to 0.025046 kg. Checked the same 0.5° late error limit, 0.22 kg hold budget and 0.03 kg step-refinement budget.

- [Flight check](../simulation/tests/orbital_duty.cpp) launches through certification at tick 176438, conserves angular momentum on a 900 s free drift to relative error below 1e-10 and accounts for pulse mass at all 3400 control ticks of the first turn. All four controlled targets also locked with the experimental gravity-gradient torque on. Errors at 200 s ranged from 0.2025° to 0.2578°. Lock times matched within one tick and propellant differences stayed under 0.03 kg at half step. Main thrust stayed zero. Tested battery isolation, restoration, trim, pulse starvation with 0.3 g remaining and loss of authority.
- `python3 tests/pointing.py .local/command_check` passed. The spacecraft was sunlit at tick 179838 while the tracked ground remained dark. Cancelling the powered experiment at 9.95 s erased the incomplete exposure. A second attempt, including restore after five seconds, recorded at tick 248837. The ray intersected the sphere at 9.52796° S, 90.89856° E with a geometric Sun elevation of 57.134°, slant distance 393041.29 m and 0.66192 kg of propellant spent since selection. Recomputing the ray from the quaternion and inertial position met 1e-7° and 1e-5 m tolerances. A failing check caught a reset of the finished timer on opening the breaker. Both the fix and the ten seconds now persist. The saved trajectory, rewind and return to live matched. The 35 radio reference frames and Node isolation checks also passed on the changed orbit model.

## Uncontrolled rotation is sensitive

[Diagnostic](../simulation/tests/drift.cpp) starts at actual certification and uses 72 hours of central gravity plus J2 without drag. This is a deliberately coarse calculation outside the player clock. Compare each attitude with the previous larger step. No service jets are used.

| Step, s | Free minimum battery | Gravity gradient minimum battery | Gradient end angle difference |
| --- | ---: | ---: | ---: |
| 2 | 84.83% | 84.41% | — |
| 1 | 84.83% | 83.57% | 151.69° |
| 0.5 | 84.83% | 84.66% | 31.69° |
| 0.25 | 84.83% | 78.93% | 149.20° |

The free coast agrees to displayed precision. The torque case is sensitive to the initial nearly tangential alignment and discretization. These results alone cannot distinguish a physically unstable trajectory from accumulated numerical error. Until the fine study is checked, the tidal term is an explicit **instructor experiment**. The default has no environmental torques and no hidden damping.

## Checks still due

After quiet hours and a storage forecast build the normal native and WebAssembly targets. Run `ctest --test-dir build/native --output-on-failure` and its WebAssembly counterpart, `python3 tests/pointing.py build/native/pilot`, `python3 tests/coast72.py` with explicit output and both pilots, and the existing radio, power and portable regressions. Build the optional `drift` target separately and run `build/native/drift +` for the fine sensitivity series. Do not infer 20 Hz convergence or the three-day live result from the diagnostic. Add actual desktop and browser panel checks including charge, controls, lock and window screenshots before claiming a playable task.
