# M1 · Study the live flight in Unreal

27 December 2026 · Q03, Q05, Q09, Q11, Q16, Q25. The [section algorithm](m1-section.md) and Blender manifest now feed the desktop inspector. See [controls and prerequisites](../README.md). The local Mac build uses Development Editor in game mode.

## Geometry and state

The actor creates a transient display copy of each stage and of the two movable covers when inspection opens. Meshes in the physical scene retain their original positions. The display organises attached stages in a vehicle-aligned frame. Detached and landed bodies are individually selectable from the list. Reassembling the active stack only restores parts still physically attached. Spacing is illustrative. The values on the right are the selected snapshot's mass, propellant and mass flow. A stopped motor shows its real zero flow. The tank walls and solid grain represent the construction model, with no assertion that the illustrated grain volume follows its burn. The layer area describes the model.

An orthogonal basis change converts the Unreal vertex buffers from north, east, up in centimetres to east, north, up in metres. The display copies use the original material for their new cut faces. Bounds are conservative. Transparent X-ray shells and clipped surfaces are excluded from selection. The clock retains its current setting unless the player explicitly pauses or resumes. The inspection lights and studio backdrop are for geometry study. They do not represent flight illumination.

## Repeat the interaction test

Build the native library and Blender assets, then run

```sh
python3 tools/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --materials
python3 tools/desktop.py --inspect
python3 tools/desktop.py --low --inspect
```

The input sequence goes through the engine controller. A test-only advance through booster release runs the real core. The Python check reads the client snapshots and camera and mesh locations. Both presets passed 42 captures each. Local evidence in `artifacts/ue/inspect/` and `artifacts/ue/inspect-low/` includes `probe.log`, `game.log` and `inspect-00.png` to `inspect-41.png`.

- The initial inspection left the paused snapshot bit-for-bit equal as JSON values. Verified camera return twice, on the pad and after separation. Checked the west booster, capsule and crew arm against independent transforms from every snapshot with a 0.1 mm tolerance.
- At 12.875 m the modelled casing cut measured 0.54272752 m² high and 0.53993199 m² low. A central ray hit the selected booster, passed through empty space after filtering to casing alone and hit the booster after undo. Changing the spacing moved the two display axes from 7.84 m apart to 22.501 m, then back to 7.84 m. No physical stage moved during this paused sequence.
- The active set changed from seven to five after the boosters left. The released motor could be studied alone. The five-part cut, moving plane, isolated core, oblique cut, X-ray and return to ascent passed. A single full ascent cut took 6.46 ms high and 2.58 ms low for the display refresh on this Mac. These exclude rendering, initial instance allocation and GPU upload.
- Compared the first black-background pass with the neutral studio and adjusted the light, focal-plane ruler and camera margins to keep the stack away from the controls. Reviewed local `artifacts/section/{ue-first,studio,studio-low,ue-flight}.jpg` and full-size capsule views.
- Separate `--probe` runs at high and low each matched 11 snapshots, 21 events and 30 origins. The largest origin error was 7.06 μm rounded up. `--keys` passed all 11 camera, hold and time-control inputs. The material command reported the existing unavailable Android SDK. This test targets the installed Mac toolchain.

Open work includes historical selection, finer subsystem separation, flow and thermal and structural views, user hardware, and a complete direct mouse and controller run. The automated proof exercises keyboard input and casts selection rays on true geometry. It does not simulate holding a physical mouse on the handle.

After integration, repeated the route and Low cabin proof. Both passed through their final expected viewpoints. Low reached verified orbit after using all three seats, both ports and a hold. The combined local run is in `artifacts/ue/study-reg.log`.
