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
