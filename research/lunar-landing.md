# Indu 01 · Survey landing

Indu is an original uncrewed workshop lander. It follows the [Chandra transfer](lunar-flight.md) into a real simulated lunar orbit. The test launch leaves at 40,800 seconds on the project's 27 December 2026 epoch, plans at T+700 and aims for a 200 km pass. This approach crosses the western near side. It is far from the Chandrayaan-3 site. The project keeps real history separate.

## Design and evidence

- [ISRO](https://www.isro.gov.in/Chandrayaan3_Details.html) X43 lists four 800 N engines and touchdown limits of 2 m/s vertically, 0.5 m/s horizontally and 12° terrain slope. The game adopts those values and adds a 7° tilt limit. X51 page 6 shows a body about 2 × 2 × 1.17 m and a lander mass of 1,749.86 kg. X43 lists 1,752 kg. The workshop uses its own 1,320 kg craft without a rover. Two 140 kg fairing halves bring its total launch payload to 1,600 kg. The 765 kg fuel store and 3,080 m/s effective exhaust speed are estimates.
- [The ISRO briefing](https://www.unoosa.org/documents/pdf/copuos/2024/Technical_Presentations/21PM/3_item_5_UNCOPOUS-CH-3-Aditya-L1-New_1.pdf#page=9) X44 shows a 30 km braking start around 1.68 km/s, a transition near 7 km and a final check at 150 m. Our nominal target is a 30 km low point. The lander starts braking earlier at 38.5 km above mean radius with 1,704 m/s horizontal ground speed and 36.8 m/s descent. It reaches 310 m/s sideways at 6.92 km clearance and descends at 69.9 m/s there. The diagram shows 358 and 61 m/s at 7.4 km. The workshop flies a different vehicle under continuous feedback.
- For shape comparisons, see the X43 annotated views, the spacecraft and fairing cutaway in [X51](https://www.isro.gov.in/media_isro/pdf/Missions/LVM3/LVM3M4_Chandrayaan3_brochure.pdf), the [X49 gallery](https://www.isro.gov.in/chandrayaan3_gallery.html) landing frames dated 23 August 2023, and the 30 August Pragyan image X50. See local descent01-side.jpg, descent12-land.jpg and descent12-photos.jpg. The X49 left/right images form a stereo illustration. The frame labelled LI1 is Earth on 14 July, unsuitable for lunar soil. Use the ramp and horizontal velocity views. X45 shows an oblique disturbance around the actual landing site. The search for reusable meshes found community approximations with uncertain measurement or reuse status. No reference imagery, CAD or third-party model is in the game.

## Dynamics and limits

A carrier can release the payload on the last stage in a closed orbit with a low point above 60 km, a high point below 1,000 km and current height below 720 km. The orbital and mass constraints are gameplay bounds. Conservation of mass, centre of mass and linear momentum is checked at release. The stage and two shell halves move independently and remain available for ten minutes. A minute of assisted pointing precedes the first burn. It lowers the predicted low point until it reaches the player's requested 22–45 km. Coasting stops at the inbound crossing 8.5 km above that target.

The 20 Hz RK4 integrator uses the same gravitational field as the transfer. The lander subtracts the velocity of its point on the rotating Moon. Its controller estimates remaining horizontal braking time from fuel flow and speed. It aims thrust to arrest descent with the remaining acceleration. Approaching the surface, sink commands depend on measured clearance. Horizontal and vertical commands compete for the same thrust. A velocity command can arrest the descent or move across a slope. Direct control tilts the whole vehicle and sets engine power. A zero lever removes thrust at once. Attitude follows acceleration and rate limits, both 7° per second squared and 7° per second respectively.

The model assumes a continuous average thrust with pair or pulse control, a power-sufficient vehicle, ideal navigation, a shared thrust axis and full attitude authority. It omits individual thruster depletion, sensor noise, landing pad compression dynamics, slosh and plume excavation. First contact uses a 1.45 m central clearance envelope sampled every 50 ms. Tilt, local slope and velocity determine survival. It ends at the measured state, without a bounce or rollover model. Landing over a subpixel rock is outside this model.

## Elevation

[X10](https://science.nasa.gov/svs/cgi-moon-kit/) NASA GSFC LOLA supplies a one-degree global average and a 16 samples per degree region from 60° W to 0° and 16° S to 8° N. The first 30 km profile ended near 6.63° S 57.50° W with height −1,777.84 m. Compare [X46](https://imbrium.mit.edu/DATA/SLDEM2015/TILES/FLOAT_IMG/SLDEM2015_512_30S_00S_270_315_FLOAT.LBL) and [Barker et al.](https://pgda.gsfc.nasa.gov/products/54) X47, an LRO LOLA team product registered with the SELENE terrain camera. On 1,024 overlapping bins the absolute mean of the height differences between the finer source averaged by bin and X10 was 10.64 m, maximum 92.78 m. These share LOLA data. This checks orientation and registration only.

The current ground uses a 256 samples per degree region from 60° W to 56° W and 6.1875° S to 7.1875° S, with 512 samples per degree for 58° W to 57° W and 6.25° S to 7° S. The detailed cells span about 59 m, with decimetre quantisation. A blend at each boundary avoids a step. Clearance includes the terrain offset from the 1,737.4 km reference. The slope estimate differences elevations 0.001° either side, with a cosine correction east-west. No metre-scale hazard classification is claimed.

The reproducible source grid `assets/moon/landing.sit` contains 892,192 unsigned words, little endian, following the SILUNA02 header. Use `python3 tools/lunar_contact.py --prepare` with the verified X10 cache. It verifies or downloads rows 3168–3679 of the X46 binary. The 47,185,920-byte range is not committed. The NASA GSFC derived scientific product and [NASA data policy](https://science.data.nasa.gov/about/license) are recorded in X46–48. Credit NASA LRO LOLA, JAXA SELENE Terrain Camera, Barker et al. 2016 and NASA SVS / Ernie Wright. No standalone Kaguya image is distributed. A clean build needs only Python's standard library to check and embed the reviewed field.

## Verification

Run `python3 tests/descent.py --wasm build/wasm/pilot.mjs`, `python3 tests/lunar_contact.py` and `python3 tests/cislunar_benchmark.py artifacts/verify/lune03-src/geometric.txt` with the original X05 vectors as in [the transfer checks](lunar-flight.md#frames-and-sources). The independent DOP853 integrator agreed to 0.000010 m over 3,820.45 s of unpowered descent coast under the same forces. This numerical comparison excludes engine guidance and absolute ephemeris accuracy.

| Native and WASM input case | Result |
| --- | --- |
| Guided 30 km from the test orbit | 6.630441° S, 57.498005° W at −1,786.81 m, 0.795 m/s down, 97.36 kg remaining |
| Cut engines at the 150 m decision | Impact 8.2 s later at 24.96 m/s down |
| Guided 32 km, same orbit | 13.52° estimated slope, fails at 0.795 m/s. Original float samples give 13.51° |
| 32 km, command 3.5 m/s aft with zero sink for 26 s, resume automatic | Landed on a 10.89° slope |
| Change low point from 22 to 45 km | 91.83 km east-west displacement at mean latitude |

Crew evidence is in descent03–13. The first profile sweep incorrectly assumed every gentle descent was safe. The source check at 32 km verified a slope failure. That case now must fail at the original site and succeed after the diversion. The exact route depends on launch and burn timing.
