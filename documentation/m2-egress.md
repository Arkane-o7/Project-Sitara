# M2 · Crew handover

**State of evidence on 27 December 2026** — Isolated command and C++ checks on the short open-water exercise. No continuous three-day result, graphics, integrated pilot or packaged build is claimed here. See [measurements and limits](../research/recovery.md#crossing-the-pressure-boundary). All controls are rehearsal mechanics.

## Sequence

After [dry support](m2-well.md) recovery role 7 addresses the ship (6). The flight crew (1) can act from the capsule (1). `SI_EXIT` is action 47.

| Value | Effect | Guard |
| --- | --- | --- |
| 1 | Open the manual bypass | Supported and drained, valid exterior air, bypass closed |
| 2 | Move the pressure hatch | Differential within ±40 Pa for 2 s and still within tolerance |
| 3, 4, 5 | Assist seat 1, 2, 3 respectively | Fully open hatch, occupied seat, free route. The pilot assists only the selected seat |

The cabin can also use the existing hatch and restraint actions. Select another occupant with `SI_CREW`. After a transfer the view automatically follows the next remaining occupant if needed. The retrieval role can take any remaining seat. Assistance unfastens an occupied restraint unless that crew member already did so. The aperture opens without spacecraft power. The other panel departed with the shroud.

The wire object `recovery.egress` is null before dry support. `allowed` uses bit (action − 1) for physical availability, independently of authority. The differential is cabin minus exterior in Pa and flow is positive inward in kg/s. `exchangeKg` accumulates O₂, CO₂, water vapour and inert gas, with that sign. `habitat.occupants` and `received` are separate masks. An occupant outside the cabin may still be in transit. The phase becomes `recovered` only after the last receipt. Simulation time then stops and commands cannot modify the result. Save, inspection, seek and branch facilities remain separate.

## Measured short flight

Model `09905b60`. Charge, gas, weight and occupant positions come from the core. For each moving person we remove the point already counted in the capsule and add back the share still borne by the vehicle at the current position. The reference position and spin velocity move with the centre of mass. Principal inertias use a diagonal approximation and the deck takes the transferred load. Gas exchange is treated as centred. The seat datum is a proxy for the suited mass centre.

| Event | Tick | Observation |
| --- | --- | --- |
| Open bypass | 281744 | +501.705 Pa, 4,738.504 kg, 46.343 kN support |
| Permit release | 281851 | 5.35 s since command including the dwell |
| Pressure hatch clear | 281891 | Three available stations |
| Centre received | 282391 | 45.512 kN support, 321.77 W metabolic heat |
| Right received | 282891 | 44.680 kN support, 160.89 W |
| Left received | 283391 | 43.849 kN support, 4,483.474 kg, zero cabin metabolic heat |

## Checks

The pre-change pilot rejected the valve command. Under quiet hours the single-worker development probe compiled the changed core sources together against existing unchanged numeric and terrain objects. The four cases ran separately with `python3 tests/egress.py --native .local/command_check --restore --case NAME`. `pressure` restored during venting and rewound before equalization. `handover` restored with half of the centre crew member's weight transferred. `manual` cut bus power, restored during hatch movement, released the right restraint and finished in right/left/centre order. `guards` covered pre-drain scheduling, wrong actor, duplicate and busy seats, early opening, ineligible selection and terminal commands. All passed. In the separate gas test a 502 Pa positive differential expelled 0.028102 kg. A 615 Pa negative differential admitted 0.034482 kg. Both approached equality monotonically. `python3 tests/scenario.py` and `python3 tools/check_kit.py` passed.

Repeat with `ctest --test-dir build/native -R 'transfer_air|egress_api' --output-on-failure` and `python3 tests/egress.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore` after full builds. Verify the scheduled return independently, including its actual boat and ship positions and the equipment available on arrival. The exercise places the ship near an earlier diagnostic landing and does not validate the nominal recovery region.
