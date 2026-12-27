# Stern transfer and the well deck · M2

In the development checkout run `python3 tools/desktop.py --mute`. For the browser use the preview of the matching build. On the title press **P**, **4**, **Enter**, then open **N** for **Transfer to ship**. Let the boat clear and choose **Haul in**. Temporarily ease the lines to see drift. Latch when steady, close the gate and drain. Close the panel between orders. **Home** restores the director. Use **6** instead of **4** for the shortened daylight exercise from water contact.

## Scope and evidence

REC.Ship 2 is a ballasted rehearsal vessel. REC.Gate 1 and REC.Bed 1 are separately articulated. G11 documents a well-deck trial with a mock-up. Its vessel identity is unconfirmed. Use the [source notes](../research/recovery.md) and [index](../RESEARCH.md) for photographs, dimensions and limitations. No external textures, meshes, film, recordings or marks were imported. The reference vessel for the exterior is INS Jalashwa photographed on 8 April 2025. The internal equipment and fixture are interpretations for the simulation.

The stern centre at mean water is the origin. Local axes point starboard, forward and up. The ship faces south on station. The north-facing entrance aligns with the lines in the solver. The simulation supplies the moving position, opening, level and loads. The ship remains level, without independent roll, pitch, ballast transfer or a steering solution. The moving boat and capsule continue to respond to their local sea.

| Endpoints | Source or assumption | Actual in both meshes |
| --- | --- | --- |
| Stern to stem | G94, G101 class length 570 ft = 173.736 m | 173.740 m |
| Extreme transverse width | G101 class beam 84 ft | 25.6032 m |
| Mean sea to keel | G94 class analogue, actual ballast unknown | 6.710 m |
| Sill to forward end, clear width, floor to beam | G101 class 168 × 50 × 20 ft | 51.2064 × 15.240 × 6.096 m |
| Sill below water and support centre inboard | Rehearsal estimates | 1.65 m and 26 m |
| Five winch eyes | Five solver endpoints, converted from ENU | Within 0.01 mm at display time |
| Cradle crest | Nominal 0.80 m above deck, less elastic compression | Live force divided by nominal spring stiffness |

The 30.48 m G94 planning envelope remains in collision avoidance. The visual beam follows G101. The gate swings through 90° about the model sill over the simulated closure. The six support shoes share a visual plane derived from the solver's total load. Local dampers, individual shoe loads, capstan rotations and door seals are unmeasured. The boat, collar, eyes and gate poses use the same Earth rotation epoch. The well camera tracks the pulled module, reverses toward the closing door and returns to the cradle. It limits the eye against the galleries and the roof. The sea detail follows the boat only during the boat shot.

## Camera review

`python3 tools/compare_ship.py --first` and `python3 tools/compare_ship.py` reuse a single pinhole fit. Initial controls are the stern, stem and two estimated deck shoulders. The latter, the unknown lens and the different ballast limit calibration. G109 uses pixels (451,134) to (843,667) on the 1000 px preview. The web survey uses the same projection at 1280 × 720 and crops horizontally for review. It changes only the camera. G107 independently puts the bridge well forward of the mainmast. After the first fit, moved the bridge from station 118.4 m to 148.69 m and the mast from 101.7 to 123.712 m. Revised the upper works, crane and foredeck, lowered the aft flight deck, and tapered the stern to better show the fairleads. The camera was held fixed. These are model stations, not published coordinates.

| G109 landmark, 449.9 px length | First projection error, px | Second, px |
| --- | ---: | ---: |
| Aft spot | 5.35 | 3.82 |
| Forward spot | 1.28 | 0.14 |
| Aft paint starboard | 2.70 | 5.69 |
| Aft paint port | 8.80 | 7.43 |
| Forward paint starboard | 6.09 | 2.23 |
| Forward paint port | 19.35 | 11.52 |
| Crane | 53.33 | 6.68 |
| Bridge front | 113.18 | 5.91 |
| Foredeck | 73.54 | 8.01 |

