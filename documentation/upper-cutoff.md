# Cut the upper engine

[Try the last 20 seconds](http://127.0.0.1:4185/flight.html?practice=upper) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=upper&backend=gl&quality=low)

Start the development build from the main checkout with `npm --prefix .local/crew-loop/web run dev -- --port 4185`. In a single checkout with [prepared inputs](../README.md), use `npm --prefix web run dev -- --port 4185`. The [Web-27 package](web-27-pilot.md) also includes these controls.

1. On the title screen choose **P → 0 → Enter**. From the link above just press **Enter**. You start with assisted steering, a running C32-G engine and manual cutoff. The boosters and core have already flown and separated. For a full flight press **F** and take cutoff with **V** once the upper stage ignites.
2. Look at **Speed error**. A positive value means the vehicle needs more speed for the target transfer. The timer is an estimate. The engine points where you steer. Try **W/S** or **A/D** and see how the estimate changes. Leave the stick centered for your first orbit.
3. **4** opens the map. Watch apogee grow. If you switch to a different map panel, cycle back to **Burn** to use the controls. **3** requests fast time. The simulation slows to a quarter speed around the target. Press **Enter** or tap **Cut engine** as speed error reaches zero. The engine cannot restart. **V** before cutoff gives timing back to guidance.
4. Expect three seconds of coasting before module separation. The service module can finish insertion automatically or you can [time that burn too](piloting.md#time-the-service-burn). Both ends of the orbit have to stay between 380 and 420 km for one full unpowered turn.
5. Try cutting as the number falls through **+10 m/s**. Advance with **3**. After a miss go back to Chase and choose **Rewind cutoff → Branch → Fly from here**. Change when you stop. The original flight remains in the replay history.

**F2** pauses for a photograph. **F3** records as you fly. In the standard controller layout, press and release a button to connect. The secondary button switches cutoff mode during the burn. The primary button cuts when manual. Use the left stick for steering in Chase. The flight controls stay separate from the map's camera and the photo controls.

## Why the timing matters

In the straight assisted rehearsal the projected high point moves about 36 km in the last second. These are osculating altitudes at shutdown from the current inertial state, before the module separation impulse, later perturbations and service burn. A green cue marks proximity to target energy. Steering errors can still put the vehicle on an unsafe trajectory.

| Cut relative to guidance | Apogee at cutoff | Outcome with automatic service engines |
| --- | ---: | --- |
| 10 s early | 193.7 km | Unsafe transfer |
| 1 s early | 368.8 km | Insertion outside the band |
| 0.30 s early | 394.0 km | Left the band on the qualifying turn |
| 0.20 s early | 397.6 km | Qualified |
| Same tick | 404.9 km | Qualified |
| 0.20 s late | 412.2 km | Qualified |
| 0.30 s late | 415.9 km | Left the band on the qualifying turn |
| 1 s late | 441.8 km | Insertion outside the band |

The upper stage uses the same 50 ms integration whether supervised or hand-flown. SI_UPPER_BURN (64) addresses SI_UPPER from the pilot. Values 0, 1 and 2 delegate, take control and shut down respectively. The command is available only under upper-stage power and a stop requires a later tick than ignition. Steering and the earlier staging commands remain independent. Changing roles hands control back to guidance. A return to automatic timing past the target cuts immediately. Instructor-injected early cutoff still works. The tank can run dry.

The target specific energy is −μ/(2R + 180 km + 400 km). With positive inertial speed shortfall Δv, the display estimates seconds left as `m / q × (1 − exp(−Δv × q / F_parallel))`. Here m is current mass, q is current propellant flow and F_parallel is the thrust component along the current velocity. The speed target uses the current radius and the two-body energy relation. The estimate freezes that projection and omits subsequent steering, drag and perturbations. If thrust is misdirected or the required propellant exceeds the remaining load, the panel reports fuel time instead. The cue never applies an impulse. See NASA Glenn on [specific impulse](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/specific-impulse/) and the [ideal rocket equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/).

When manual, a specific energy difference under 130 kJ/kg in either direction limits the clock to 0.25×. A difference under 600 kJ/kg caps it at 1× outside that window. A lower requested rate still applies. At the reference speed these limits put the last 16 m/s in slow motion. The manual crossing event anchors retry even if the pilot burns through all remaining propellant. An earlier shutdown uses its own tick. A later manual service exercise keeps the service retry.

## Evidence and limits

ISRO [identifies C32-G for HLVM3](https://www.isro.gov.in/Achievements_of_Department_of_Space_2026.html). [LPSC](https://www.lpsc.gov.in/propulsionsystems.html) describes a 32 tonne load and a 22 tonne-force engine for C32. The [September 2026 CE20 acceptance test](https://www.isro.gov.in/Successful_Hot_Test_of_CE20_Cryogenic.html) concerns the engine for LVM3-M7. The [M6 sequence, page 3](https://www.isro.gov.in/media_isro/pdf/LVM3M6/LVM3M6_Brochure_201225.pdf#page=3) provides a C25 comparison for the order of events. No exact Gaganyaan flight loading, thrust history, cutoff timetable or pilot procedure is inferred. The existing [propulsion estimates](../missions/gaganyaan/propulsion.json) use 32,000 kg, 215,746.3 N and 448 s. Thrust ends at one tick boundary. Tail-off, restart capability, engine management and crew authority remain simplified for the fictional rehearsal.

## Verification · 29 December 2026 UTC

From the crew checkout, check both quiet holds and storage first. Build the native and Wasm pilot and refresh the [prepared browser files](../README.md). Use a fresh path for evidence. From web, prefix each browser test with `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/FRESH node --experimental-strip-types test/` joined directly to its filename. Save separate results. These are local headless Chrome tests with muted output on the same M4 Max as [Web-26b](web-26-return.md).

| Check | Result and evidence under artifacts/verify |
| --- | --- |
| `python3 tests/upper_cut.py --peer` | cryo03-red lacked live guidance. cryo06-red and cryo08-red exposed missing practice and crossing. cryo09 and 24 passed independent vis-viva, quaternion projection, propellant mass and time checks, turning past vertical, authority, forbidden commands, hold during pause, injection, dry tank, early and late cuts, rewind, qualification, uninterrupted practice comparison and both directions of save exchange. Maximum position and velocity differences were zero. cryo05-probe records a wider timing sweep. |
| `ctest --test-dir build/native -j1 --output-on-failure` | cryo12 passed 108/108 in 146.52 s. cryo24 repeated piloting.py and insertion.py with `--peer`. cryo11 checked 45 prepared inputs, including action 64 in the Wasm module, and the kit. |
| `python3 tests/mission.py --wasm build/wasm/pilot.mjs` | cryo18 repeated this with `--exercise`. Native and Wasm agreed exactly on both full paths. abort.py cross-checked escape. phase_starts.py checked eight starts through recovery against these flights. |
| upper.mjs | cryo11-red opened the wrong card. cryo13 passed Low. cryo14 passed High and found obscured controls at 1024×576. cryo15 found a clock collision on the small map. cryo16-red caught the lower 15 px of three buttons clipped at 568×320. cryo17 passed all eight viewports, including fresh save load and flight through a complete unpowered orbit, with opposite early/late retries, photo pause and map on desktop. See cryo17-layout.jpg and cryo17-upper. Phone sizes use touch emulation. |
| upper-live.mjs | cryo20 timed out because the initial connection press was consumed. cryo21 verified the activation interlock and release. A simulated controller in WebGL 2 and a remapped key in the WebGPU map both cut at tick 17508 and reached certified orbit. 1.50 s of simulated flight took 6.026 and 6.047 wall seconds. See cryo21-sequence.jpg. |
| Adjacent controls | cryo19 passed practice.mjs, fly.mjs and insertion.mjs on desktop and smaller layouts. These checks include lost focus, earlier staging and a failed service burn followed by a successful second flight. After retaining framing through the separation coast, cryo23 repeated upper.mjs on small, short, gl and gpu. All passed. starts.mjs loaded 16 older phases and preserved the manual recording. It used REF=../artifacts/verify/cryo18-starts and SAVED=../artifacts/verify/cryo18-short/native/orbit.sitara. |

Still open are the Unreal control panel, a real gamepad, physical phone, low-end PC and Windows validation. The measured 20 s window is specific to this exercise. The control is available during upper-stage firing in other histories too.
