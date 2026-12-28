# Get back to the last decision

Start a flight and continue through ignition. Press **J** from Earth on the next visit. Choose **Before ascent** to return one physical step before ignition. Release a hold or change the flight plan where the exercise permits. The clock reads elapsed range time from the start of the rehearsal. A hold changes the time of liftoff.

- Mac development build — use **U** then **J** in flight. Select a row with the arrows or controller and press Enter or the face button. Confirm before replacing a running flight.
- Browser — open **Flight menu → Automatic checkpoints**. Choose a row by keyboard or touch. The checkpoint list suspends flight. **J** also works from Earth.
- Keep a manual recording of important decisions. The two most recent continuations and four most recent pre-transition records rotate across attempts sharing a model. An identical continuation also stored at a phase boundary appears once under its more descriptive name. A repeated save leaves room for another distinct fallback.

## Data and guarantees

Both clients use `SI_CHECKPOINTS` from the same real session. A boundary records the command prefix immediately before a phase-changing action at the same tick, or at the tick preceding an integrated phase transition. Scheduled inputs already issued stay in that prefix. At most the last four crossings in one call are retained. Request the records directly after each successful live command or advance. The pilot protocol uses `protect cmd …` and `protect advance …`. Ordinary clients of the pilot keep their original output.

The continuation follows commands, phase changes and advances crossing 30 simulated seconds (300 at 100× or higher). Continuous walking and analog boat controls save at rest or on the periodic clock. Each request publishes at most one continuation. A replay, forecast or the act of opening an old record alone does not publish a new flight. The payload is a complete, checksummed SITARA-1 input stream with the existing model, run, branch and seed. There is no saved vector of guessed instrument values. Restore reconstructs the state and event history in the core.

Mac writes to `desktop/Saved/Flights/Checkpoints/<model>/` in development. A worker writes an immutable batch under unique names, flushes each temporary file, reads back and compares bytes, then renames into place. It prunes only recognized automatic names in the active model after successful publication. The producer waits at eight queued batches or 4 MiB of queued strings. Library entry and shutdown drain the queue. Browser writes to IndexedDB `sitara.checkpoints` in one read/write transaction per batch, including rotation. Manual files, the manual browser slot and replay parents remain separate. Both clients check the stream before replacing a flight.

This protects ordinary restarts and leaves a previous fallback on an interrupted write. A power loss, full disk or eviction of site data can still lose progress. Pending files, earlier models and manual files are outside rotation. Storage is per device and per browser origin. No migration is promised across simulation revisions. Large saves may take time to reconstruct. In-flight Mac manual loads and long replay seeks still need profiling.

## Reproduction and evidence

With both cores built, use `ctest --test-dir build/native --output-on-failure` and repeat for `build/wasm`. Native passed 71, WebAssembly 70, including `recovery_records`. Before implementation the pilot had no protected reply. A separate exercise covered rejected commands, pending input, a hold, a scrub, pause and damaged bytes. See `artifacts/verify/auto-red.log`, `ctest-native.log` and `ctest-wasm.log`.

Generate the two reference runs as in [the transfer review](m2-transfer.md). Compare the logs and repeat for `build/wasm/pilot.mjs` with output under `wasm`. Run `diff -qr` on each pair of output directories.

```sh
python3 tests/checkpoint_flight.py artifacts/crew-early/native build/native/pilot artifacts/auto/early/native --restore all
python3 tests/checkpoint_flight.py artifacts/crew-full/native build/native/pilot artifacts/auto/full/native --restore entry deck
```

| Comparison | Daylight | Three-day mission |
| --- | ---: | ---: |
| Last physical tick | 282488 | 5148587 |
| Matching events | 154 | 381 |
| Records published at the test's request cadence | 131 | 334 |
| Byte-identical pre-transition recordings | 18 | 18 |
| Fresh process restores per core, including the next event | 18 | 2 |

In both missions the final state and every event matched the reference with writes disabled. The long fresh processes covered entry and transfer to deck. The publication counts depend on the client's request cadence. See `artifacts/verify/autosave-{early,full}-{native,wasm}.log`.

Build the browser with `npm --prefix web run build` and serve the preview on 4175. In `web` run `BASE=http://127.0.0.1:4175 ART=../artifacts/checkpoints/web node test/checkpoints.mjs`, then `persistence.mjs` and `flight.mjs` in the same folder. Chromium at 1280×720, 390×844 and 320×568 reopened a fresh page and compared state, events and the manual recording. The wide test also aborted a real transaction, reached orbit to rotate records, inserted an earlier revision and recovered after a damaged entry. The first UI pass showed a duplicate row where a periodic sample coincided with a boundary. Fixed and retested. See `artifacts/checkpoints/web/*-{home,list,recovered,rotation}.png` and `artifacts/verify/web-checkpoints.log`.