Median and maximum fell from 1.96% and 25.16% to 1.31% and 2.56%. **Open.** Both exceed the 1% and 2% targets. The after starboard corner worsened. These nine points informed revision 2 and cannot independently certify its accuracy. The bow contour is still too full, the surface too even and the bridge fitout sparse. The port-quarter check against G108 uses a 395 × 211 crop beginning at (396,402) and aligns the two top gate corners with a single scale. Left and right upper fairlead offsets are (+6,+8) and (+9,+5) px. The deck lip is 7 px high. The apparent waterline is 23 px high with the ship ballasted for recovery. The light through the upper opening is too strong. The 17 vertical channels and upper gap are present.

G11's gallery shot shows a higher observer, timber runners interleaved with horizontal rubber, an orange collar, line handling and frothing water. Survey 13 checks those relationships near the sill. The response team on the catwalk, cradle handoff, wet surface disturbance, detailed staining and the unidentified trial rig still need work. The suits, hatch activity and disembarkation need a distinct review. G111 is a separate exercise. No attempt to identify its well with G11.

## Verification on the M4 Max

- Pre-change failures are in `artifacts/verify/well-mesh-red.log` and `ship-pose-red.log`. Run Blender with `--background --factory-startup --python-exit-code 1 --python blender/rescue.py -- build/assets`. Both `python3 tests/launch_boat.py` and `python3 tests/well_mesh.py` passed at both levels, including the 91 gate positions. The entire pack is 88,390 triangles on High and 38,678 on Low. `python3 tests/desktop_data.py` checked packet coordinates and sockets. Unreal `--probe` measured 737 and 675 sections across four packs. Largest bound difference from the GLB was 0.0092 mm or less.
- Build native and Emscripten targets, then use `ctest --test-dir build/native --output-on-failure` and its `build/wasm` counterpart. 70 and 69 checks passed. `tests/recovery_scene.py` passed on both pilots. Full and exercise runs with `tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/well-full` and `--exercise` to `artifacts/well-early` agreed byte for byte. The seven `tests/phase_starts.py` entries and fresh restores match each route. No recorded state or event was substituted.
- Refresh the packs via `tools/assets.py`, `tools/desktop_data.py` and `tools/web_data.py` as described in the build guide. Run `python3 tools/desktop.py --build` and `SITARA_RECOVERY_ONLY=1 python3 tools/desktop.py --materials`. Then `python3 tools/desktop.py --rescue-test --offscreen --mute --size 1280x720` and repeat with `--low --size 1024x576`. All 32 poses and states matched the pilot on each tier. In `artifacts/ue/offscreen/rescue` and `rescue-low-1024x576` inspect frames 17, 20, 22, 23–26 and 29–31.
- `npm --prefix web run build` passed with the existing chunk-size warning. Run `cd web && BASE=http://127.0.0.1:4175 node test/rescue.mjs`. WebGPU 1280 × 720, WebGL 2 at 1024 × 576, and 393 × 852 and 320 × 568 touch views each passed 36 live frames and 21 controls. `REF=../artifacts/well-starts/native BASE=http://127.0.0.1:4175 node test/starts.mjs` passed the published browser matrix including all seven WebGPU desktop starts.
- Before images are under `artifacts/verify/pre-ship`, `ship-v1` and `ship-v2`. After images are under `artifacts/rescue/web`, especially `gpu-gallery.png`, `gpu-quarter.png` and `gpu-aerial.png`. Local comparison plates are `artifacts/rescue/comparison/G109-first.jpg`, `G109.jpg` and `G108.jpg`. The first water pass bridged the dry deck to open water at the walls. The corrected materials mask the dry interior with the live sill, dimensions and water level. The shaded surface approximates the ceiling, with reduced micro-ripples and grouped work lights. Wet-edge interpolation near the fenders and the crew view during extreme manual zoom remain under review.

No Windows, physical entry-level GPU, mobile hardware, fresh package, full night extraction or release verification is claimed here. The ship needs further angle and fitout work under [the model criteria](../MODEL_ACCURACY.md).
