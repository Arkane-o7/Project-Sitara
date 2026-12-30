# Aarambh · When should the core fire?

[Test core starts](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **2 solid boosters → Compare starts**. Select **No start → Launch → 100×**. At 111 s press **I**, then **Space** to see the engines light. Try **F2** for a photo, **F3** to record or **4** to see the orbit. On another attempt resume without firing to see what happens.

## Compare your rocket

Start with Aaroh 01 or open **My rockets → Aarambh 01** for a timer set to T+111. Tap **Stage 1** or **2 solid boosters**. Choose **Compare starts**. A custom time joins the comparison. Each curve is a guided flight of the same design. No missions launch in your programme and all other vehicles stay at the same time.

- Move the slider, click the plot or use arrow keys to compare height, speed over the rotating Earth and load in g. The graph reads measurements every two seconds through four minutes and every ten seconds afterwards. It also plots stage changes and each flight's last sample. A dash means there is no reading then.
- Pick a row to try that ignition. The result lists the time to insertion, loss or the 20 minute test limit. **Reserve** is the ideal vacuum speed change left in the current stage at insertion. **No lift** means the engines available at release cannot lift your loaded vehicle.
- **No start** tests the consequence of never starting the liquid engines. Selecting it sets **Pilot starts**. You can still start the core at any time while you fly.
- **Set a timer** accepts whole seconds from 1 through 135. **At liftoff** fires with the solids. Removing all boosters resets the core to a liftoff start. **Undo** restores the last change.

## Fly it

**Launch** starts with steering and staging assistance. **Fly by hand** starts paused. Use **C** to advance to a decision, **W** and **S** to set pitch or **R** to apply the suggested angle once. The arrow buttons and **Next cue** provide touch controls.

**I** or **Ignite** starts an unlit core, including ahead of its timer. With a pilot start, time pauses at T+111 if you have yet to light the engine. You choose what happens. Set positive liquid power, press **I**, then resume. Watch the centre plume fill the gap between the solids as the load rises. The timer and your command enable thrust at the next physics step. An armed engine consumes no fuel while paused. At zero power a timer can expire without firing. Raise the throttle to start it.

Solids burn to empty. With manual staging use **Enter** to drop them, and again later to release the liquid stage. In hand flight, cut the last engine with **X** once the low point clears 150 km. In guided flight the target is higher. Use **Flight log → Review ascent** to check the result.

## What changes

On the two-stage Aarambh 01 probe a 60 s start leaves roughly 4,561 m/s at insertion. Starting together leaves 4,497 m/s and starting at 111 s leaves 4,364 m/s. Try changing engine count or fuel load. Those numbers belong only to this configuration. Delaying the core saves liquid early, costs initial acceleration and changes gravity and drag losses. The design's ideal Δv assumes full power and, for pilot start, a start at booster burnout.

These uncrewed vehicles are fictional. See [timing evidence, performance and limitations](../research/ignition.md). The dedicated Gaganyaan rehearsal uses its own propulsion model and timeline.

## Repeat the browser checks

From `web`, set BASE to a running site and use a fresh ART directory for each run.

```sh
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/my-starts ONLY=gl,gpu,small,short node --experimental-strip-types test/aarambh.mjs
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/my-timer ONLY=gl,gpu,small,short node --experimental-strip-types test/aarambh-controls.mjs
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/my-flights ONLY=gl,gpu node --experimental-strip-types test/aarambh-live.mjs
python3 ../tests/workshop_movie.py --muted ../artifacts/verify/my-flights/*-core.webm
```

Arambh19 on 4185 covered WebGPU High, WebGL 2 Low and nine layouts. The before case arambh18 showed the base at y=263 below an editor starting at y=191 on 320 × 568. The corrected camera fits the unzoomed stack and the timer clears the launch bar. Both timers and pilot input reproduced insertion at tick 14841 with 4,364.42 m/s left. Omitting the command caused breakup at tick 7498. The controls check covered timer editing, undo, invalid values, a zero-throttle interlock and manual booster release followed by an intentionally late core start at tick 2700.

Arambh20 also exercised part picking, building, hand flight, failure and retry, the ascent log, burns, fleet switching, docking and load on the development server. Arambh21 flew two launches on ordinary clocks with each renderer. The pilot command on the first flight drew fuel at tick 2220. The second timed launch drew fuel at tick 1200. Both craft survived reload and retained the same programme clock as before reload. The two muted clips decoded with a maximum track end difference of 6 ms. The checks are headless on one Mac. Touch is emulated and audio was muted.

## Web 45

[Play Web 45](http://127.0.0.1:4395/flight.html) · [Test core starts](http://127.0.0.1:4395/hangar.html) · [Low graphics](http://127.0.0.1:4395/hangar.html?backend=gl&quality=low) · [Flight guide](#fly-it). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-45-Aarambh/serve_web.py --port 4395`. Choose **2 solid boosters → Compare starts**. Select **No start → Launch → 100×**. At 111 s press **I**, then **Space** to see the engines light. Try **F2** for a photo, **F3** to record or **4** to see the orbit. On another attempt resume without firing to see what happens.

The ZIP is local in the crew checkout at `artifacts/package/Sitara-Web-45-Aarambh.zip`. Source `373007c3bb1d677b804aa2202aad96f6abe46bd9` is on main and feature/flight-controls. Arambh23 produced 121,214,592 bytes with SHA-256 `4484ab6a6ded909d71f248c1f33d4d7d121cc7b367934373d5da61df6c14f492`. In the crew checkout use `python3 tools/package_web.py Sitara-Web-45-Aarambh --zip-only --include ../.. --include ~/Movies/Sitara` with a fresh name for another build. Verify with `python3 tests/extracted_web.py ZIP FOLDER`. The extraction matched all 101 files and `python3 FOLDER/serve_web.py --verify-only --no-open --port 4395` checked 88 site files.

## Offline results

Arambh24 ran all 48 primary checks plus 22 media commands from the extracted site on 4395. The local logs are under `artifacts/verify/arambh24-*` in crew-loop. The two core starts occurred at 2220 and 1200. Both renderers measured reserves of 4,364.42 and 4,560.98 m/s. The programme restored both flights at tick 172470 on Low and 172469 on High. Clocks ran independently. The muted ignition clips decoded with 5 ms between track ends. See arambh24-real.jpg for the visual comparison. The checks also exercised launch school, two-flight docking, history, spacewalk, Earth return, lunar landing, Mars and restoration. This is browser evidence on one Mac. The verified annotated tag `playable-m5-web-45-aarambh` points to the source above. This ZIP predates individual part placement and solo ascent rewind.