Run `python3 tools/desktop.py --build` then `python3 tools/desktop.py --title-test --mute --offscreen` and repeat with `--low --size 1024x576`. Both settings passed 91 frames in isolated libraries, including a fresh session at tick 1199, live continuation at 1210, confirmation, an intact F9 manual recording, a damaged entry and an ignored pending write. Reviewed the library, recovery and error views at `artifacts/ue/offscreen/title*/title-{77,78,82,88,89,90}.png`. This recreates the session within Unreal. The pilot checks above perform separate process restores. Mac power loss, packaged builds of this change, physical phones, Windows and low-end hardware remain untested.

## Manual and replay regression

Enabled offscreen runs in the launcher for `--files-test` and `--replay-test`. Without the added support the launcher rejected the flag. In the first recording run the new last row took the Up shortcut from the high arc exercise and the script stopped at frame 33. The next layout preserved that shortcut but took the third Up from replay. The new guard correctly stopped with an unexpected title at frame 484. Placing the checkpoint option alongside the recording commands preserved the original three wraparound actions. The original input sequences remain intact.

The timeline also contained an earlier model's assumption of cutoff at 65639. The reference flights in both cores and both scenarios, and the Mac state, give 65638 for this pack. Kept an exact test for cutoff, added equality with the flight's quiet tick, and pinned eclipse entry, eclipse exit and orbit certification at 71010, 114304 and 176437. No dynamics or clock change. Prior failures are local in `artifacts/verify/auto-{offscreen,files,replay}-red.log` and `auto-stale-replay.log`.

Repeat the two desktop commands separately with both title-test quality flags above. See `artifacts/verify/{files,replay}-{high,low}.log` and `artifacts/ue/offscreen/{files,replay}*/`. Compare with the browser from `web` using `BASE=http://127.0.0.1:4175 UE=../artifacts/ue/offscreen node test/replay.mjs`. WebGPU and WebGL 2 each passed 16 views. Touch passed 19, including rotation. Both Mac replay runs passed 50 frames. Checked the live menu, previous marker, return from a failed branch and map captures. Browser images in `artifacts/replay/web/`.

Each 48-frame Mac manual recording run also passed, including foreign and damaged files, a held countdown, return to the previous orbit and the high-arc failure. A storage check after the new evidence counted 76.884 GB including Unreal, with 72.86 GB free before the next planned writes.

## Before the equipment starts

28 December 2026 · M2 · Q03, Q04, Q19, Q24, Q33–37, Q39 and Q40

Automatic recordings used to say **Pad** for all the hours between the second booster and boarding. The [pilot](../simulation/src/session.cpp) now protects each immediate order that starts a stationary job. For example, **Before rollout** restores the stack with all five lifts complete and the doors closed. A checked manual start preserves the checks and the chosen drive. A delegated start at the beginning of a segment names that segment. The team can finish its later tasks without filling the four decision slots. Taking over a moving transporter or handing it back does not count as another start.

A held continuation names the job, such as **Upper loading held**. Scheduled inputs stay in their original command stream. The `phase` field still says `pad`. The optional `work` display field is also used in the location part of the desktop filename. Old saves still work under the same model. The Mac list puts the range time below the name so it has space for the longest equipment label. The browser no longer says range time always begins at the pad.

### Checked without launching either player

- The old pilot failed on the first assembly order at `artifacts/verify/yard-recovery-start.log`. Recompiled the affected session units and serializer individually against the existing local library, with one low-priority worker. Ran `python3 tests/yard_checkpoints.py artifacts/verify/works-pilot`. All 17 decisions were present. Eight sampled restores matched the entire state, events and saved bytes. Changing a restored lift to quarter speed changed its travel. Resuming both delegated starts produced the original states. The first replay test attempted a protected live advance while replaying. It was rejected as designed. The updated test explicitly verifies rejection, no restart point and an unchanged live state. See `decision-test.log` and `decision-replay-rejected.log`.
- `tests/checkpoints.py` and `tests/yard_starts.py` passed against the same pilot. Checked old and new labels and the clock at tick 511206 in Node. The [ground rehearsal](m2-ground-input.md) now includes **U**, **J**, confirmation and a restored cryogenic hold. Both integration paths matched for 92 observations, including 258 bounded advances and 24 events. The numerical Three.js camera check applied 8,676 transforms across 243 views. See `decision-normal.log`, `decision-stops.log`, `decision-web-labels.log` and `decision-tour.log`. The suite selector, browser script syntax and single-worker TypeScript checks passed.
- After the hold, run `ctest --test-dir build/native -R '^(ground_restarts|recovery_records|ground_tour)$' --output-on-failure` and `python3 tests/yard_checkpoints.py build/wasm/pilot.mjs`. Run `web/test/ground.mjs` and `web/test/checkpoints.mjs` against the fresh package. Inspect the long names, touch controls and the resumed held feed. Repeat both [Mac ground tests](m2-ground-input.md) and inspect the restored disk entries. File rotation, actual rendering and the new confirmation path remain open on these builds.
