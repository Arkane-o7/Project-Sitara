# Astronaut career

[Astronaut career](http://127.0.0.1:4185/flight.html) · [Five exercises](#five-flights). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Press **C**, start **Launch watch**, then press **Enter** three times. Press **H**, wait at least three simulated seconds, then press **H** again. Each qualification opens another exercise. **F** still puts you at T−5 immediately and **P** opens all practice flights. Use **F2** for a still and **F3** to record while flying. Web-28 predates career.

This is a fictional training sequence for the game. The time limits, order of exercises and controls are design choices. They have no status as astronaut instruction or ISRO procedures.

## Five flights

| Exercise | What to do | What earns credit |
| --- | --- | --- |
| Launch watch | Board, confirm and start the count. Use **Hold count** while the countdown is still running. Watch the hold timer, then release. | A pilot hold followed by a pilot release at least 60 simulation ticks later. Space stops both clocks. An early release lets you try again. |
| Cockpit readiness | Move forward across the access arm with **W** or ↑. Use **O** to open the two covers. Wait for both to clear. **F** boards, **B** buckles your seat and **O** closes the covers. Confirm ready after the other crew have fastened their belts. | The pilot enters through the open hatch, operates a restraint and clears the readiness interlock with all three people secured. Assisted boarding skips these actions. |
| Pad escape | Begin on hold. Use **N**. Select **Fire escape motors** and confirm. Close the panel for the exterior view. | The pilot commands escape. The crew module separates, hangs under the mains and reaches the water. Releasing the hold and letting the boosters ignite fails this objective. |
| Orbit insertion | The start clock is a prediction. Ignite with **Enter** near zero. During the burn watch **Speed error** and cut with **Enter** near zero again. Use **3** for the long coast and **1** for real time. | Both commands must come from the pilot. The flight must complete the same unpowered lap inside 380–420 km as the standard mission. An early cutoff or a delegated command has its own debrief. |
| Crewed rehearsal | Fly from T−5. After the orbit check, press **N**. Plan day three, approve and confirm. Follow entry and splashdown. In **Recovery team**, follow the radio fix, send the swimmer, tow, secure the capsule, pump out the well, equalize pressure and bring the crew aboard. | The stack lifts off, completes an orbit, returns through the nominal window and reaches the water. The exercise ends when all three crew members have transferred. A shortcut through the early pass does not count. |

The on-screen commands also work without letter shortcuts. Switch between the flight menu and **Astronaut career** to review an ongoing attempt. The career panel stops the game clock. Close it to continue flying. A debrief waits for photo mode, recording, a hidden HUD, replay and other open panels. To view it, return to the normal flight display. Keep flying after a debrief with **To flight**. To try another exercise immediately, choose **Next exercise** and review its briefing.

The final exercise records how far you landed from the intended zone centre and how far your entry took you from the prediction at ignition. Use [Flight log](entry-piloting.md#flight-log) to see when and where the capsule landed. Both distances describe the moment of first contact. A previously saved summary keeps its original wording. Retry to record a new attempt.

## What stays on this device

Use the same browser profile and local address. Each objective saves the current exercise. Opening **Astronaut career** from the flight menu saves an active attempt at its current tick. Use **Career** on the opening screen and select that exercise to resume. If you retry an exercise, the first qualifying recording stays in the logbook. Career autosaves leave the ordinary save, automatic flight checkpoints and film files separate. **F5** deliberately writes your ordinary flight slot too. Selecting a phase or opening an ordinary save starts free play. Reviewing an older tick cannot earn a new qualification.

The portable C++ API exposes `SI_CAREER` for the five `si_course` values. The pilot request `career N` returns a read-only assessment and the corresponding recording together. The evaluator checks ordered simulation events and accepted commands. It neither writes a vehicle state nor increments a sequence number. On restore, the pilot rebuilds the recording through the same loader and recomputes the assessment. No new flight-save format is required.

The local `sitara.career.1` profile has an integrity check, the rehearsal model identifier and a bounded number of attempts and awards. Checks detect accidental corruption. They do not authenticate scores. Incompatible data, a changed slot in another tab, unavailable storage or a full quota leave the last stored data alone. The panel warns when subsequent qualifications can only be kept for this tab. Clearing site data removes this local history.

## Verification

From a built development checkout with the matching native pilot and locally staged WebAssembly, start Vite as above and run these checks. Use a fresh automated browser context for each run. Check quiet hours and forecast storage first.

```sh
python3 tests/career.py --peer --full
ctest --test-dir build/native -j1 --output-on-failure
python3 tests/browser_package.py
cd web
node_modules/.bin/tsc --noEmit
node --experimental-strip-types test/career-book.mjs
BASE=http://127.0.0.1:4185 node --experimental-strip-types test/career-live.mjs
BASE=http://127.0.0.1:4185 ONLY=small,touch,side node --experimental-strip-types test/career.mjs
BASE=http://127.0.0.1:4185 ONLY=gpu,gl FULL=1 node --experimental-strip-types test/career.mjs
```

On 30 December the two pilots agreed across 28 reads including delegated commands, a too-short hold, a missed orbit, early return, assisted boarding, reload and recovery. Both browser renderers cleared five exercises and retained the awards. The live WebGL 2 test held the count, opened photo mode, checked stopped time, released, cancelled and confirmed a retry, reopened it after reload and scrubbed replay. The narrow layouts exercised the first four courses and started the fifth with a mixture of touch emulation and keyboard input.

For the long test, the native pilot first flies from the same T−5 start under the test's chosen inputs. It waits for actual recovery conditions to find the command times. The browser advances the flight between inputs, including a save and reload. The test compares the full list of 367 event names and ticks and the final position and velocity. Recovery completed at tick 5155977 with seat order 2, 1, 3. This run omitted optional orbital work and reached the water at a different location and tick from the separate named return fixture. The landing was 14.727 km from the centre of the fictional 150 km zone, 1.336 km from the prediction at burn and 1.373 s later than forecast. With the optional radio and observation work, the same measurements were 14.597 km, 0.942 km and 1.449 s late. In the comparison runs (`well16-aim.log`), the two actual contact points were 562 m apart. Repeating with and without launch assistance and moving approval by one tick made no difference. Restoring the orbital duties reproduced the standard landing. Compare the final prediction to actual contact when checking the 3 km tolerance.

Local evidence under `artifacts/verify` includes `path04-career.log`, `path05-suite.log`, `path11-career`, `path16-title`, `path17-career`, `path17-overview.jpg`, `path21-live.jpg` and `path21-flight-start.log`. The first WebGPU dry deck and open hatch took 10.379 and 11.879 seconds including accelerated simulation, submission and queue completion on path17. The accelerated check waits for submitted work separately from input and screenshot deadlines. It cannot establish an interactive frame rate. Physical controllers, Windows, integrated graphics and a native logbook remain open.

### Resume a hold · 30 December 2026 UTC

Press **C** on the title screen. Start Launch watch, press **Enter** three times and use **H** during the count. After the exercise saves the hold, reopen the same address with the same browser profile. In Career select **Resume**. Compare the held time and the poll before releasing the hold.

The repeatable case in `test/career.mjs` uses a rejected short hold followed by a fresh hold and a real reload. Set `HOLD_ONLY=1 ONLY=gpu,gl` on the ordinary browser test to stop after the saved hold and inspect pipeline counts. The full test still covers all five exercises.

In Web-30 launch30-08 on WebGPU, the initial exercise opened in 781 ms. The 18.584 s delay identified in the log was the second start, reloading tick 79 of the same exercise. Gate08 reproduced a slow resume at 18.558 s after the fresh start had been updated. Gate18 counted 126 WebGPU pipelines, all synchronous, and measured a 16.478 s callback gap. The development build now prepares the actual launch view alongside the two cabin views when reopening a sealed capsule on the pad or in the count. Gate19 queued 117 of 126 on WebGPU. It opened at tick 79 in 1.616 s with a 64 ms gap. Low queued 107 of 108, opening in 1.148 s with a 67 ms gap. Both matched every saved field, released after 60 hold ticks and passed the exercise. The measurements include incidental caches and do not guarantee cold-start times.

Gate21 repeated the check after the WebGL fence. Tick 79 opened in 1.176 s on Low and 2.932 s on WebGPU. The largest callback gaps were 59 ms and 75 ms respectively. Pipeline totals and the number queued in advance matched gate19.
