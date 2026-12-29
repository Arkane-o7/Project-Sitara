# Fly the capsule home

Start the [entry practice](http://127.0.0.1:4185/flight.html?practice=entry) and press **Enter**, or use **P → 2 → Enter** from the home screen. For this development version, run `npm --prefix .local/crew-loop/web run dev -- --port 4185` from the main checkout. The Web-25 archive predates these controls.

At 120 km the outside view is almost dark. Watch the requested angle and amber needle as the capsule starts to glow. The six readings on the left come directly from the pilot. Altitude is above the reference sphere. Air speed is relative to the wind. Vertical speed is radial. The load excludes gravity. The last two readings show heat flux and the remaining heat budget as a percentage of nominal capacity.

- Tap **Q** or **A** to bank 15° left. **E** or **D** banks 15° right. **R** requests level. You can use the three on-screen buttons or flick the left stick once per step and press the primary controller button to level.
- The white diamond marks the request. The arrow follows the measured angle. The jets need time and propellant to move it. The first change returns the clock to 1×. Use **2** to request 10× and **1** to slow down. Critical events can cap the effective rate.
- Try three taps left. Wait about 150 simulated seconds until you see **Entry blackout**. **F2** opens photo mode. **F3** records video. **F5** saves your flight. **R** returns lift toward vertical. Do it early enough to make a difference.
- New bank requests close at 35 km or sooner if the capsule loses power, propellant or shield pointing. The descent sequence continues. **N** opens Return and recovery for a finer 5° step, backup options and recovery tasks as they become available.
- Try holding the bank until splashdown. Use **F8**, return to blackout, then choose **Fly from here** to try leveling. From the log you can return to the original branch.

This is a fictional control scheme for a simulated rehearsal. [Evidence and estimates](../research/return.md#steering-the-entry) explain how the signed angle changes lift. The two flights below have the same saved history through T+70:41:35.5. Distances use first water contact and the model's reference sphere, measured from the planned 14.5° N, 72° E target.

| Action at blackout | First water contact | Miss | Peak load |
| --- | --- | ---: | ---: |
| Keep 45° left | 15.961° N, 69.876° E | 280 km | 3.59 g |
| Request level | 14.672° N, 71.949° E | 20 km | 3.21 g |

## Verify

Run `python3 tools/quiet.py --check`, forecast space for captures and start the preview. In `web` use `node --experimental-strip-types test/entry-input.mjs` for the phase link, standard controller API, letter reassignment, letters off, replay, branch and save. This check drives the same WebAssembly pilot as the game. Only the input port is emulated.

Use `test/entry-pilot.mjs` for live left and right bank, the force vector, closeout, pause, photo return and six instrument readings. Use `test/entry-frame.mjs` for 36 independent envelope projections through parachute opening and splashdown. Both use the same Node command. Set `BASE` for another server and `ART` for separate proof directories. The two tests project 48 samples on each of four capsule rings at the measured attitude. The constraint covers the hull in the default live view. Hot gas can extend beyond it. An intentional zoom can fill the screen.
