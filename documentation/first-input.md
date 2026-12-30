# The first control input · 30 December 2026 UTC

M1, M3 and M7 · Q20, Q21, Q23, Q24, Q30 and Q40. Local development build in the crew checkout. Fictional HLVM3 rehearsal, default scenario with seed 271226. The timing test runs on the ordinary player clock.

[Launch](http://127.0.0.1:4185/flight.html) · [Low](http://127.0.0.1:4185/flight.html?backend=gl&quality=low). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Try **F**, then **X**. After ignition tap **W** and release. The white command moves ahead of the nose. **Shift+X** shows the crew. **F2** opens photo mode. **F3** records during play.

## Where the wait occurs

The opening runs the real board, readiness and flight authority commands until T−5. Each camera sees different meshes and lights. Three prepares a set of graphics programs for each view. The client then draws the actual launch state and waits for submitted work before handing the clock to the player. An active mission-control poll saved on the pad returns to its optical receiver.

On this Mac the first WebGL 2 control run in input01 took 1,729 ms after **F**. WebGPU took 3,373 ms. In input02, three more launches per renderer with User Timing markers took 1,365–1,646 ms and 2,002–2,046 ms respectively. The marks separate data preparation, pilot commands, view preparation, drawing and the wait for presentation. The cockpit and reverse view together took approximately 520 ms Low and 730 ms High. Preparing the launch exterior took another 516–548 ms Low and 767–785 ms High.

## Experiments

- Input03 confirmed the paused desk also waited for two crew angles. Input04–05 skipped the reverse one. The console opened sooner. However, the first reverse view built 43 programs on WebGL 2 and 46 pipelines on WebGPU. Submitting it took 386 and 295 ms. Rejected that shortcut. Input06 kept the cockpit and reverse camera ready and prepared the actual remote receiver. Both crew cuts needed zero new pipelines. The test now checks the cost of the cuts themselves. It also checks the warning about resuming play disappears when the pilot accepts Resume.
- Input07 caught a missing geometry type in an experiment that skipped repeated mesh formats during preparation. Input08 skipped 674 and 812 occurrences. The full draw still had to upload the geometry. A small saving in opening time came with a longer final draw. Reverted. Input09 started the regional maps and crew download earlier with little change to navigation through launch. Kept the original order.

## Preparing the pad from the title

On an ordinary fresh title with parallel shader support, the game prepares exterior materials from the actual initial state as soon as the models arrive. This submits no player commands. If the player goes straight to Fly before the models arrive, the normal preparation handles everything. An input during preparation joins the in-progress work. The countdown still starts after the final draws. Existing manual saves, the controlled test clock, open dialogs, an already hidden page and direct phase routes skip this early work. It moves some graphics work earlier. A player who chooses another phase after considering the title can pay for unused pad programs.

Each row below shows elapsed milliseconds from the **F** input to the test seeing the chase view with the loading screen gone. For input12a and b the browser order was reversed in the second pair. A first audio initialization added about 200 ms to the first renderer in several fresh processes. Browser and driver caches were left intact.

| Run | Time on title | Low WebGL 2 | High WebGPU |
| --- | --- | --- | --- |
| input10, earlier build | 2.2 s | 1446, 1215 | 1651, 1651 |
| input11, title preparation | 2.2 s | 1779, 631 | 1050, 820 |
| input12a | 2.2 s | 898 | 800 |
| input12b | 2.2 s | 648 | 1015 |
| input12c | 350 ms | 1246 | 1553 |
| input12d | 2.2 s | 863 | 818 |
| input13 | immediate | 1628 | 2701 |

Input11 Low had a 776 ms callback gap on the first exterior draw despite the short final preparation pass. That stall remains unexplained. Immediate starts vary. A first launch can still take longer. These are desktop browser measurements on macOS 27.3 (26C62), arm64 M4 Max, 36 GiB memory, Chrome 159.0.8154.113 headless and muted. Output and internal resolutions matched at 1280 × 720 Low and 1920 × 1080 High. The tests measure input handling and browser submission. Display scanout, sustained FPS, peak memory and performance on a low-end PC need separate measurements.

## Checks and reproduction

Run the local server above, check both quiet markers and forecast storage from main with Unreal and Movies/Sitara. From the crew checkout, run `cd web` and `node_modules/.bin/tsc --noEmit`. Use a new, empty output folder for each command. For example, the two tests below expect fresh folders.

```sh
export BASE=http://127.0.0.1:4185
ART=../artifacts/verify/first-press RUNS=1 SHOTS=1 node test/first-input.mjs
ART=../artifacts/verify/first-title RUNS=1 DESK=0 DWELL=2200 TITLE=1 PREPARE=1 node test/first-input.mjs
```

- For a mid-load press, use `DWELL=350` without TITLE or PREPARE. For reverse order use `ONLY=gpu,gl`. The optional `startup` query exposes local User Timing marks for inspecting stages. The test checks the whole mission state before and after the wait, the submitted cockpit view, live pitch and neutral, a restored vote and handover, and the first two crew angles. Input12d also matched both reduced-motion title PNG pairs byte for byte.
- In input13 the seated view after Fly submitted in 10 ms on Low and 9 ms on High. The test observed positive pitch input in 33 and 32 ms respectively after liftoff. The poll after a reload matched the earlier paused state in full. Low and High restores took 1159 and 1673 ms. After returning to the crew, neither seat nor cabin switch created a new pipeline. See `input05-cut.jpg`, `input06-cut.jpg`, `input12-clock.jpg` and `input13-angles.jpg` in the crew checkout's `artifacts/verify`.
- Input13 also ran `test/launch-load.mjs` across five displays with `--experimental-strip-types`. All opened at tick 1100. `test/flight-start.mjs` gave the player 5.018 s after the deliberately slow first draw. `test/arm-start.mjs` preserved 18 ticks of movement in 56 samples per backend. `test/control-live.mjs` restored an active poll at tick 28, held at T−37.85 s and resumed. `test/flight-crew-cuts.mjs` compared the same state across camera changes and a clean photo at T+138.4 s. The 12 two-frame checks took 34 ms Low and 35 ms High including dispatch. `SEGMENT=launch node test/fly-live.mjs` passed on both renderers with touch, save under input, neutral restore, virtual gamepad disconnection, pause and review.

Input15 reran `RUNS=1 node test/launch-cadence.mjs` from `web` with the same base and a fresh ART destination. Immediately launching took 1,512 ms Low and 2,205 ms High. During that opening each recorded a stall, respectively 201 and 134 ms at worst. Once flying there were 752 callbacks per run, with median / 95th / 99th percentile intervals of 16.7 / 19.5 / 19.8 ms Low and 15.7 / 19.8 / 20.2 ms High. The simulation advanced 12.45 s over 12.51 s of wall time on both. No post-opening callback exceeded 22 ms in these two short runs. See `input15-launch-cadence` and the visual comparison `input15-check.jpg`. These are browser callbacks on one Mac. Display latency and sustained frame rate on the target PCs still need direct measurement.

The earlier Web-31 extraction remains unchanged. No third-party media or flight coefficients changed. Physical controllers, phones, low-end PCs, Windows, Unreal parity, other browsers and a fully uncached driver remain untested here.
