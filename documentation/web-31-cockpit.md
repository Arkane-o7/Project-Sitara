# Web-31 Cockpit · 30 December 2026 UTC

[Play Web-31 Cockpit](http://127.0.0.1:4367/flight.html) · [Low graphics](http://127.0.0.1:4367/flight.html?backend=gl&quality=low) · [Practise cutoff](http://127.0.0.1:4367/flight.html?practice=upper) · [Local copy](#local-copy). From main run `python3 .local/crew-loop/artifacts/verify/launch31-03/Sitara-Web-31-Cockpit/serve_web.py --no-open --port 4367`.

## Take the stick

1. Press **F** to fly HLVM3 and **X** to sit at the controls. Tap **W/S** for pitch, **A/D** for yaw and **Q/E** for roll once airborne. The white diamond is the command. The amber wings follow the nose. Press **8** for flight data and **Shift+Q** to change seats.
2. Select **MAN SEP**. When the booster cue says ready, use **STAGE**. Wait for the core, **STAGE** again, then **IGNITE** when C32-G is clear. You can let the computer handle releases while you steer.
3. To practise the last 20 seconds of the upper burn, press **P → 0 → Enter → X** at the title. In a full flight select **MAN CUT** during the upper burn. Aim for zero speed error and **CUT**. In Transfer select **MAN BURN**, press **3** to accelerate time and **IGNITE** at zero seconds. **CUT** at zero speed error. **V** changes who controls the sequence and **Enter** gives the order. See [Reach orbit](cockpit.md#reach-orbit).
4. Try cutting the service engines after only 37 seconds. Check the low point, then choose **Rewind burn → Branch → Fly from here**. Your original attempt stays available.
5. Press **F2** for a still and **Esc** to continue. On supported browsers **F3** starts and stops video as you fly. For a different view try **Y** after booster release. For the window, start in [First orbit](m3-mobility.md), advance into daylight, then release your harness with **B**.

## Local copy

Extract `.local/crew-loop/artifacts/package/Sitara-Web-31-Cockpit.zip` in full, open a terminal in the extracted folder and run `python3 serve_web.py` or `python3 serve_web.py --low`. Keep the process open. Use Python 3.9 or later and a browser with WebGPU or WebGL 2. Saves and career entries belong to the same browser profile, host and port. Keep the earlier address for the old logbook or use Flight files to move a flight.

## Build and verify

The offline site uses the game sources at `8b85648` and the prepared crew checkout. Check quiet hours in both checkouts and forecast ZIP and extraction space separately from main including Unreal, worktrees and Sitara movies. Choose a fresh name and output path on a rerun.

```sh
python3 tools/package_web.py Sitara-Web-31-Cockpit --zip-only --include ../.. --include "$HOME/Movies/Sitara"
python3 -m zipfile -e artifacts/package/Sitara-Web-31-Cockpit.zip artifacts/verify/launch31-03
python3 tests/extracted_web.py artifacts/package/Sitara-Web-31-Cockpit.zip artifacts/verify/launch31-03/Sitara-Web-31-Cockpit
```

Local ZIP 44,526,980 bytes. SHA-256 `44e55870fffa940665c90708de5d6cf4d65eefe78f44724f708b07ec2cda36bb`. Simulation `62b83e9089d09737a942acab156f27f683a1e61ceac02e5165a37ccf5d1fa51e`. Compare extracted contents after rebuilding as archive timestamps can differ.

## Flight checks

Evidence paths start in `.local/crew-loop/artifacts/verify`. Run browser tests from `web` with `BASE=http://127.0.0.1:4367`, a fresh `ART=../artifacts/verify/NAME` and `node --experimental-strip-types test/NAME.mjs`. Headless Chrome 159.0.8154.113 ran muted on a development Mac. All flight checks use the shared pilot.

| Evidence | Test and result |
| --- | --- |
| launch31-01 to 03 | Packaging rejected an old 415-entry generated source index. Confirmed that all entries remained in the current 429-entry research file and refreshed that generated copy. Checked all 78 extracted files against the ZIP and all 65 site inputs. All four macOS launch scripts passed through the shell with `--verify-only`. |
| launch31-04 | `bezel` covered boarding, restraints, ready, hold and the crew response. `bezel-modes` covered loss of power, a restored hold, replay, keyboard and pointer controls. `bezel-burn` on nine viewports from 320 × 568 to 1440 × 900 reached 389.016–410.572 km. WebGL and emulated touch also tried the early cutoff and branch. Each original save remained identical. |
| launch31-04-bezel-guide | `HAND_ORBIT=1 ONLY=gl,touch,gpu` flew from T−5 with steering input, booster and core separation, manual upper ignition and both timed burns. All three runs qualified at 388.963–410.520 km and restored in the native pilot. See [controlled-clock checks](cockpit.md#cutoff-and-insertion-checks). |
| launch31-05 and 08 | `bezel-burn-live` with `ONLY=gl`, then `ONLY=gpu`, took a PNG, recorded a live clip and qualified on the player clock. |
| launch31-06-ascent.log | `python3 -W error tests/ascent.py build/native/ascent` passed a full turn, repeat, hold and failure. Half-step differences peaked at 0.3891 m and 0.0004405 m/s. |
| launch31-10 | `package` with `INDEX=../artifacts/verify/launch31-03/Sitara-Web-31-Cockpit/build-info.json` checked the served bytes, title, vehicle and boarding with external requests blocked. `flight-start` retained 5.016 s of countdown after a slow first draw. |
| launch31-11 | In 10, `control-live` sent K while the reload still showed the loading screen. It now waits for the visible console. Restored the active poll, checked the paused warning and held at T−37.85 before resuming. `fly-live` checked launch and orbit sticks, save during input, neutral restore, controller disconnect and replay on both graphics paths. |

### Live cutoff

The live test used the player time controls, including quarter speed near cutoff. It acted on the displayed values. In both runs the pilot cut C32-G at tick 17508, lit the service engines at 61210 and stopped them at 65709. The immediate orbit estimate was 390.194 by 406.040 km. Each spacecraft completed the qualification lap. The test sampled the result at ticks 177325 and 177342 while time was accelerated.

Reviewed the stills and decoded sequences in `launch31-05-bezel-burn-live` and `launch31-08-bezel-burn-live`. The 1280 × 720 VP8 and Opus recordings lasted 9.100 and 9.087 seconds. See the per-backend JSON, `*-timing.png`, `*-sequence.jpg` and `*-cut.webm`. Also inspected `launch31-10-control.jpg` and `launch31-12-package.jpg`.

## Remaining work

This is a local browser checkpoint. The panel, timing cues and manual authority are [fictional rehearsal aids](../research/cabin.md#timing-an-engine-burn--30-december-2026-utc). The camera can still obscure a key. Use the ordinary pilot controls in that case. Navigation through the first scripted seat observation took 13.305 s on the WebGL run and 1.892 s on the WebGPU run. Cache state and test overhead were uncontrolled. Measure startup separately. Vite still warns about the large bundle. Physical phones, gamepads, Windows launchers, slower computers, other browsers, a full flight at normal speed and native gameplay parity remain unverified here.
