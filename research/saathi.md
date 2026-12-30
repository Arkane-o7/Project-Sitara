# Saathi · orbital workshop

Saathi is a fictional twin spacecraft payload for the player's own rocket. Its short exercise borrows mass, geometry and final approach cues from SpaDeX. The historical flight used PSLV-C60. Neither the launch profile nor the timetable here is an attempt to fly that mission or predict Gaganyaan.

## Reference observations

- [X01 · ISRO mission and spacecraft views](https://www.isro.gov.in/mission_SpaDeX.html) gives a mass near 220 kg per spacecraft, a 450 mm mechanism, an along-track approach and a 10 mm/s final closing target. The integration photo shows blanket seams, asymmetry at the upper sensor deck and the protruding port. The engineering perspectives also show two hinged leaves outboard of each lower rail.
- [X02 · ISRO flight brochure, pp. 4–5](https://www.isro.gov.in/media_isro/pdf/Missions/PSLVC60/PSLVC60-mission-brochure-english.pdf) cross-checks the two vehicles and supplies the 528 W power scale. Its drawings are useful for proportions. Both exterior dimensions and material finish remain estimates.
- [X03 · paired onboard films, 13 March 2025](https://www.isro.gov.in/ISRO_EN/spadex_undocking_successful.html) show how the two port faces separate and how exposed fittings obscure the opposite face. The views have different crops. Use them to check visible structure and axis direction, never to infer distance from elapsed time alone.
- [X04 · ISRO second docking and power test](https://www.isro.gov.in/ISRO_EN/Spadex_Successful_demonstration_of_Second_Docking_and_Power_Transfer.html) describes a 15 m approach and transfer in both directions. Those are the starting distance and player choices used here.

The local evidence folder `artifacts/verify/sathi01` holds comparison material, including the two video samples at zero-based frames 5, 180, 480, 975, 1450 and 1725. No reusable engineering mesh with confirmed redistribution rights was located. Keep reference images and video out of the game and Git.

## Simulation assumptions

The 1,600 kg bay splits into two 220 kg buses, two 400 kg shell halves and a retained 360 kg carrier fitting. Split velocities include spin and carrier recoil. Both spacecraft coast in inertial coordinates using the workshop's 20 Hz gravity, J2 and drag solver. The target is passive in translation. Attitude servos on both vehicles have finite torque. A command specifies right, forward and local up in the target's rotating frame. The chaser spends its own 12 kg reserve on body jets with an 8 N per-axis limit and 2,050 m/s effective exhaust speed. All these hardware values except the mass class are assumptions.

The guidance loop brakes near a 15 m port gap. Manual pulses suspend it. Hold brakes along track and centres the ports. On approach the controller retreats for lateral or pointing error near contact. A port crossing needs axial speed above zero and no more than 30 mm/s, lateral speed below 12 mm/s, offset within 40 mm and tilt below 3°. A bad strike inside the contact area incurs a rebound and damage. A successful latch draws the pair together by 60 mm over four seconds about the moving mass centre. Undock gives 115 mm/s of relative speed and opens the circuit. Only the port collision and an ideal rigid connection are modelled. There is no surface contact solver for the arrays, neighbouring vehicles, nearby shells or carrier.

The panel spring waits four seconds. Incidence, a cylindrical Earth shadow and deployment fraction scale the rated power. Each bus starts at 480 of 600 Wh with a 98 W load. Transfer draws up to 120 W with 90% delivery, limited by stored energy and battery room. The total received counts both directions. Power loss inhibits chaser translation. There is no cell temperature, degradation, wheel saturation or electrical fault model. The carrier remains the launch vehicle on the fleet clock and owns the pair. For docking across two independent launches use the dedicated [Sangam payload](sangam.md).

## Repeatable checks

Run `python3 tests/rendezvous.py --wasm build/wasm/pilot.mjs` with the matching native pilot built. The test checks conservation, deployment gates, coasting, lateral commands, capture, a damaging strike, transfer, undocking, recapture and unattended flight with a second launch. The final speed is measured at the port crossing.
