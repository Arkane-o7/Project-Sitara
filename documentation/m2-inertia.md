# M2 · Crew module diameter and the return corridor

27 December 2026 · Model `1c9e4254627b8d595a2a857882686e85ed83c35cfeda8d0875ff8ab38daf09d9`. This supersedes earlier [attitude timing](m2-guide.md) and [interface residuals](m2-return.md) for the source branch. No replacement of the packaged systems flight.

The [geometry sheet](../research/geometry.md) and [G30](https://www.isro.gov.in/media_isro/pdf/AnnualReport/Annual_Report_2019-20.pdf#page=70) agree on a 3.50 m diameter by 3 m total envelope. The flight model still used 4 m for the capsule alone. At 5000 kg the estimated uniform cylinder inertia about the centreline drops from 10000 to 7656.25 kg m². The transverse value drops from 8750 to 7578.125 kg m². The new [mass test](../simulation/tests/mechanics.cpp) failed on the old values. The real mass distribution and final dimensions remain uncertain. This changes the reference area in independent crew flight and jet effectiveness both before and after separation. The stack area and initial mass stay unchanged.

## A small inertia change exposed a control error

The [reference flight](../tests/return_reference.py) compares the live crossing with an ideal preview that assumes perfect retrograde thrust. Its 2 km tolerance was retained. Each test starts from the same launch. The comparison below uses ignition at world tick 180000. The [additional sweep](../simulation/tests/corridor.cpp) tries 12 other ignition times, from first lock through the next orbit, retaining the same margin on each.

| Case | Displacement at 120 km | Sweep |
| --- | ---: | --- |
| Previous diameter | 267.94 m | Single comparison |
| Revised diameter, original controller | 4857.68 m | Failed first comparison |
| Tighter deadband during main thrust | 951 m | 4 misses, worst 3198.60 m |
| Corrected for off-axis impulse | 196.77 m | All passed, worst 423.39 m |

[Feedback](../simulation/src/duties.cpp) integrates the difference between the applied thrust increment and that requested along local retrograde. During the burn the controller asks for an opposing correction spread over 15 s, capped at 0.35°. The powered deadband is 0.025°. These are game settings. The same finite couples rotate the body and spend fuel. Neither the predicted site nor the desired attitude overwrites the actual state. Service jet consumption from commitment across the sweep peaked at 0.4616 kg. This is additional to the main burn and excludes preparations.

## Results

- The updated independent integration differed from the original ideal calculation by about 1.2 microseconds in time. The actual state differed from the forecast by 0.0259 s. From the actual release to the interface, an independent integration with drag agreed within 0.000037 m and 0.00000084 m/s. At tick 214560 the speed was 7860.031 m/s inertial, angle −1.958434°, location 21.760834° N, 9.978548° W. Early return is still unsuitable for the Arabian Sea.
- First-lock commitment burned 481.10 s using 342.631 kg of main propellant. Automatic separation led to a 0.200° pointing error at 120 km and 0.107 kg CM control use. Early release gave 0.225° and 0.086 kg. Step halving, physical separation checks, power interruption, invalid commands, seeking, rate limits and individual restarts at ticks 185000, 210867 and 214560 passed.
- The [two observation exercises](m2-guide.md) passed all 42 command states each. Dusk and dawn depend on observer position as well as time. The light edge moved by one full-boarding tick and two quick-launch ticks. At the full epoch the saved fix shifted to 50.55° E at two-decimal precision. The independent sight display, orbital duty and pointing checks passed. The source index, bad scenario cases and syntax check passed.

## Repeat

Use [the return procedure](m2-return.md) with the new matching model. The quiet-hours runs used one small local C++ executable per test and the same source harness as that report. The extra tests ran via `.local/crewMass`, `.local/dutyNow`, `.local/corridor` and `python3 tests/attitude_console.py --native .local/command_check --quick`. The normal CMake build should run the new `return_corridor` test too. Rerun native, WebAssembly, UE and browser paths after quiet hours. No visual or hardware results are implied. Current controller performance only bounds the discrepancy in this particular model. Actual entry dispersions, splash accuracy and missing atmosphere information remain open.
