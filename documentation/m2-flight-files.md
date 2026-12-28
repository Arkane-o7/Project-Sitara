# Keeping a flight across browser builds

28 December 2026 · M2 · Q03, Q04, Q24, Q33–37, Q39 and Q40

The Web-02 archive runs model `ca8b66ed8ec3`. Ground preparation uses `62b83e9089d0`. A common address makes both releases see the same browser storage. The input streams prescribe their physical model. Resuming a recording under a different one could produce a different trajectory.

## New browser controls pending extracted testing

- From Earth open **Recordings** or press **J**. Choose **Open or download a file**. From a flying mission open **Escape → Flight files**. The clock waits on both screens. The general flight menu still runs the clock as indicated.
- Choose **Download current flight** for a portable `.sitara` file without overwriting the manual slot. The list includes the local save, replay parents and earlier retained copies. Current checkpoints remain available on the first screen as usual. Earlier checkpoints are grouped by model and loaded on demand. The index scan reads distinct model keys and does not load the history of every model into memory.
- To import, select a file and read its run, branch, range time, model and command count. Only choose **Load recording** if you want to replace the current attempt. The manual slot is independent. Browser files, the native pilot and the desktop library all use the same SITARA-1 stream. The desktop development library is `desktop/Saved/Flights` and **F9** opens it.
- Use the matching physical model. Web-02 predates file import. Its pilot can read its own model's streams. Files remain downloadable after the browser moves to a different model. There is no conversion of instructions to a newer flight model.
- Downloads stay local. A file must be an intact single-line input stream up to 16 MiB. The browser checks the header and byte envelope before dispatch. Only the core can validate the commands, checksum, scenario and physical reconstruction. The cancellable preparation job has to succeed before the working flight is replaced. A bad file leaves the active flight and manual save intact.

## Verification

The prior source lacked the file reader, as recorded in `artifacts/verify/files-old.log`. Used small single-worker tests only during the local hold. The file-data script is in [web/test/recording-data.mjs](../web/test/recording-data.mjs).

```sh
node --experimental-strip-types web/test/recording-data.mjs artifacts/verify/works-pilot ../../artifacts/week-one/flight/native/orbit.sitara artifacts/cleared/continuous/native/*.sitara ../../artifacts/week-one/flight/native/*.sitara
node --experimental-strip-types web/test/recording-data.mjs build/wasm/pilot.mjs ../../artifacts/week-one/flight/native/orbit.sitara artifacts/cleared/continuous/native/*.sitara ../../artifacts/week-one/flight/native/*.sitara
```

Both runs preserved all bytes in eight ground and four earlier flight records. They read the braking sample back through the solver. A hold during the second lift at tick 8625 restored exactly. The damaged checksum was rejected. Tested invalid bytes, empty and oversized input, a second earlier save colliding with an occupied archive, and simulated write failure. See `files-data.log` and `files-earlier-wasm.log`. The existing Wasm predates the new labels and lighting. Single-worker TypeScript, module syntax and package source checks passed. Real file selection, downloads, model browsing and the no-storage route have not yet run.

After a new [extracted build](browser-week.md), run the script again with both rebuilt pilots. For a feature checkout two levels below the main root, use the following browser checks.

```sh
cd web
export BASE=http://127.0.0.1:4179
EARLIER=../../../artifacts/week-one/flight/native/orbit.sitara ART=../artifacts/verify/flight-files node test/flight-files.mjs
ART=../artifacts/verify/auto node test/checkpoints.mjs
```

The scripted transfer uses a native saved hold, keeps the original manual save, reads the advanced export back through the native pilot and checks preserved earlier records on two storage paths. Also test a private context with storage blocked. Inspect buttons, focus and file details at 1280 × 720, 1024 × 576, 320 × 568 and 667 × 375. Repeat in the actual browser and desktop library before declaring cross-client transfer verified.
