# Direct a launch film

## Launch continuity

Dawn remains the [tested fallback](http://127.0.0.1:4323/flight.html). The working crew checkout unites 09d1547 with 93bc4ac. The cinematography revision keeps all flight roles accessible. The next optional van exit, additional ground procedures and unrelated internal engineering detail are deferred while the player-operated editor takes priority. No changes to the physical crew or launch progression tests.

On the integrated checkout, run `python3 tools/check_kit.py` and `(cd web && node_modules/.bin/tsc --noEmit)` with prepared inputs. Serve on 4185. In web run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film01-launch-look node --experimental-strip-types test/launch-look.mjs`. Inspect `film01-compare.jpg` in artifacts/verify. Both portrait backends show two distinct jets and clear the old plume position as the view changes at tick 1360. The centre luminance lies 60 and 65 code points below the dimmer side on High and Low. Check `film01-launch-look.log` for the actual samples.

Also reviewed the other launch worktree's matched Dawn and wake3 frames at trees, wake-1370 and down-1830, see `film01-wake3.jpg` and its g-ground-wake.log. Both profiles reported 19 matching poses and states in that separate comparison. The new tree shadows, irregular crowns and sustained trail are visible. The branch is undergoing further changes to contact and cost. Keep its independent review active before importing revisions. These checks do not certify the interactive editor or its export.

## Ground in the crew checkout

Combined e05bca8 and 976bad5. On 4185, repeat the TypeScript check above. From web run `REFERENCE=../../launch-light/artifacts/wake3 BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film03-ground node --experimental-strip-types test/ground-wake.mjs`. Inspected film03-grid.jpg in artifacts/verify. Both profiles passed 19 matching poses and full pilot states. Two jets resolve at climb, a cooler trail follows at 1370, and the island coast is visible beneath the wake at 1830. The dusk limb stays clear of the stack at 4100. These views use a simulated rehearsal and illustrative terrain and weather. See [Ground](ground-wake.md) for evidence and limits.

## One editable take

Web-12-Director supports a fresh player path. Open **Direct a film** or `flight.html?film=launch`. The ordinary title controls still open the flight and the vehicle lab. The mission and its files stay separate. The director runs another WebAssembly worker with the same model. It issues board, ready and count at the initial tick, then simulates to tick 14500. Rewind reads the resulting recording and never changes it. The initial playhead comes from its ignition event at tick 1200. **Events** includes the start of the recording, staging and the last tick.

Choose **Range tracker**. It uses the simulated pier with 462 mm on a 36 mm wide sensor. Add a key at ignition and a second at tick 1360 with a 350 mm lens. Click the first key and play. At 1280 the nose clears the tower. **Free camera** starts near the pad. Drag or use arrows to aim. Scroll, pinch or use + and − to change focal length. While the image has focus, fly with W A S D and rise or descend with R and F. Shift increases step size. The rail coordinates are in metres. The camera is virtual and can pass through scenery. Subject points and preset lenses are editorial choices. Tracking cannot see through the horizon.

Use the tick field with Enter, the step buttons, the scrub strip and **Zoom in**. A tick lasts 50 ms. **Save** writes a separate project in this browser at this address. **Projects** reopens that recording in a separate pilot and checks the mission revision, seed, model, run and branch before switching. Each file includes the source recording. Keep an eye on available browser storage. Saving a draft commits a key. Scrubbing away from an unkeyed adjustment to an existing track discards that adjustment. **Save still** downloads the actual preview canvas at the displayed resolution. The UI never enters that canvas.

### Comparison and recovery

Use a fresh evidence directory for each run. Commands below run from web in the prepared worktree. Unattended tests use isolated profiles, muted and headless. The test port defaults to 4185. Change BASE to check an extraction.

```sh
node_modules/.bin/tsc --noEmit
for test in film film-controls title
do
  BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film14-$test node --experimental-strip-types test/$test.mjs
done
```

- The first public route test stalled on the absent link (film02). The new run covers ignition, keys at 1200 and 1360, two approaches to 3920 from 3919, restore in a fresh page, free motion, both manual and parent recording slots, event order, optics and a clean PNG. The deliberate 1200 to 800 mm stress shot crops both ends of the stack. For full framing see film07/range-{1200,1240,1280,1320,1360}.png.
- film06 caught width overflow in the 320 and 393 px portrait layouts. film07 and film14-film-controls cover seven sizes from 320 × 568 to 1366 × 768, touch, reduced motion, a half-speed preview, overlapping scrub requests and rejection of an edited checksum followed by a seek on the untouched project.
- film08 and film09 caught a one-level RGB discrepancy on static masts after reopening the range shot on Low. film10 and film11 isolated prior mount exposure. In film12 the WebGL uniform buffers still held the earlier haze colour. For example the red channel was 0.03426576 instead of 0.03431530. Make haze and extinction render uniforms in world.ts. The saved, reopened and downloaded crops in film13 matched exactly. film14 verifies this on both renderers with a 1138 × 640 PNG. See film14-side.jpg. The tick 1280 hash of the state, events and source was `34701236c10889ae0ced5847d765d3c6241001c423bdd98dd0577c55518834c1` on both.
- Limits in this increment include a single editable camera track, a single simulated launch through T+665 s, silent preview, browser-local storage, fixed sensor, tick cadence and preview resolution stills. Other mounts, long playback, actual integrated graphics, editing a full sequence, frame-rate conversion and offline outputs need separate checks. This increment does not satisfy film acceptance.

## Web-12-Director

With prepared inputs in .local/crew-loop, check both quiet files and the main storage report including the worktrees and Movies. Run `python3 tools/web_inputs.py` and `python3 tools/package_web.py Sitara-Web-12-Director` once under a fresh name. The verified ZIP was 39,484,818 bytes with SHA-256 `2bef7a4cab72f8f3fee3cf896ad9c33fcae56f9060700ab0350acd903a4d3705`. It stays local. The artifact uses model 62b83e9089d0.

Extract with `unzip -nq artifacts/package/Sitara-Web-12-Director.zip -d artifacts/verify/film15`. Run `python3 artifacts/verify/film15/Sitara-Web-12-Director/serve_web.py --verify-only` to check all 57 files. Then use `--no-open --port 4331` in place of `--verify-only`. Repeat the film and film-controls tests above with 4331 and film15. The extracted package passed both paths with identical flight hashes. Inspect film15-player.jpg for the tracking shot. The title and the 38 Ground comparisons also passed before packaging (film14-title and film14-ground logs). Reviewed the grove and wake again in film14-ground-review.jpg.

In the first flight.mjs run while another suite was working, the Begin click exceeded its 4000 ms limit. Running flight.mjs alone with the same limit then replay-live.mjs against the same extraction passed. See film15-flight.log, film16-flight.log and film16-replay-live.log. WebGPU, WebGL 2 and touch reached tick 178142 with 1.0000084458892746 turns. Pause held 53 and the original poll returned at 331. Inspected film16-check.jpg. This leaves a start-up latency risk under load.

## Camera cuts and speed

Open [the development editor](http://127.0.0.1:4185/flight.html?film=launch) or choose **Direct a film**. Add a key at ignition. Enter tick 1300. Use **+** beside Camera A for Camera B on the distant tracker. The shot is a preview until you choose **Cut here**. Set a key at 460 mm. Move to 1350, set 410 mm, add another key and choose **Ease in and out** on the earlier key. Use **+** at tick 1520 to add an onboard camera. Set a key and cut. Choose **Edit** to jump to each shot, change its start or remove the cut. Remove a camera only after replacing all its cuts. The first shot starts at zero. The arrows above the inspector undo and redo. Editing a project never rewrites the flight or steps the original pilot.

**Set speed** adds a segment at the current tick. At 0.5×, 20 flight ticks span two seconds of film. The transport multiplier changes only the preview. The playhead remains in source ticks. Positions and focal length interpolate between compatible keys. Angle interpolation takes the shorter arc. Incompatible mounts and subjects switch at the key. A track holds its first and last key outside that interval. This stage previews motion on the original 20 Hz grid. An image export with interpolated subframes is a separate check.

On .local/crew-loop with 4185 running, run `node --experimental-strip-types test/film-cuts.mjs` from web with `ART=../artifacts/verify/film19-film-cuts`. The initial film17 test stopped at the missing second camera. film18 tested Low, then film19 checked WebGPU High and WebGL 2 Low. Each passed 19 comparisons including the same flight and event hashes, undo of a changed cut, redo, reopening and staging twice. Checked cut-1299, 1300, 1301, 1519, 1520 and 1521 against the continuous wide shot. See film18-angles.jpg and film19-adjacent.jpg. Both jets remain distinct, the tower leaves frame on ascent, and the coast enters at the onboard cut without a residual tracker image. film19 also repeated the original film and film-controls tests. In web run `node test/film-time.mjs` for all 14,501 tick round trips at eight rates, rejection of overlapping cuts and restoration of deleted cameras. These development changes follow the frozen 4331 package.

## Focus, saved shots and sound

In the [development editor](http://127.0.0.1:4185/flight.html?film=launch), **Shots → Use three-shot launch** places the wide, tracker and onboard edit on the recorded ignition. It adds three cameras, keeps the previous tracks and replaces the cuts with one undoable operation. These are illustrative editorial offsets of 5 s and 16 s. **Save shot** stores the selected camera in this browser. Load a shot to anchor its first key at the playhead. **Projects → Download film file** saves a versioned `.sitara-film` containing the complete recording and edit. Opening a file checks its references and restores the recording in another pilot before switching. Save the imported copy to retain it locally. Bad camera IDs and mismatched sources do not replace the active project.

Open **Focus & exposure**. Try 50 mm on a 36 mm sensor, ƒ/2 with 80 m focus at ignition and 3 m at tick 1240. Key each setting. This is a deliberate optical stress shot. Focus interpolates in reciprocal metres. The midpoint is 5.78313 m. Exposure uses stops. Sensor width is a project setting. Deep focus bypasses the additional render target. Zero distance follows a selected subject. A crew seat or onboard camera with its default aim has a preset distance. These are virtual camera settings.

The [T09 thin lens](https://pbr-book.org/4ed/Cameras_and_Film/Projective_Camera_Models) in §5.2.3 and [T10 practical image-space limits](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-28-practical-post-process-depth-field) in §§28.3–28.4 inform the original preview shader. From similar triangles the radius in pixels is `f² W |1 − S/z| / (2 N w (S − f))` with focal length f, axial focus S, subject depth z and sensor width w all in the same units, f-number N and image width W in pixels. The depth buffer stores reciprocal distance. Foreground sampling uses neighbouring depths. Preview coverage caps at 16 px Low and 32 px High. One visible depth cannot recover hidden surfaces or all translucent particles. Highlights, fine structures and the far atmosphere still need comparison with aperture-sampled reference frames. No exact match to any flown optics is claimed.

The speaker button switches between the active lens, fixed range microphone and cabin. **Range microphone** holds the listener through the three-shot sequence. Press Play from just before ignition. Preview above 1× suspends sound. Levels for air, structure, breathing, [radio](#crew-receiver) and ambience travel with the edit. The result is procedural. There is no mission radio speech or score in this checkpoint.

### Evidence

- In web run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film25-film-focus node --experimental-strip-types test/film-focus.mjs` and repeat for film-shots, film-cuts, film and film-controls under separate evidence names. film20 and film23 first failed on absent controls. film25 passed. Inspected film21-compare.jpg, film22-optics.jpg and film24-menu.jpg. On 1138 × 640 frames, the mean absolute four-neighbour Laplacian for the 80 m versus 3 m shot was 10.58 versus 1.86 on High and 11.39 versus 3.08 on Low. Undo and reopen matched the original grayscale pixels. At the midpoint, −1 EV lowered mean code values from 52.68 to 34.33 and 51.14 to 33.47. These are image checks, not light-meter readings.
- Run film-listener the same way, headless and muted. The worklet meter isolates the leading pulse from ambient air and venting. The image still runs through the title-accessible player controls. film27 and film28 caught an approximately 76 ms early arrival with a 55 ms limit. Device-clock pacing alone (film29) still let playback catch up to time spent drawing ignition. Anchor the clock at the actual displayed ignition packet. film30 and film31 then measured 5.220625 s on both backends against the [wind calculation](../research/acoustics.md#rotated-launch-pad--director-29-december-2026) of 5.220612 s. First pulse error was under one 48 kHz sample. This is a digital measurement before a muted output, not loudspeaker latency. See film30-sound.jpg.
- Run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film34-sound node test/sound.mjs` from web. In normal flight, film31 and film32 caught a race on a cold tower view. The worklet first received MET zero. During the next 26.67 ms it received another 800 ms of simulation. Avoid requesting new ticks during the first ignition draw. Start the post-ignition clock with that frame and pace the first eight seconds from the output device when available. Keep the 55 ms test limit and require the leading packet at MET zero. Applied the arm-bounce correction to use MET for the meter window even if boarding or a hold adds world time. film33 and film34 measured 0.124958 s on the tower against 0.124952 s predicted. Desktop and phone WebGPU measured 5.220583 s on the distant view against 5.220573 and 5.220575 s predicted. Checked the light and arrival frames in film34-timing.jpg. The wall time for compilation no longer consumes mission ticks at release. Replay and manual stepping retain their own clocks.

## Offline frame sequences

Use [Director](http://127.0.0.1:4185/flight.html?film=launch) in the prepared .local/crew-loop development checkout. Choose **Shots → Use three-shot launch**. In **Export** set **In tick** to 1198, **Out tick** to 1204, 3840 × 2160 and 20 fps. Choose **Render frames** and **Save ZIP**. The range includes the in point and stops just before the out point. A partial last frame is held to its full duration. The three-shot edit starts on a wide camera, cuts to the tracker at 1300 and goes onboard at 1520. Render uses the cut list, independently of a camera preview. Add a key for unsaved lens changes first. Use **Save** to remember range, resolution and cadence in the project.

- The ZIP contains `project.sitara-film`, `manifest.json` and `frames/000000.png` onward. For frame i at N/D fps, divide iD by N to obtain presentation seconds. Add the start offset and invert the speed map for the source tick. The manifest carries this rational pair, the bracketing ticks actually used, blend, camera, byte count and CRC-32. It also carries the ordered source events in the interval with film times and 48 kHz sample positions. Different events at the same tick keep their indices.
- The C++ recording is read through the same pilot. Positions between continuous samples use Hermite interpolation in ECI with endpoint velocities. Attitudes use the shorter quaternion arc. A new event, staging, impact or a change of attachment inhibits the blend. The raw mission state and events remain intact. Each exposure here samples one instant. Shutter integration remains open.
- Preview density limits are suspended for the clean [canvas capture](https://html.spec.whatwg.org/multipage/canvas.html). The renderer returns to the live viewport and camera on exit. **Low** keeps its shaders and geometry at 4K. To switch profiles, open the saved film under High. Quality and backend have different caches.
- **Stop after frame** flushes the current verified write. Reopen the same project with the same in/out and output choices on the same origin and run with **Reuse verified frames** on. A worker uses [private file storage](https://fs.spec.whatwg.org/) for an append-only journal and [stored ZIP entries](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT). It checks headers, timing and CRCs, rebuilding from the first incomplete or damaged frame. Clear the checkbox to force a new render. Unfinished renders are local to the browser. The [quota estimate](https://storage.spec.whatwg.org/) cannot guarantee disk space or protection from eviction. Save externally before clearing the cache with the two-step control. Browser support for local file handles is required. An interrupted final ZIP directory can be written again.
- Forecast allows a local copy, a downloaded copy, raw RGBA with filter bytes, overhead and a 64 MiB margin. Actual PNG sizes depend on the image. Render up to 100,000 frames per range, pending longer stress checks. A single ZIP member must be below 4 GiB. Large directory counts and offsets have ZIP64 support. Multi-gigabyte writes are untested. A final release still needs sustained low-end measurements.

### Verification on 29 December

Run from web with `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film37 node --experimental-strip-types test/film-export.mjs`. From the checkout run `python3 tools/check_film_frames.py artifacts/verify/film37`. Use fresh evidence names. film35 first stopped on the missing Export button. film36 and film37 gave 12 different 960 × 540 frames at 24 fps, half speed, ticks 1298–1303. Fresh renders at 0.25× and 10× preview speed matched pixel for pixel within each tier. The first tracker image is number 5. Checked 0, 3, 4, 5, 6 and 11 in film36-roll.jpg and film37-roll.jpg. No UI, lingering previous shot or missing plume observed. ZIPs were 4,324,381 and 4,560,830 bytes.

Use the same invocation with `ONLY=gl`, `test/film-store.mjs` and film38. Validate with `python3 tools/check_film_frames.py artifacts/verify/film38 gl --uhd`. Repeat under gpu with film39. Headless muted Chrome 159.0.8154.113 on Apple M4 Max, 36 GiB, macOS 27.3. A 908 × 511 preview was restored after rendering six 3840 × 2160 frames. Output is 0.3 s at 20 fps.

| Path | ZIP bytes | Mean interval between captures, fresh | Median PNG callback | Resume after frame 2 with 180 ms extra per frame | Peak sampled Chrome RSS sum |
| --- | ---: | ---: | ---: | ---: | ---: |
| WebGL 2 Low | 32,386,083 | 174.08 ms | 114.25 ms | 1.413 s | 1,758,960 KiB |
| WebGPU High | 32,966,792 | 163.92 ms | 115.20 ms | 1.406 s | 2,055,808 KiB |

The RSS sum uses process IDs reported by the test browser, sampled about every 150 ms. Shared pages can count more than once. This is neither GPU memory nor proof on low-end hardware. Both runs caught an injected 1 MiB quota before capture, stopped after two PNGs, reloaded the saved project, reused two and completed. Flipping one bit in the second cached PNG led to one reused frame. Slow, repaired and fresh frame pixels and event ledgers matched with one ignition at picture 2. film38/review.jpg shows the transition. No physical disk was filled to test the error.

film40 repeated adjacent flight editor checks. film41 exposed an unset range surviving Undo. film42 ran film-cadence and film-controls after fixing that. Eight frame rates, same-tick event order, range undo and redo, seven viewports including 320 × 568, touch and reduced motion passed. See film42-film-controls/320-export.png and film42-dialog.jpg. The short landscape dialog scrolls. film43 ran kit and web inputs, and Python ZipFile verified all 65,536 test members of film42-film-cadence/many.zip. This evidence covers the picture path before merging the newer arm lighting. There is no video or sound in these archives.

### DawnCut integration

The development branch combines the output path with [DawnCut](arm-light.md) at 754f6e4. Earlier exposure checks covered a finite aperture. film44 added a deep-focus comparison and found identical average intensity (51.50) after −1 EV on Low. A later scene update had replaced lens exposure with the boarding adjustment. The camera now owns exposure for both aperture paths. film45-film-focus gave 51.50 → 33.72 on Low and 53.34 → 34.84 on High. See film45-stops.jpg. The lighting revision and lighting options now participate in cache identity.

Reran film-export, film-listener, launch-look, and arm-light with PATH_ONLY=1 using the commands above in web and separate film45 folders. The 12-picture half-speed comparison matched within each backend. Inspected film45-join.jpg and film45-boarding.jpg. Both paths reproduced the 5.220625 s first range transient, cleared the old plume and passed 19 boarding views each. In film46, repeat film-store on both tiers and run `python3 tools/check_film_frames.py artifacts/verify/film46 --uhd`. Both 4K runs recovered the valid prefix after reload, repaired the damaged second frame and matched the fresh images and single ignition. The Low ZIP was 32,109,040 bytes, High was 32,873,237 bytes. The current 4330 and 4331 packages predate offline rendering.

## Export sound

Choose the microphone in **Sound settings** and open **Export → WAV mix + separate tracks**. Set ticks 1198–1320 at 24 fps to cover the first range arrival. **Render sound → Save ZIP** gives interleaved stereo PCM16 at 48 kHz. The archive includes the project, the event ledger and track peaks and checksums. The [RIFF layout](https://learn.microsoft.com/en-us/windows/win32/xaudio2/resource-interchange-file-format--riff-) and [block sizes](https://learn.microsoft.com/en-us/windows/win32/api/mmreg/ns-mmreg-waveformatex) follow T15–16.

- **mix.wav** comes from the flight mixer with the edit's levels and default listening trim. Preview mute, volume and playback speed stay local. **engines**, **vent**, **structure**, **breathing**, **radio** and **ambience** use separate passes through that same C++ generator. Individual limiting means summing the quantized outputs can differ from the master. The result lists silent channels. Distant exterior recordings have no suit breathing or structural vibration. Agency broadcasts, speech and music are absent.
- Offline audio reconstructs every source tick including cut and ignition poses. Up to four earlier ticks prime the filters and oscillator phases. A travelling microphone resets when the shot changes. A fixed microphone keeps its history. A camera switch fades the old position over at most 128 samples. The sound engine runs at its natural rate and is retimed once, interpolating for slow playback and averaging the covered sample interval for speedups. Pitch follows speed. Extreme acceleration still needs alias rejection tests. Sample endpoints derive from absolute film times. The last partial video frame gets silence after the exclusive out tick.
- film47 stopped at the absent format selector. From web use `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film49 node --experimental-strip-types test/film-mix.mjs`. In the checkout use `OPENBLAS_NUM_THREADS=1 python3 tools/check_film_mix.py artifacts/verify/film49`. The independent wind iteration gives 5.220611953 s. With 0.1 s lead-in, first digital engine samples at 1×, 0.5× and 2× were 255390, 505979 and 130095, all within one 48 kHz sample. On both rendering paths the six range WAVs were invariant across a cut and across the graphics tiers. The moving listener switched at sample 9600, with the expected delayed second arrival. The crew microphone contained breathing, fan, vibration and venting. The 24000/1001 test and sample padding passed. See film48-dialog.jpg and film49-verify.log. This is a digital timing check and makes no claim about recorded sound pressure or physical speaker playback.

## Web-13 Movie

The [clean extraction](http://127.0.0.1:4332/flight.html?film=launch) runs in the crew checkout with `python3 artifacts/verify/film66/Sitara-Web-13-Movie/serve_web.py --no-open --port 4332`. In the local ZIP extract the entire folder and launch with Start Sitara. In Chrome choose **Direct a film → Shots → Use three-shot launch**. In **Sound settings**, pick **Range microphone**. In **Export** choose **WebM movie + PNGs + WAVs**, ticks 1198 to 1530, 960 × 540 and 23.976 fps. Select **Render movie**. Use **Watch** before **Save movie**, **PNGs** and **WAVs**. Review follows the current mute setting. The file always uses the project mix.

- [WebCodecs](https://www.w3.org/TR/webcodecs/) supplies encoded packets. The worker reads verified PNG entries and the stereo mix instead of filming the monitor. Every shot or one-second interval starts a new group with an independently decodable picture. The [WebM](https://www.webmproject.org/docs/container/) writer uses a seek table and cue entries. Absolute presentation time is rounded to 100 µs units. Video frames with missing or reordered times abort the job. Opus packets are validated against exact 48 kHz sample numbers. The [Opus encoder](https://www.w3.org/TR/webcodecs-opus-codec-registration/) is flushed once. Its actual [pre-skip](https://www.rfc-editor.org/rfc/rfc7845) and trailing samples are represented with the [container's delay and padding fields](https://www.matroska.org/technical/elements.html). No fixed compensation is added to the flight.
- VP8 uses explicit 8-bit I420 studio range with the [BT.601-7 colour matrix](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.601-7-201103-I!!PDF-E.pdf). Cinema rendering and the original PNGs are unaffected. A worker limits compression queues, writes compressed sound to a temporary file and keeps short video groups in memory. Escape during rendering stops at the next safe write. Reuse verified pictures to resume. Sound and video are regenerated. A local movie requires WebCodecs with Opus and VP8 or VP9 support. Prefer VP8 on this system. If the browser cannot encode, choose numbered PNGs and separate WAVs. The optional VP9 path failed native playback on this Mac.
- The package contains the heading and playback controls, first-flight editor, combined arm lighting, native-derived WASM flight and sound modules, environment and credits. The downloadable film remains a fictional rehearsal. Dynamic range, aliasing at high acceleration, shutter simulation, real hardware playback, Windows startup and long-job memory tests remain open.

### Reproduce the movie comparisons

From the checkout run `python3 tools/check_kit.py` and `python3 tools/web_inputs.py`. In web run `node_modules/.bin/tsc --noEmit` and use the commands below with fresh folders for each review. Use headless Chrome with --mute-audio. The test launcher checks quiet hours.

```sh
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film61 ONLY=gl node --experimental-strip-types test/film-movie.mjs
BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film62 ONLY=gpu FULL=1 FPS=24000/1001 node --experimental-strip-types test/film-movie.mjs
cd ..
OPENBLAS_NUM_THREADS=1 python3 tools/check_film_movie.py artifacts/verify/film61 gl
OPENBLAS_NUM_THREADS=1 python3 tools/check_film_movie.py artifacts/verify/film62 gpu
cd web
ART=../artifacts/verify/film61 ONLY=gl node --experimental-strip-types test/film-watch.mjs
ART=../artifacts/verify/film62 ONLY=gpu node --experimental-strip-types test/film-watch.mjs
```

The original film61 and film62 captures preceded the in-editor Watch control. film65 and film67 include this step. The independent Python review uses FFmpeg, ffprobe, NumPy, SciPy and Pillow. It compares every decoded picture against the uncompressed reference, checks the event ledger and camera cuts, inspects sample counts and measures correlation lag in successive one-second audio windows. film-watch starts an independent browser without the editor, plays the saved movie through a regular file picker and seeks before, on and after each cut in reverse cut order.

| Run | Rate | Frames | Cut indices | Stereo samples | Peak RGB mean absolute error per picture | Largest timestamp offset |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| film61 Low | 24/1 | 140 | 123 | 280000 | 3.32 / 255 | 34 µs |
| film62 High | 24000/1001 | 399 | 123, 387 | 798798 | 3.19 / 255 | 50 µs |

Both movies use 960 × 540. All frames played in an isolated Chrome 159.0.8154.113 process on the M4 Max, with zero reported drops. The largest measured audio lag was two samples. Correlation exceeded 0.993 across all windows. film62 ran for 16.641625 seconds with 11.25 s of wall time including UI work. Inspected film61-roll.jpg, film61-seek.jpg, film62-decode.jpg and film62-seek.jpg. Both cuts showed the expected neighboring frames without a residual shot. The last angle only covers half a second onboard. Terrain resolution remains conspicuous here.

### Failures and recovery

film51 first stopped at the absent movie option. film53–54 found 1 µs API truncations at otherwise exact sample boundaries. film55 and film56 VP9 output decoded with FFmpeg but Chrome's Mac VideoToolbox decoder failed at the first frame, even after an independent remux in film57. film58 VP8 gave an excessive mean picture error of 10.05. film59–60 confirmed full-range BT.709 data but default VP8 playback used studio-range BT.601 even with corrected container metadata. Explicit sample conversion in film61 brought the error below the same 8-code threshold. film63 repeated kit and source validation, TypeScript, layout, clock, frame, listening, focus, template, cuts, original film and live flight checks. film65 verified the added Watch dialog and mute. See film65-review.jpg.

### Package checks

Run `python3 tools/package_web.py Sitara-Web-13-Movie` in a prepared clean checkout using a fresh package name if necessary. The film66 ZIP was 39,516,973 bytes, SHA-256 `b63b29c5f7e7ef931622b6b07441191583b062d6fcb9c042416cbd324296ca7e`. Extracted and ran `python3 artifacts/verify/film66/Sitara-Web-13-Movie/serve_web.py --verify-only` for 60 site files. Served with the command above. film67 ran film-movie without ONLY on 4332, both independent decodes, film-watch per tier, film, film-controls, film-shots, flight and replay-live. Both decoded to 140 pictures and 280,000 samples and played all 140 frames in clean browser processes. See film67/gl-watch.json and gpu-watch.json. The smoke test covers Watch with preview muted.

Run `BASE=http://127.0.0.1:4332 ART=../artifacts/verify/film68 node --experimental-strip-types test/film-stop.mjs` in web. With VideoEncoder unavailable inside the test, selecting a movie reported that limitation before capturing a frame. PNG output succeeded. With encoding restored, Escape stopped the render after two of 15 pictures. Resumption read precisely 15 pictures in total. Review opened and closed by keyboard. See film68-actions.jpg. Packaging is local only. The Windows command script and Safari are untested.

## Film the full rehearsal

Use [Director on 4185](http://127.0.0.1:4185/flight.html?film=launch) in the prepared crew checkout. **Scenes** lists the events in your take first. Selecting a missing phase builds a separate full rehearsal from the shared pilot. Cancel with Escape or the button. **Scenes → Other takes in this tab** restores previous edits, including draft lenses and undo. Save before leaving. To use your own recording choose **Open .sitara flight**. To reopen the cameras and cuts as well, use **Projects** with a saved film or its portable .sitara-film file.

Try **Module release**, **Orbit confirmed**, **Earth observation**, **Radio blackout**, **Main canopies**, **Splashdown** and **Stern handoff**. The editor starts with a 24-second ruler on long recordings. **Full flight** widens it. Use comma and period for single ticks. The three-shot launch keeps cuts after its onboard cut. Cut timing, lens choice and exposure ramps are editable art direction. They do not change the mission. The nominal 71-hour timeline and early-return training route remain separate. The rehearsal is fictional.

### Checks on 29 December

From the prepared .local/crew-loop checkout with the native pilot, Wasm flight pack and local Vite server, run the commands below. Use a new ART directory for each run. For the starter regression, set REF to current native phase snapshots and SAVED to the corresponding orbit record. The test never replaces a missing check with an old model.

```sh
python3 tools/check_kit.py
python3 tools/web_inputs.py
cd web
node_modules/.bin/tsc --noEmit
export BASE=http://127.0.0.1:4185
for test in film-scenes film-controls film-shots film-cuts
do
  ART=../artifacts/verify/scene-repeat-$test node --experimental-strip-types test/$test.mjs
done
ONLY=gl REF=../artifacts/verify/film75-ref SAVED=../artifacts/verify/film75-ref/orbit.sitara ART=../artifacts/verify/starter-repeat node --experimental-strip-types test/starts.mjs
```

- film69 through film71 in artifacts/verify. Took a fresh native reference at model 62b83e9089d0. Source 7, prepare, work to 5146158, adopt and save. The first red test found no Scenes control. After implementation the state assertions passed but the port window saw black sky and the recovery boat was hard to see in the dark. See film71-shots.jpg.
- film72-close.jpg and film72-hi.jpg. The pilot measures the observation down the body +X axis in simulation/src/pointing.cpp. Used the starboard window and checked its actual optical axis transformed to ECI against the pilot quaternion to within 1e-8. Verified the shot coincides with a daylight sight at tick 234439. Adjusted the orbital lens after module release. Set night exposure on the way home and eased it back inside the ship. These settings have no effect on lighting in the simulation.
- film80. WebGPU High and WebGL 2 Low at 1366 × 768 matched each native snapshot, command recording and ordered event prefix at 13 featured events. Both reached 381 events at recovery. Tested a cancelled long load, the original unsaved key, Save, reload, open, orbit to splashdown reseek, launch edit with later cuts retained, undo, corrupted checksum rejection and import of a short raw recording. See the two JSON files, stills and film80.log.
- film76 through film79. Seven touch layouts from 320 × 568 to 1366 × 768, modal keyboard focus return, error handling, playback speed, both camera suites on each backend and the ordinary WebGL 2 Low phase chooser including cancellation passed. Regenerated native cards 5, 7 and 8 using prepare, work, adopt, and orbit.sitara from card 1. film80-kit and film80-input passed.
- The later scenes need their own motion, sound and offline checks. A correct camera pose cannot establish real-world model accuracy. First compartment, limb and ship views still depend on the existing [geometry review](../research/geometry.md). This run does not verify a low-end physical PC, a desktop Director or release acceptance.

## Film the departure exercise

Start [Director](http://127.0.0.1:4185/flight.html?film=launch) as above. **Scenes → Crew departure** lists a separate exercise. Choose **Fitting gloves** to start on the astronaut and **Pressure check** for the gauge. Try a narrow aperture or enter a focus distance, drag to reframe, then save the key. The viewer returns to the crew after the test and follows the same recording through the van, stairs, lift, two covers, boarding, countdown and staging. **Scenes → Other takes in this tab** restores the previous edit. Save each project you want to keep. Only the full rehearsal continues to crew recovery.

The pilot receives ordinary commands. The first suit check is delegated, then the crew travels, takes the lift, opens the hatch, boards and secures the cabin. The departure tick, walking inputs and dwell intervals are editorial choices in an optional exercise. If an interlock prevents a step the take fails to open. No ignition is inserted. Internal timing and controls are available in web/src/film/departure.ts and the independent native test stream is in web/test/crew-route.mjs.

The fitting room has wide, close, gauge and profile mounts. The van offers an approach, a passenger view, an interior view and a follow shot. On-foot views follow the recorded position. Pan, tilt, roll, exposure, rack focus and lens keys work inside these shots. The pad target selector is unavailable in the room and van. Switching to an unsuitable mount is reported. Rendering refuses a missing mount. The [room receiver](../research/acoustics.md#suit-room) mixes three independent sources from the pilot. Its hose noise goes to vent.wav, the fan to ambience.wav and breathing to breathing.wav. To hear them keep **Sound settings → Active camera**. The cabin and range microphones still listen to their own locations.

### Repeatable checks

Build the native and Wasm pilots, effects and mixer and refresh the matching web inputs as described in README. Run the server on 4185. Use fresh directories instead of replacing prior evidence.

```sh
ctest --test-dir build/native -j 1 --output-on-failure
ctest --test-dir build/wasm -j 1 --output-on-failure
python3 tools/check_kit.py
python3 tools/web_inputs.py
cd web
node_modules/.bin/tsc --noEmit
export BASE=http://127.0.0.1:4185
for test in film-crew film-motion film-cadence film-controls film-listener film-focus film-mix
do
  ART=../artifacts/verify/departure-$test node --experimental-strip-types test/$test.mjs
done
CREW=1 ART=../artifacts/verify/departure-room node --experimental-strip-types test/film-mix.mjs
cd ..
python3 tools/check_film_mix.py --crew artifacts/verify/departure-room
python3 tools/check_film_mix.py artifacts/verify/departure-film-mix
```

### Observations on 29 December

The ignored proof paths below are under artifacts/verify in the crew checkout.

- film73-crew and film74-crew. The initial upstairs route walked into the lift wall. Turned 180 degrees, walked toward the access arm and verified both covers and the automatic crew restraints. Ignition reached tick 6550. The old short launch still fires at 1200. film85 initially stopped at the missing exercise button.
- film86-survey.jpg and film86-walk.jpg exposed a view into the closed shaft, a cropped hatch and dark seats. film87-survey.jpg and film105-prep.jpg show the new lift direction, lower aim at the sill, passenger exposure and pressure dial movement. Compared the camera to the previous [G135 and G144–146 seated study](../research/preparation.md#independent-checks-of-the-seated-pose). The chair, Sokol-derived posture and room remain reconstructions. The arm is a different view from the original registration. No new station or body measurements are inferred.
- film88 through film91. Added native receiver and mixer tests first. The first pressure test omitted its visor transmission input. Corrected the fixture, then both native and Wasm acoustic suites passed. The pack check now requires a matching 44-field pose, including three independently panned sources. No model or command revision change.
- film92 through film97. Both browser paths matched native at 33 distinct exercise ticks with stored cameras, return to the same framing and a move back from the capsule. Seven viewport checks and fixed-microphone arrival passed. Output reached the range at 5.220625 s, 13 μs from the modeled time. Compared four separate six-track exports per backend at 48 kHz, aligned to the air, relief, fan and van events. Measured all three authored fan fundamentals after startup. Every WAV agreed across backends. The existing launch mix, speed changes and the Low through-recovery test passed again.
- film98-n and film98-w. 100 native tests and 96 Wasm tests passed. The changed receiver and mixer tests were rebuilt on both paths. This run used the prepared trees. It does not verify an Unreal rebuild.
- film99 through film101. Held van positions were failing at fractional times. Interpolate compatible rig positions, shortest-path rotations, arm, covers, solar wings, chutes, waterline and recovery poses between solved snapshots. The sea reference normal is fixed. Check changing clearance and level instead of demanding a moving origin. Verified 11 intermediate samples, preserved source snapshots, five event boundaries and eight export rates. The within-tick presentation is an estimate. Original controls, telemetry and events remain unchanged.
- film104 through film106. The test found that the follow camera still used the vehicle focus plane in the van. Now take distance from the actual room or shuttle mount. Verified the 10.4 m follow distance, passenger and gauge ranges, reloaded keys, matched saved and restored optics and the independent focus and exposure sweep on both backends. Offline moving-picture inspection across the room transition, mobility and physical hardware checks remain open.

## Cut from the suit room to the road

In the crew exercise select **Scenes → Ready to leave**. Use **Export** with In 2100, Out 2220, 960 × 540 and 24 fps. Pick WebM. The seat profile opens the six-second shot. The wide room replaces it on frame 12 and the van on frame 120. The gauge belongs to the earlier pressure sequence. Camera audio follows the change of location. The van currently has exterior ambience but no separate powertrain model. Neither the room layout nor these sound levels are measured flight data.

### Integrated checks on 29 December

Combined the 44-field room mix with the [return camera](mission-light.md) and the revised hull, deck, sky and sea lighting. The exterior listener uses the sea state near the surface. Room and cabin listeners stay isolated. The offline renderer interpolates wave gradient and elapsed time only between compatible records. Picture revision 8 and sound revision 2 isolate older export caches.

Tested the following three player exports with WebGL 2 Low. For each, a separate browser decoded to completion with zero reported dropped frames. It sought to both sides of every cut and to the cut itself. The FFmpeg check compared each decoded frame against the numbered PNG export and the sound against the 48 kHz WAV mix. Maximum presentation timestamp error was 33.4 µs or less. The largest absolute measured audio offset across all one-second windows was two samples.

| Run | Frames | Cut frames, zero-based | Samples per channel | Peak RGB mean absolute error on 0–255 scale |
| --- | ---: | --- | ---: | ---: |
| film109 departure | 144 | 12, 120 | 288,000 | 3.03 |
| film110 splashdown | 168 | 144 | 336,000 | 3.11 |
| film111 launch | 140 | 123 | 280,000 | 3.39 |

Reviewed the decoded pictures at the switches and through contact. The room cut clears the suit station. The van reads against the road, although its surroundings remain dark. The parachutes clear before the low sea view. The launch tracking cut keeps both jets visible. The 100 ms RMS window with the strongest water sound begins 500 ms after contact. It measures the mix envelope, not the first wave arrival. Under film112, all six PCM tracks from each of four short room tests matched byte for byte between graphics backends.

To repeat from the project root use a fresh output folder per run. Replace both uses of `--departure` with `--splashdown` for recovery, or omit the flag for launch. Run muted and check the storage budget before each movie.

```sh
export BASE=http://127.0.0.1:4185 ONLY=gl ART=../artifacts/verify/another-departure
(cd web && node --experimental-strip-types test/film-movie.mjs --departure)
python3 tools/check_film_movie.py --departure "web/$ART" "$ONLY"
(cd web && node --experimental-strip-types test/film-watch.mjs)
```

Local proof under `.local/crew-loop/artifacts/verify` includes the numbered directories above, corresponding logs, film109-decoded.jpg, film110-111-decoded.jpg, all three watch reports and independent watch stills. These are short synchronized checks. Long encodes, hardware outside this Mac and optical realism remain separate tests.

### Escape branch integration

After merging the [Web-14d lamp change](mission-light.md#web-14d-horizon), ran `python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/verify/film117`. Ran `test/escape.mjs` from web on 4185 using REF=../artifacts/verify/film117/native/flight.json and ART=../artifacts/verify/film118-abort. All four layouts ended at recovery tick 93714. Counts before confirmation, at ignition and with powered fins stayed at 88 on WebGPU, 68 on WebGL 2 and 67 and 68 on the emulated touch layouts. Reviewed film118-compare.jpg. The settled frame shows the escape plume and the booster stack on the ground in both cuts. Touch emulation leaves actual devices open.

Before updating main, running tools/web_inputs.py there failed on sources.json and the missing current crew rig. The crew checkout passed all 41 checks. Saved the older generated inputs with hashes before rebuilding. Keep the previous playable packages.

## Web-15 Departure

[Direct Web-15 Departure](http://127.0.0.1:4333/flight.html?film=launch) or [use WebGL 2 Low](http://127.0.0.1:4333/flight.html?film=launch&quality=low&backend=gl). Restart the extraction from the main checkout with `python3 .local/crew-loop/artifacts/verify/film120/Sitara-Web-15-Departure/serve_web.py --no-open --port 4333`. For another machine, extract the entire `Sitara-Web-15-Departure.zip` and start the launcher in its folder. Browser saves are local to the origin. Use **Projects → Download film file** before moving. The package includes the [six-second shot](#cut-from-the-suit-room-to-the-road) in Start here.txt.

The annotated source tag `playable-m6-web-15-departure` peels to `ab672964a274b448bf7b8059fe40726aba12c73f` on the approved origin. From that checkout, prepare the inputs as described in README. Run `python3 tools/package_web.py Sitara-Web-15-Departure`. The local ZIP in .local/crew-loop/artifacts/package has 39,530,825 bytes and SHA-256 `faf468c5ebf6dee559609534ff7d642f342c8e38e3e9cc70e46a0dedd8e50668`. No build was uploaded.

- Refreshed main after preserving 29 prepared files in film119. Built native pilot, acoustics and mixer_test and the WebAssembly pilot, effects, mixer and section targets. Both native audio tests and all 41 web input checks passed. The selected assets, index and browser modules matched the crew checkout.
- Unpacked to a new film120 folder. Running serve_web.py --verify-only checked 60 site files. On port 4333 ran film-movie.mjs, check_film_movie.py and film-watch.mjs as above with ONLY=gpu in film121–123. All 452 frames at 24 fps played with no reported drops. Worst decoded frame error was below 3.21 RGB levels. PCM comparisons across the three pairs of High and Low exports matched on all 18 WAVs. Measured Opus lag was within two samples. Reviewed the 12 cut-adjacent player pictures in film123-cuts.jpg.
- Ran film-crew.mjs and film-scenes.mjs on 4333 under both backends with native comparisons in film124–125. Preparation, the van and walking route, reload, scene switching, failed imports and the full rehearsal through crew recovery passed. These are local Mac checks in headless Chromium 159.0.8154.113. No physical touch device, low-end PC or Windows result is inferred.
- The project count reached 98.900 GB including Unreal and the movie folder. Physical free space was 40.69 GB. Check projected peak before another movie. Prior proof directories are immutable.

## Flight variants

On the [development build](http://127.0.0.1:4185/flight.html?film=launch), use **Scenes → Flight variants**. Start at ignition or seek to tick 1350, then choose **Nominal burn**. Use **Scenes → Flight variants → Open parent film** before choosing **Early cutoff**. Keep T+550 s for the comparison. Open **Projects** to switch after closing the browser. Use **Download film file** for each take you want to transfer. Each file includes its own recording. A parent shortcut needs that parent saved under its original local ID.

| Choice | New physical commands | Default rehearsal result |
| --- | --- | --- |
| Nominal burn | Branch from the displayed ascent state and continue the simulation | Upper cutoff at 17509, module release at 17569, stop review at 19400 |
| Early cutoff | Arm the instructor cutoff for a future whole second from T+310 to T+800 | T+550 ends at tick 12200. The resulting orbit intersects Earth. The simulator stops at the prediction, before any collision. |
| Delay ignition | Branch at recorded umbilical clearance, hold for 1 to 120 s and release | 20 s moves ignition from tick 1200 to 1600 and booster release from 3920 to 4320 |
| Pad escape | Return to clearance and issue the real crew escape command | Firing at tick 1060 under this rehearsal's wind leads to the land-impact failure at 4801. The separate wind exercise available in live flight can reach sea recovery. |

These are fictional training choices. The command log and simulator determine each outcome. Ascent variants run at most through T+910 s. The escape review covers up to five minutes. Imported recordings can reach other interlocks. The original, including a saved version predating any draft, remains intact. A fork snapshots unkeyed framing in its own baseline when needed. The editor uses a fresh worker, checks the model, seed and run and verifies the requested event before saving. Both new local records roll back together on a handled quota error. Closing the browser mid-write, concurrent device failures and links across independent profiles remain limitations.

The hold moves subsequent camera, speed, output and cut times. Shots are clipped to the new recording, with a sampled end lens when a future key is lost. A shortened ease can therefore differ in timing. Escape cuts to a separate chase track. For a ground tracking shot the optional chase cut waits until at least T+12 s and two seconds after the last authored key or cut on that camera. Disable it to keep the exact camera plan. The editor never creates a flight event to justify a cut.

### Branch evidence on 29 December

The first data test failed without the new module (film126-before). The first working run (film128) followed the launch from the ground past the horizon. film129-before caught that mount and film130-end-compare.jpg shows the correction. The escape clock now uses the recorded escape ignition. In film132-review.jpg Low is above High. The flight records matched across backends, including their full SHA-256 checksums. Every selected state and its event history matched a separate native pilot. Tests revisited both sides of staging, reopened all films after reload, imported a portable escape film and verified the original save. A second test injected a quota error on the second write, retained the live draft, retried T+620 s on touch and restored its parent. Widths of 320, 390, 720 and 1024 CSS pixels passed overflow and clipping checks. These were browser emulations.

Run from web with the matching native pilot, fresh ART names and a running development server. TypeScript, both playback backends, data and flow logs are in the crew worktree's artifacts/verify/film132*.

```sh
node --experimental-strip-types test/film-variant-data.mjs
BASE=http://127.0.0.1:4185 ART=../artifacts/variant-review node --experimental-strip-types test/film-variants.mjs
BASE=http://127.0.0.1:4185 ART=../artifacts/variant-flow node --experimental-strip-types test/film-variant-flow.mjs
```

### Cobalt integration

Combined [crew expression and surface wear](cobalt.md) through af3fe84 with the branch workflow. Advanced the picture cache revision from 8 to 9. On 4185 ran TypeScript, film-crew.mjs, preparation.mjs and water.mjs with WebGPU High and WebGL 2 Low. Repeated film-variants.mjs on Low through reload. All passed. The native poses still match at the 33 reviewed crew times and preparation traversed 20 states per backend. Reviewed film133-combined.jpg with the old suit shots on top, updated shots below and the updated return at the bottom. Both graphics paths show the glove against the cuff and persistent streaks above the waterline. The small deformations, thermal colouring and behavior around contact remain estimates. The visible tests do not establish a measured material or flight crew likeness.

## Colour and framing

On the [Director preview](http://127.0.0.1:4185/flight.html?film=launch) expand **Camera → Colour & framing**. Try **Warm print**, **Cool light** or **Monochrome**, or set warmth, contrast and saturation directly. Use **Bypass grade** for the neutral output and **Restore grade** to reapply the saved values. Bypass is part of the lens setting. On an animated track, use **Add key** to keep an adjustment.

For an opening in monochrome, add a key at 1200. Seek to 1240, select Neutral and add another key. At tick 1220 saturation should read 50% with linear easing. A still uses the current lens. A sequence uses the keys of each camera on the cut list. Choose thirds, a 90% safety rectangle or a centred 2.39 frame for composition. These are overlays in this editor session only. The 2.39 guide does not crop the file. Change the frame size separately in Export.

The linear sRGB luminance row follows [T23](https://www.w3.org/TR/css-color-4/#color-conversion-code). The red and blue gains preserve the luminance of a neutral patch. Contrast scales the resulting luminance around 0.18, a pivot described in [T24](https://opencolorio.readthedocs.io/en/latest/api/transforms.html). The presets and warmth scale are original creative choices. They do not represent a camera profile or measured colour temperature. The grade and optical focus affect the image alone. Live flight has its own renderer.

### Colour checks on 29 December

From web use `BASE=http://127.0.0.1:4185 ART=../artifacts/colour-review node --experimental-strip-types test/film-grade.mjs`. The first control check failed at the missing panel (film134-before). The first implementation used a separate full-resolution render pass. Low passed, but on High 78 out of 462,570 pixels differed after undo (film137). Repeated tests isolated intermittent differences near the vehicle. Neither disabling a feature nor relaxing the equality test was accepted. The grade now runs inside the output transform and uses the same shadow and multisample targets through a bypass or key.

- Both backends passed film144 and film147. Warm print moved the red-to-blue balance, monochrome removed all RGB differences and the 1200–1203 offline export at 20 fps returned progressively more colour. Guide bounds matched the canvas. Untreated PNGs matched those taken before changing the output transform. Bypass, undo and reopening produced exact matches. Checked custom values, the cool preset, depth blur, three overlay modes and the saved project. Compare film144-compare.jpg and the film147 guide screenshots.
- In film145 five fresh High pages each captured 22 frames at tick 1200 with a 35 mm lens. Fifty neutral pictures shared one digest and sixty warm pictures shared another. This tests repeatability on the local device.
- In film146 ran film-focus, film-controls, film-export and film-store. Verified the two export directories with tools/check_film_frames.py and its --uhd mode. The 12 half-speed frames matched at both preview rates. Under the simulated slow writer, Low and High each resumed two frames, then reused only the intact first frame after a deliberate CRC failure. Each six-frame 3840 × 2160 export matched a clean render and included ignition once. The interrupted, repaired and fresh runs all restored the 908 × 511 preview. Seven control layouts passed.
- The resumed 0.3 s sequences at 20 fps took 1.484 s on Low and 1.511 s on High. ZIP sizes were 33,412,991 and 33,863,293 bytes. Peak sampled browser process tree RSS was 1,778,400 and 2,181,888 KiB respectively. These were muted Chromium 159.0.8154.113 tests on the local M4 Max. RSS may double count shared pages. Physical low-end hardware, display calibration and long renders remain open.

## Cobalt with the editor

Open **Scenes → Ignition** on a full rehearsal. After the pad view the **Tower clearance** camera tracks at 418 mm at T+2.1 s and widens to 335 mm. The **Separation aft** insert starts six ticks after the pilot reports booster release and returns to chase 84 ticks later. Existing edits keep their cuts. For the continuous live director press **P** in flight and **U** for clean framing. Its localized hot-air distortion differs from a shutter integrating motion over time. See [Cobalt](cobalt.md#flight-and-return) for visual references and estimates.

Rebuilt pilot, effects and mixer for the crew checkout. Run `ctest --test-dir build/native -R '^(plumes|mixer|acoustics)$' --output-on-failure` and repeat for build/wasm. All three passed twice. See artifacts/verify/film148-* for builds, 41 checked browser inputs and TypeScript. From web, set `BASE=http://127.0.0.1:4185` and run `ART=../artifacts/verify/NEW-NAME node --experimental-strip-types test/NAME.mjs` for cinema, radio, film-grade, film-scenes and film-variants. Use a fresh folder each time.

- film149-cinema compared 31 time points per backend to the native pilot, including a manual handoff. The 1280 × 720 held views at 1322 and 29950 gave a median 16.7 ms and p95 16.7–16.8 ms on this Mac. These are presentation intervals at rest. No low-end PC conclusion follows.
- film149-camera.jpg compares WebGPU High and WebGL 2 Low at ignition, T+2.05 s, T+6.1 s and booster release. The plume grows into the gantry view, both engines fit the close view and the separation camera is clear. Heat distortion is limited to the live High path. See film149-film-scenes for the separate editor flight, film149-film-variants for four branches on each backend and film149-film-grade for the clean graded output.
- film149-radio passed eight receiver views including interrupted delivery on four layouts. Native review in film151-replies.log also found an immediate readback at tick 195527. The intermediate readback stage is absent in that automated recording. Use the delivery timestamp for sound. The isolated communications export is still pending here. UE sources in this integration require a fresh build and offscreen check.

## Crew receiver

Choose **Scenes → Orbit confirmed**. In **Sound**, set **Crew seat**. Export WAVs for 195518–195548 at 20 fps. Compare the mix and radio.wav, then lower **Radio** to zero. The active exterior camera hears vacuum at these ticks. The orbital pass opens at 195522 and the pilot delivers the request at 195527. The onboard automatic reply is already in downlink that tick. Keying on the link stage lost the request. The listener now uses the pilot's delivery stamp, bounded to the current contact with the radio powered and reception available. It also reconstructs the carrier tail on a seek. The two sounds are original nonverbal game cues, with estimated tone and level. They do not represent a recording or specification of flight hardware. Speech and score remain absent.

From the crew checkout run the shared builds and tests [above](#cobalt-with-the-editor). From web, export to a fresh ART path per run.

```sh
export BASE=http://127.0.0.1:4185
RADIO=1 ART=../artifacts/verify/pass node --experimental-strip-types test/film-mix.mjs
ART=../artifacts/verify/launch node --experimental-strip-types test/film-mix.mjs
CREW=1 ART=../artifacts/verify/room node --experimental-strip-types test/film-mix.mjs
ART=../artifacts/verify/live node --experimental-strip-types test/radio.mjs
cd ..
python3 tools/check_film_mix.py --radio artifacts/verify/pass
python3 tools/check_film_mix.py artifacts/verify/launch
python3 tools/check_film_mix.py --crew artifacts/verify/room
```

- film150-main rebuilt the previous pilot, effects and mixer after Cobalt. film151-missing lacked the control. film152-lead-before failed the overlap test before the mixer change. film152 passed C++ and Wasm mixer, plumes and acoustics, the 41 input checks and type checking.
- film152-radio and film152-controls.jpg cover WebGL 2 Low and WebGPU High. Acquisition at sample 9600 and request at 21600 matched the pilot. Checked the three modulated bursts, exact onset window, peak 2010 on the 16-bit track, falloff to silence and isolation. All 21 stereo files matched across backends. The fader changed only the master and radio. The exterior take was silent on all buses.
- film153-air and film153-room passed the independent launch and fitting checks including fixed-listener propagation, acceleration, slowdown and room handoff. Normal speed range arrival differed by 0.626 sample from the wind calculation. film153-live passed eight radio views on each of four layouts with preview muted. The current verifier expects seven files. Historical six-track packages retain their original verifier at e5883bc. Physical playback and the corresponding UE receiver change remain untested.

## Shutter timing

Try **Shots → Use three-shot launch**. Set **Sound → Range microphone** and **Export → WebM movie**. Use ticks 1198–1530, 960 × 540, 23.976 fps and 180°. The distant roar follows the first cut. Choose **Off** for instant exposures. Preview and clean stills stay instantaneous even when the export shutter is open. Changing the shutter does not change mission commands, events or microphone timing.

The [camera references T25 and T26](../RESEARCH.md) inform the exposure period and temporal integration. Each timestamp marks opening. Duration equals angle divided by 360 times the frame period. The angle options 90°, 180°, 270° and 360° use 4, 8, 12 and 16 equal-weight midpoint samples. For each point restore actual replay state, evaluate camera motion and depth, and integrate in a linear half-float target. Apply compensation and the colour grade once at the opening setting. A shorter window retains mean brightness. A new frame starts with an opaque write. No screen history enters the next shot.

Close at the first cut, pilot event, speed boundary, abrupt lens change, discontinuous snapshot or out tick. Motion toward an incompatible snapshot holds the previous visual state. The ZIP ledger includes exposure seconds, sample ticks and the hold boundary when present. The resume check compares the ledger and PNG CRCs. Storage reserves more space for these records. No rolling shutter, measured flight-camera response or adaptive sample count is claimed. Very fast pans can show individual samples. More samples increase render time and require two additional render targets. An actual low-end PC still needs a run.

### Shutter verification on 29 December

Use a fresh ART for each command from web. Set BASE to the launcher, for example `http://127.0.0.1:4185`. Run `node --experimental-strip-types test/NAME.mjs`, then the independent Python checks from the repository root. Keep these jobs muted and offscreen, and forecast each group first.

| Runs under artifacts/verify | Checks and observations |
| --- | --- |
| film151-before, film154-data, film155-before, film155-motion, film156b | film-shutter-data first accepted an invalid angle. The fixed version passed eight frame rates and four angles, speed changes and discontinuous keys. film-motion first failed because the replay had no guard for a missed intermediate impact. Its new guard passed the preparation, separation, recovery and landing checks. film-cadence passed. |
| film157-full, film157-frozen and film163-shots | film-export with SHUTTER=360 and without it. Verify with tools/check_film_frames.py FOLDER and add --shutter 360 on the integrated takes. At 24 fps and half speed all 12 images differed, including the two sides of the tick 1300 cut. Decoded pixels matched at preview 0.25× and 10× per backend. See film157-matched.jpg. |
| film158-4k, film158-hall | SHUTTER=180 film-store, then tools/check_film_frames.py FOLDER --uhd --shutter 180. Assembly-light checked nine poses per backend against the pilot. See film158-pair.jpg. The close-up of the closed gate is the Door rail view. High bay looks back into the hall. |
| film160-ascent and film162-ascent | Set ONLY=gpu or gl, FULL=1, FPS=24000/1001 and SHUTTER=180. Run film-movie, tools/check_film_movie.py FOLDER TIER --shutter 180, then film-watch with the same tier and folder. See film160-cuts.jpg and film163-pair.log. |
| film161-pan and film165b-pan | film-shutter, then tools/check_film_shutter.py FOLDER. A 35 mm lens on a 36 mm sensor moved through one degree at tick 1198. Both tiers measured 2, 4, 6 and 8 px of horizontal travel against 2.036, 4.072, 6.109 and 8.145 px. Horizontal detail fell progressively. Verified focus, minus one stop, monochrome, undo, redo and exact reuse. See film161-pan-views.jpg. |
| film164-before and film164a | film-controls exposed offscreen actions on small displays. The revised panel keeps the actions and status visible, with a scrolling settings area. Seven viewports passed, including 320 × 568 and 667 × 375. See film164a-mobile.jpg. film-stop passed encoder fallback, cancellation and resumption. |

Measured on an Apple M4 Max with Chromium 159.0.8154.113. The 4K check starts in a 908 × 511 preview. It simulated insufficient storage, cancelled after two images, reopened the saved edit, resumed, detected a damaged second picture and regenerated from the first good picture. All three output sequences had identical decoded pixels, six frames and one ignition per renderer. The time readings below are elapsed export times for a fresh six-frame 20 fps take. RSS sums the browser process tree and can include shared pages.

| Profile | 3840 × 2160 ZIP | Fresh render | Peak RSS | 960 × 540 movie render |
| --- | ---: | ---: | ---: | ---: |
| WebGL 2 Low | 34,305,603 bytes | 1.2 s | 1,822,928 KiB | 23.3 s |
| WebGPU High | 34,346,169 bytes | 1.3 s | 2,276,576 KiB | 31.3 s |

The 399-frame movies each ran 16.641625 s. All 3,192 sample times, shot IDs, mission events and seven WAVs matched across the profiles. Cuts at pictures 123 and 387 were keyframes. FFmpeg decoded all images within 51 µs of nominal presentation time. Each second of Opus was within two samples of the mix. In new Chromium processes, both movies played to the end with zero dropped pictures and six seeks around the edits. These playback numbers do not measure simulator frame rate. The Mac editor and Windows path have no equivalent offline shutter verification yet.

### Marine light integration

Merged the [Web-16b marine pass](cobalt.md#web-16b-cobalt) after the initial offline checks. Kept a separate film revision in the resume key, so exposure changes and world changes can invalidate old pictures independently. Repeated the planet shader command from the Cobalt notes, TypeScript, mission-shots, film-shutter with check_film_shutter.py and SHUTTER=180 film-export with check_film_frames.py --shutter 180. In artifacts/verify/film166-* the shader compiled to 17,972 bytes, both browsers passed the seven camera starts and the two exposure tests. film166-marine.jpg compares canopies, spray, sea and flotation in the same poses. The isolated DirectX compile leaves UE scene integration and Metal open.

The film167-ground-probe.log native trial delegated the three ground segments described in tests/yard_starts.py, then ran the crew-route.mjs orders relative to handoff. The pilot recorded yard release at 620242, ignition at 626792 and continued into ascent. This verifies the command path only. Director still needs its own ground camera controls, seek and export checks.

## Web-17 Shutter

Use the [local director](http://127.0.0.1:4334/flight.html?film=launch) from `playable-m6-web-17-shutter` at `d8d719014051ff62cd5e29c38609399c16c321dc`. This private build contains the Cobalt lighting, adjustable exposure time, camera edits, voice fader and separate Radio track. Its films are of the fictional rehearsal. The pictures use the replay state, including the engine start and the movement of the release plug.

Reproduce in .local/crew-loop with `python3 tools/package_web.py Sitara-Web-17-Shutter`, then extract into a new directory. The verified local archive at artifacts/package/Sitara-Web-17-Shutter.zip is 39,545,994 bytes, SHA-256 `0e5ac4cd1d398b2b57ac9de9c16813320cd3f0e20ff4e71b8e8c3025a3471b37`. Under artifacts/verify, `film168-verify.log` checks 60 site files including model 62b83e9089d0. Launch the extracted `serve_web.py --no-open --port 4334`. Keep a copy of saves before switching ports.

- Ran web/test/package.mjs with the extracted build-info.json on each browser backend. The network-isolated vehicle tour and boarding passed (`film169-pack.log`). The screen tests covered seven viewport sizes, touch, seeking and recovery after a bad checksum (`film169-ui.log`).
- Ran film-shutter.mjs, tools/check_film_shutter.py, film-export.mjs with SHUTTER=180 and the numbered frame check. The pan, grade and aperture tests passed. All twelve half-speed frames repeated byte for byte on their own renderer. The cut stays clean in `film169-proof.jpg`. See `film169-pan-measure.log` and `film169-cut-verification.log`.
- On the extracted WebGL 2 Low player, film-movie.mjs with ONLY=gl SHUTTER=180 rendered 140 pictures at 960 × 540 and 24 fps in 7.1 s for 5.833 s of film. The decoded VP8 movie cut at frame 123. The Opus stream decoded to 280,000 samples per channel and differed by at most two samples from the PCM reference at the measured offsets. A fresh muted browser dropped zero frames. See `film170-preview{,-verify,-watch}.log` and `film170-preview/gl.webm`. The longer 399-frame three-shot comparisons above used the development build. The short package run does not establish a weak-PC frame rate, standalone UE parity or listening quality.

## Ground to flight

[Open Director](http://127.0.0.1:4185/flight.html?film=launch), then **Scenes → Assembly and rollout**. Select **Second booster** for the first suspended lift or **At the junction** to inspect the turnback. The build delegates three ground assignments on a separate pilot and then follows the same crew through suit preparation, travel, boarding and ascent. The long intervening periods are simulated. This rehearsal ends during powered ascent. The separate full mission still starts near launch. The yard, crew and flight exercise options are fictional. The pace of individual operations, crew transport and conditions are estimates.

Choose the active camera, **Ground · Detail** or **Ground · Reverse** to review the three axes. The names below them change with the job. Each track has a held lens key at every available work transition. The wide and reverse rail views include calculated tilt keys. On Approach the clean frame is widened to show the nearest deck corner. Reset restores the original [pilot view](m2-ground-optics.md). Switching to **Free** on the wide shot detaches at the same station with an independent fixed heading. Save a key to keep changes on an animated camera. You can preview other cameras and cut to them, or apply **Use three-shot launch** later while retaining the early cuts.

- The initial survey obtains the three real work axes by seeking the pilot at event ticks. No expected time from the native verification table is part of the yard schedule. Later seeks resolve the actual stack transforms, moving carrier, yaw, folded work levels, crane, cable stretch and optics. Fractional exposure samples blend the transforms of matching parts only, without changing the state or event record. A job or rig change stops interpolation.
- The three default sensor conversions use the native vertical angles on a 36 mm horizontal gate at 16:9. Preserve each camera eye and the installed [pedestal dimensions](../research/pad.md). The [carrier cross-check](m2-carrier.md) supports a 7 m seated datum with estimated rise. The 19.5 m square is a proxy. The survey clearance comparison includes the nearest corner and the 53 m escape tower tip. Reset returns to the uncorrected survey angle. The telescope sightline is illustrative.
- On a new import, restore the camera appropriate to the current operation. On reopening a saved film, reuse the player's own keys. A scene switch can be cancelled without committing the scratch worker. Cuts, including consecutive uses of the same camera, have separate shot indices in the frame manifest. The encoder keys the first output frame of each shot. The active microphone follows the cut. An independently selected listener keeps its physical location.

### Check the ground film

In .local/crew-loop use the matching native pilot, Wasm assets and a muted development player on port 4185. Run `cd web && node --experimental-strip-types test/film-yard-data.mjs`. This replays the independent control series from yard-route.mjs. Check the raw survey axes and the separate free eye, the corrected full load, fractional lift and rollout motion, stop boundaries, connected crew cameras and lens serialization. The failing first-pass checks are in film172b, film173, film180 and film184. Film185 passed. In particular the nearest pedestal corner at Approach originally reached −1.188 in the normalized frame. The revised extremes are ±0.900.

Run `GROUND=1 BASE=http://127.0.0.1:4185 ART=../artifacts/verify/new-ground node --experimental-strip-types test/film-crew.mjs` from web. From the repo root check `python3 tools/check_ground_film.py artifacts/verify/new-ground`. Film182 confirmed that cancelling kept the first rehearsal and the 17 ground markers and 15 subsequent scene choices matched native snapshots and events. One recalibrated shot in film187 differed from the native mount. Film188 and film193 test both the authored framing and the Reset view, move the detached eye by three metres, save, reload and seek back to the edited camera. The source record matches the native pilot up to tick 634742. Inspect film188-alignment.jpg, film193-journey and the [turnback regression](m2-groves.md#telescope-clearance). WebGPU High and WebGL 2 Low passed this sequence, the portrait launch frames and all nine playable ground poses. Real low-end PC and UE parity remain open.

For the same-camera transition, run film-movie.mjs with `--yard`, `SHUTTER=180`, a fresh ART directory and ONLY=gl or ONLY=gpu. Verify with `python3 tools/check_film_movie.py artifacts/verify/new-movie gl --yard --shutter 180` or the gpu equivalent and play with film-watch.mjs. The editor accepts ticks **114899–115019**, 960 × 540 at 24 fps, active camera microphone. The 144-frame Low run took 9.87 s wall time (film186-stop), High 12.27 s (film194-stop). The Low run preceded the telescope clearance patch. The cut at tick 114950 stayed on camera 16, switched the receiver at sample 122400 and delivered a video keyframe at zero-based index 62. Both 6 s VP8/Opus movies decoded to 288000 samples per channel, with a maximum measured offset of one sample at the tested intervals and zero dropped frames on fresh muted playbacks. All seven WAV files agreed byte for byte. Only ambience and the mix were audible in the data. No lifting gear, turnout or wheel recordings are implied. There is no listening or real acoustic validation here. Long film stitching and precise cut mixes still need work.

### Open an event with preroll

[Turnback](http://127.0.0.1:4185/flight.html?film=junction&preroll=3) · [Second booster](http://127.0.0.1:4185/flight.html?film=assembly) · [Glove fitting](http://127.0.0.1:4185/flight.html?film=gloves&preroll=0.15) · [Ignition](http://127.0.0.1:4185/flight.html?film=launch&preroll=2.5) · [Booster release](http://127.0.0.1:4185/flight.html?film=stage)

A link builds a new paused take. The film parameter is an event identifier from the catalogue and preroll is the number of seconds to step back from that event, rounded to the nearest simulation tick and limited to the available recording. The player ignores negative and invalid leads. An unknown event keeps the quick ignition start. No link can read a saved film. On the longer exercises you can cancel and stay with the first take.

In web run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/new-links node --experimental-strip-types test/film-link.mjs`. Before the change film195-link-red opened the default at tick 1200. In film196-link the junction entry reached tick 114890 in 2.14 s on WebGL 2 Low and 1.68 s on WebGPU High on the local Mac. Both stayed paused until Play, crossed the turnback event, preserved the source and matched the native states, events and saves in all six cases. See film196-rack.jpg. Opening time includes the launch fallback. Later mission entry links have not all been timed.

## Web-18 Campaign

[Open the extracted campaign](http://127.0.0.1:4335/flight.html?film=junction&preroll=3). In .local/crew-loop built with `python3 tools/package_web.py Sitara-Web-18-Campaign` at `ad2ec9bd2899ff02f63d07f654418b757193177f`. Confirmed the peeled tag `playable-m6-web-18-campaign` on origin. The local 39,569,809 byte ZIP has SHA-256 `23a3b5765a94cd692981f00484eeb9a89dba155f7adfceae1ac07c2e026ca4c5`. Only source went to GitHub. Unzip into a new directory, keep build-info.json with the launcher, then run `python3 serve_web.py --no-open --port 4335` from that extracted folder.

Checked all 60 site files (film197) and then the actual player via package.mjs, film-link.mjs, launch-look.mjs and film-export.mjs with SHUTTER=180. Both offline players passed on the local Mac, including the new portrait checks and twelve distinct half-speed pictures with repeatable pixel hashes. The Low movie check with `--yard` rendered 144 frames in 9.68 s wall time. A fresh browser dropped no frames on replay. Read film198-{pack,direct,look,cut-verification}.log, film199-stop{,-verify,-watch}.log and film199-frame.jpg in artifacts/verify. Only the development test had both tiers render this ground movie. Long multi-interval films, UE and physical weak-PC performance remain unverified.

## Build a reel

Use **Scenes → Assembly and rollout → At the junction** for a rehearsal that includes ground work, suit fitting and ascent. Open **Edit → Build a reel** or start from **Export → Build a reel from multiple clips**. Choose **Add 7 highlights** for a 23.30 s rough cut in the unretimed ground exercise. Different recordings offer different events. The orbital rehearsal includes recovery.

- Pick a playhead range, the whole current shot, or a handle around a recorded event. Set whole in and out ticks. Out is exclusive. **Cue** checks the in point on the mission timeline.
- **Add clip** appends. To trim, select the clip, type the new bounds and choose **Update**. Select **Earlier**, **Later** or **Remove** to change the running order. **Undo** inside this dialog restores the selection as well as the list. Main Undo and Redo also include reel edits.
- **Play reel** begins at the first clip. Space stops the preview. It dwells on the first and last valid poses, even on a slow preview. Offline timing follows the film clock. Camera cuts, lens keys, looks, microphone and speed still belong to the underlying timeline. Repeating a range repeats those choices.
- Save or download the film from the main editor. **Export reel** uses the complete ordered list. Turn **Use reel** off for a single interval. The last rendered interval survives switching modes. Rendering uses the same output size and cadence choices for both. Keep at least one output frame per clip and at most 256 clips, within the existing 100,000-frame limit.

The editor maps each occurrence to an offset in presentation seconds. Sampling uses an absolute output frame index, with no per-clip rounding. The manifest retains source event IDs and gives each occurrence a clip index. The exposure terminates at clip boundaries even when both sides use the same camera. A new clip primes its own mixer from up to four preceding source ticks, then ramps the splice over 128 samples on each side. Only the end of the movie can receive subframe padding. A discontinuity resets the listener at the selected position. No recording, event or simulation state is spliced.

### Reel evidence

Use fresh ART folders with the standard quiet and storage checks. From web run `node --experimental-strip-types test/film-reel-data.mjs`. With the service on 4185 run `BASE=http://127.0.0.1:4185 ONLY=gl RENDER=1 ART=../artifacts/verify/reel-proof node --experimental-strip-types test/film-reel.mjs`. From the checkout run `python3 tools/check_film_movie.py artifacts/verify/reel-proof gl --shutter 180 --reel`. From web run `ONLY=gl ART=../artifacts/verify/reel-proof node test/film-watch.mjs`. Repeat using gpu and a fresh directory. Omit RENDER for a small UI run.

| Local evidence under artifacts/verify | Observation |
| --- | --- |
| film200-reel-red, film201-clock, film214 | The old path rejected a seven-hour span. The native fixture now retimes four occurrences into 119 frames at 24000/1001. Both ignition records refer to the same event. The branch, undo, cadence, motion and shutter tests passed. |
| film203-ui, film205-ui, film214-controls, film216 | Undo first restored the wrong selection. The export layout check also caught an absent control in all seven viewports. After both fixes the original controls suite passed along with clipping checks at 320 × 568 and 667 × 375, exact trim, cue, save, reload, preview and touching the export settings. |
| film206-gl, film207-decode, film208-watch, film209-cuts.jpg | WebGL 2 Low, 10.07 s wall time, 150 pictures, 98,422,467 bytes of PNG archive. Maximum decoded mean absolute RGB error 3.58 out of 255. |
| film210-gpu, film211-decode, film212-watch, film213-cuts.jpg | WebGPU High, 12.08 s, 95,621,792 bytes of PNG archive. Maximum decoded mean absolute RGB error 3.59 out of 255, rounded up. |
| film204-staging.tsv, film204-link | Verified and shared 19 identical static assets in inactive package staging, saving 96,589,072 bytes. Both archive checks and all site indices passed. Do not edit staged files in place. |

The 960 × 540 fixture runs 6.25 s at 24 fps, 180° shutter, with a 5× preview. It visits ticks 114935–114965, 620630–620653, 626786–626828, then the junction again. Each renderer produced keyframes at 18, 36, 53, 64, 114 and 132. Decoded pictures and adjacent samples showed the junction camera change, suit close-up, pad, ignition and a clean return. All 36 repeated PNGs matched exactly within each renderer. The seven WAV files and sound manifests matched across renderers. Each had 300,000 stereo sample frames, repeated PCM matched, and the Opus mix was within one sample in the per-second comparison. Both fresh muted players decoded 150 pictures without drops and sought to 18 cut neighbours. These are local results. The wide yard lacks close ground detail and mechanical sound. The suit room remains an inferred setting. Cross-recording edits, clip-specific alternative lenses, speech, score, modest hardware and a native director remain open.

## Web-19 Reel

Source 2f09599877534090a5707e27c010fc1ad976bfb2. Use [port 4336](http://127.0.0.1:4336/flight.html?film=junction&preroll=3) for the isolated build. From the crew worktree, package with `python3 tools/package_web.py Sitara-Web-19-Reel` using a fresh name on reruns. Verify available space before extracting. The first 39,573,468-byte ZIP has SHA-256 `4e805bf4b78bf5aa2e3df74166c0328dd09c3a0bfdd919d233edcfb3d3f46f5e`. Only the source is on GitHub.

- film217 checked the 60 extracted site files. film218-package used the build index over HTTP with external requests blocked. Both players opened, inspected the vehicle, returned and boarded. film218-reel exercised the four-clip edit through the controls on both renderers. Output samples in film206-gl and film210-gpu were rendered on the development server before the final export entry point moved.
- From web run `BASE=http://127.0.0.1:4336 ART=../artifacts/verify/highlights-check node test/film-highlights.mjs`. It compares every first and last in-range pose with native replay, plus interior event and camera boundaries. film219-moments matched 26 boundaries in the ground cut on both renderers, 35 in the orbital cut on WebGL. The last WebGPU attempt initially timed out on Edit before playback. film222-window measured two settled animation frames separately from the unchanged 5.4 s input deadline. On the isolated retry the pose was ready in 7891 ms and stable in 7917 ms. Preview covered 35 boundaries at 10× in 4620 ms on a canvas of 855 × 481. Long frames remain, including a 600 ms gap on load. The orbital cut starts with a crew marker on a wide exterior and ends before recovery.
- film220-staging.tsv records 97,251,696 bytes of identical inactive stage files now shared with earlier builds. film221-archive.tsv preserves paths, sizes and hashes for 358,433,433 bytes saved on superseded decoder trials. Their movies, sound and inspection results stayed in place. Each image archive was decoded from the delta and compared with the original byte for byte twice. Keep the standalone film67 Low and film62 High archives. With a storage forecast, from artifacts/verify restore a copy using `zstd -d -M256MB --patch-from=film67/gl-frames.zip film55/gl-frames.zip.zst -o film55/gl-frames.zip`. Use the same reference for film58, film60 and film65. For film56 use `zstd -d -M256MB --patch-from=film62/gpu-frames.zip film56/gpu-frames.zip.zst -o film56/gpu-frames.zip`. Check SHA-256 against column five before use. Keep new runs in fresh directories.

film223-both repeated both WebGPU routes in the same browser. Ground settled in 1508 ms, played through 26 boundaries in 4889 ms and forecast 560 frames at 24 fps. Orbit settled in 7958 ms, played through 35 boundaries in 4215 ms and forecast 710 frames. The maximum recorded frame gap across the page lifetime was 617 ms. The initial click timeout did not reproduce. These checks do not establish target frame rates or the cause of the timeout.

## Alternate angles

In the [development editor](http://127.0.0.1:4185/flight.html?film=launch), set Camera A to **Crew seat**. Choose **Shots → Use three-shot launch**. Open **Edit → Build a reel**. Set in 1195, out 1220 and choose **Pad wide** in Camera. Add a clip, change Camera to Camera A and add a second clip. For the next pair set in 1293, out 1323. Use **Range follow**, then **Looking back**. Choose Play reel, then Export reel. The second pass shows the same ignition on the cabin instruments. The last pair revisits the same stretch of ascent. Choosing **Follow camera cuts** restores the timeline for that occurrence. A clip pins a track, so changing that track's keys affects every clip using it. Duplicate the camera for a different move.

Use Cue to check a mount. A mount can be unavailable outside its phase. Preview stops and reports a substitute view. Rendering refuses a missing mount. A pinned camera stays selected across a nominal cut and protects the track from deletion. The listener follows it unless the cabin or range microphone is locked. Highlights now include a real stern handoff when recorded. A take loaded with the crew seated at tick zero offers the instrument view for the first highlight. This does not depict a seated face.

### Evidence on 29 December

- film224-angle-red first dropped the selected camera. film225–226 cover clip validation, deletion, source cut crossing, event timing, shutter and variants. film227 corrected the test's invalid-range assumption for a shot starting at zero. A single tick is valid input.
- Use the [reel commands](#reel-evidence) with **ANGLES=1** and change the independent decoder from `--reel` to `--angles`. film234-angle (WebGL 2 Low) and film236-angle (WebGPU High) each produced 132 clean 960 × 540 frames at 24 fps, 180° shutter and 264,000 stereo sample frames. The clocks reported 7.38 and 8.16 s including the status check. The independent VP8 and Opus decode found three cuts at 30, 60 and 96. On both renderers the pier microphone first received ignition 27,390 samples into its clip. Rotating the pier into pad coordinates and solving with the original wind and sound speed gave 27,389.37. Both fresh players decoded all pictures without drops. film235-cuts.jpg and film237-cuts.jpg show the pad, instruments, tracking lens and aft view at cuts. The cabin panel illuminates on ignition, and the distant camera holds through nominal tick 1300.
- film238-moments, reel and controls passed the 26 ground and 38 orbital boundaries on both backends, the original reel and the seven viewports. The orbital edit includes ten clips, ending with stern handoff. At 10× preview the ground edit took 17.71 s on WebGL and 4.97 s on WebGPU. WebGL had a 7.716 s frame gap. The orbital edit took 5.98 s and 4.84 s. Preview throughput remains open. film239-launch passed an ordinary single-range render and replay, 140 frames and 280,000 samples.

### Movie encoder check

film228-angle and film229-decode reproduced a three-sample correlation offset in one second of the cabin cut. Keep the two-sample limit. film231-modes reproduced that result through the independent FFmpeg libopus path at 192–480 kb/s. The [reference Opus encoder](https://github.com/xiph/opus/blob/v1.5.2/src/opus_encoder.c#L1721) applies a DC blocker. The response is an implementation detail. [WebCodecs Opus registration](https://www.w3.org/TR/webcodecs-opus-codec-registration/) does not specify that corner for all encoders.

film232-eq reduced the maximum measured lag to zero with a 0.5 Hz pole. The offline movie worker now uses an isolated encoder and decoder to measure the effective filter with two test frequencies, without playback. No diagnostic samples enter the movie. A matched response enables bounded phase compensation only for the WebM input. An unavailable or different probe leaves it unchanged. Neither timestamps nor WAVs move. From web run `node test/film-opus.mjs` against the development server. film233-opus measured 2.996 and 2.983 Hz before compensation, 0.496 and 0.486 Hz after. Chunk continuity, zero channel and bounds passed. All 132 PNGs and seven WAVs in film234 matched film228. The corrected movies and the single-range regression measured zero sample offset in all six windows and minimum correlation above 0.9994. Other browser codecs remain unverified.

## Crew in the window

[Open five seconds before observation](http://127.0.0.1:4185/flight.html?film=window&preroll=5). Select **Play**. The camera holds one face against the starboard port, then cuts to the observer's actual +X sightline 12 simulation ticks before the Earth observation marker. Use **Camera → Mount** for **Crew wide**, the three portraits and the two side profiles. **Crew seat** retains the panel view and hides the selected helmet, torso and arms. A newly suggested **Strapped in** clip in a flight starting with crew aboard uses a wide crew shot unless a suitable seat or crew shot already exists. Imported cuts, projects and saved flights keep their original camera choices.

The pilot now supplies immutable body-frame attachments through `SI_COUCHES` on a read. Each frame uses body attitude and centre of mass from the pilot. At extraction the live inertial rig takes over for all three people. This is separate from the save, command history and telemetry. Blink, breathing and finger animation use mission time. The analytical visor reflections use two cabin strips, the display plane and spacecraft attitude. [Geometry, reference photographs and the held-out views](../research/cabin.md) explain what remains estimated.

### Verification on 29 December

Run from the crew worktree with the prepared development data. Logs and local-only images below are in `artifacts/verify`. For browser commands use the web directory and set `ART` to an unused directory. Checks were headless and muted.

- Rebuild both pilots with `cmake --build build/native --target pilot` and the equivalent Emscripten build in `build/wasm`. Run `python3 tests/cabin_actors.py build/native/pilot` and repeat with `build/wasm/pilot.mjs`. The initial missing section failed in cabin01. Both cabin02 runs verified unchanged saves and flight, 36 poses and both mesh levels against the live handover, with a 1 µm limit on transformed vertex disagreement. These checks establish continuity within the model.
- Rebuild the assembly with Blender 5.1.2 and `blender/assembly.py`. Run `tests/cabin.py`, `tests/asset.py`, `tools/compare_cabin.py` and Blender's `blender/sweep_cabin.py` on that folder. See cabin08 and cabin10. The new vehicle meshes, assembly metadata and pilot pair replaced the previously verified development copies. The pad and gauge hashes were unchanged. Updated the source index and ran `python3 tools/check_kit.py`.
- Web-19 baseline cabin03, first occupied interior cabin04–05, composition change cabin09, hardware revision cabin11. Compare `cabin14-tier.jpg` for the matched Low / High proofs. The original left and right pan filenames describe input direction, not measured spacecraft axes.
- `node_modules/.bin/tsc --noEmit`, `node --experimental-strip-types test/film-cabin.mjs` and again with `SCENE=window`. Cabin13 and cabin14 passed Low WebGL 2 and High WebGPU. Position and orientation were checked independently against native attachments. The editor showed 30 visible joints from the pilot's seat and 36 from outside that helmet. Saved, reopened and crossed the 1219 → 1220 cut in reverse. The profile at 234379 and straight window at 234439 came from the same flight. Cabin12 first failed with a panel instead of a crew shot, then cabin13 passed `test/film-reel-data.mjs`.
- `SCENE=window node --experimental-strip-types test/film-highlights.mjs` now compares the *full native state* at every tested boundary. Cabin14 recorded 39 on each backend, including 234370, 234427 and 234439. Preview at 10× took 11.55 s Low and 13.81 s High. The preview forecast was 838 frames at 24 fps. This was a preview test, not a video export.
- Full-page frame gaps reached 5.317 and 8.266 seconds. A second run with `TRACE=1` in cabin15 used Chromium CPU samples and did not reproduce the longest gaps. The first crew view took 745 ms Low and 441 ms High on that run. Shader linking occupied about 391 ms of the first Low delay. Sampling measures synchronous work and browser waits. It does not measure GPU time. Still investigate the larger intermittent delays, excessive orange fill at ignition, portrait detail and egress transitions. The UE client has not yet been tested with the installed rig.
- `SCENE=window node --experimental-strip-types test/film-link.mjs` under the same setup, cabin16. Fresh Low and High reopened the 5 s preroll at tick 234339 in 8.49 and 8.19 seconds, matched the native record, then played from the profile through the Earth observation and paused on the +X camera. Compare `cabin16-pair.jpg`.

## Window light

A sealed-cabin lens now excludes exterior plume lamps and the unrestricted scene sun. The powered displays, cabin lamps and two inward sources remain. Each port starts admitting light as the actual escape skirt moves past its opening. The side receiving the illuminated Earth picks up blue spill when indirect light is enabled. [Assumptions and clearances](../research/cabin.md#illumination-at-release) include the ESA comparison and scope of the aperture model. The film resume revision changed to 3 to prevent old cached frames from entering a new cabin export.

- Cabin17 checked the refreshed main and crew pilots, both native and WebAssembly. The main build passed `python3 tools/web_inputs.py` on 41 prepared files. The prior standalone Web-19 still uses its original files.
- Run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/NEW node --experimental-strip-types test/film-cabin-light.mjs` in web. From the crew root, run `python3 tests/cabin_light.py artifacts/verify/NEW`. The same camera across the countdown, ignition, shroud separation and reverse seek isolates exterior energy reaching the cabin. The original WebGL liner changed by 100.05 red, 40.92 green and 11.19 blue levels out of 255 in a single tick. After the change the mean absolute change in both crops was zero on both tiers at ignition. One second later each channel differed from the pre-ignition wall by less than 0.013. The first reverse and exterior camera samples preserved the simulated lamp signal. See cabin19-before, cabin19-red, cabin20, cabin20-pixels and cabin20-compare.jpg.
- A first independent check used literal backslash-n delimiters and failed to address the native pilot. Cabin21b-edges used line breaks and confirmed the partially uncovered frame at tick 4635 against an independent projection within 0.001 of aperture height on both tiers. The side ports remained dark at the shroud release itself. Clear at 4640. Exterior components seen through the ports still need directional lighting separate from the cabin.
- Cabin22-link ran the five-second orbital lead-in and reported the same positive starboard and zero port fill on both tiers. See cabin22-look.jpg. Cabin22-reel passed 39 boundaries on each at 10× preview, in 6.354 s Low and 5.447 s High. The largest observed page gaps were 950 and 633 ms. The worst run remains in cabin14. These results vary with shader compilation.
- Cabin23 passed TypeScript and the camera save, cut and reverse path again. The separate regular game check in `test/cabin-cut-cost.mjs` switched between tracking and pilot seat six times on each backend at tick 1306, keeping state unchanged. The first Low selection plus draw took 1,726 ms. The first High selection plus draw took 91 ms but screenshot readback took another 3,448 ms. This is neither steady-state FPS nor a GPU timer. Keep first-use latency open.

## Flight to orbit

[**Play the 23-second flight**](http://127.0.0.1:4185/flight.html?film=window&reel=flight) · [Low](http://127.0.0.1:4185/flight.html?film=window&reel=flight&backend=gl&quality=low) · [Shorter launch](http://127.0.0.1:4185/flight.html?film=launch&reel=flight). Choose **Play reel**. The range lens holds long enough for the roar to arrive. Cut inside, watch the boosters separate and look out with the starboard crew member. Choose **Edit → Build a reel**, select a clip and **Cue** to change its keys. Restart from main with `npm --prefix .local/crew-loop/web run dev -- --port 4185`.

Use **Edit → Build a reel → Add flight to orbit** on a new full rehearsal. On a shorter recording choose **Add launch film**. Save as a film project to keep it. Undo removes the whole addition. Each clip uses its own two-key camera. You can trim, rename, reassign, reorder, repeat or remove shots. This preserves the original cameras, cuts, speed track, microphone choice and flight. Later shots appear only when their events and both trim points exist. Pre-existing film speed changes affect the duration. A fixed listener stays fixed.

For the default seat-to-orbit rehearsal at 20 ticks/s and normal speed, the proposed running order is

| Cut | In / out exclusive | Lens at 36 mm gate | Suggested move |
| --- | --- | --- | --- |
| 0.00 s | 1168 / 1348 | 444 → 388 mm | Track from the optical pier, hold past sound arrival |
| 9.00 s | 1348 / 1402 | 16 → 18 mm | Push in on all three couches |
| 11.70 s | 3902 / 3974 | 16 → 14 mm | Look aft as boosters depart |
| 15.30 s | 234353 / 234427 | 23 → 19 mm | Widen from the crew member to the window |
| 19.00 s | 234427 / 234507 | 20 → 30 mm | Follow the starboard sightline over Earth |

The framing, grade offsets and edit are directorial choices. Arrival is solved using the simulated pier, pad wind and sound speed. The first frame precedes ignition and has no emitted path. At ignition, the separate vector calculation in `test/film-short.mjs` matched 5.220612 s. The nominal delay fits before the cabin cut. This test checked the pose and path. Decoded sound and actual movie cadence require a separate export.

Verification under `artifacts/verify` in the director checkout, with quiet hours inactive and isolated muted Chrome

- `short01-red` lacked the proposal. `cd web && node --experimental-strip-types test/film-reel-data.mjs` passed in short02-reel, including a native rollout with a shifted ignition epoch. The first test checked sound before ignition, then selected an unavailable 4× preview option. Corrected the test to check both pre-emission and ignition and use 5×.
- `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/<fresh> node --experimental-strip-types test/film-short.mjs` passed both renderers in short06. Reviewed the ten ends of each edit in short06-high.jpg and the Low shots. Tested undo, manual addition, cue, source recording, save, reload and playback across each clip and marker. The probe sampled 254 and 261 distinct presentations at 5×. The preview can step over non-event ticks.
- short07-red proved that the focused Play control could be below the fold at 960 × 540. The centre now scrolls independently. short08 passed TypeScript and `SCENE=launch ONLY=gl RATE=1` with Play visible at 960 × 540, 390 × 780 and 320 × 568. Reviewed short08-wide.jpg and short08-tiny.jpg. Low took 15.966 s from first to last observed pose for the 15.3 s edit. The cabin transition spanned 482 ms.
- short09 with `FRESH=1` selected Play without first cueing any clip. WebGL 2 Low presented 453 distinct ticks over 24.150 s. WebGPU High presented 458 over 23.824 s. All ten endpoints, ignition, booster release and the window observation were presented in order. The longest observed jumps were 517 ms on the Low cabin cut and 385 ms on the High orbital jump. These are wall times between sampled poses on this Mac, including browser work and polling, not display refresh measurements. Preview fluidity, independent low-end hardware and decoded full-film delivery remain open.

## Direct WebM

From an open reel select **Export reel → WebM only · less storage**. Choose the frame size, rate and shutter. Press **Render movie** and then **Watch** or **Save movie**. The preview volume setting does not mute the export. Save the movie before clearing the render cache. This output starts over after cancellation. For a resumable frame sequence, project file and all seven WAVs use **WebM movie + PNGs + WAVs**. For audio alone use **WAV mix + separate tracks**.

The encoder requests one image at a time after mixing the stereo master. The player transfers an ImageBitmap from the offline canvas. It uses the same shutter integrator, grade, cut boundaries and rational clock as the numbered frames. VP8 conversion and Opus timing are shared. A new cluster starts on a shot change or after roughly a second. The movie worker rejects reordered or dropped pictures. The estimate includes the PCM master, compressed packet spool, movie and downloaded copy, index, project and margin. Variable bitrate and browser storage accounting still apply. There is no archive of intermediate PNGs in this mode.

Checks in the local director checkout, isolated muted Chrome 159.0.8154.113 on this Mac. For browser commands start in web and set `BASE=http://127.0.0.1:4185` and `ART=../artifacts/verify/<new>`. All evidence names below are in artifacts/verify. Use an unused destination each time.

- compact01-red rejected the first forecast. compact02 passed `node --experimental-strip-types test/film-cadence.mjs` for the video allowance, eight rates, event accounting, ZIP64 and undo. TypeScript passed again after UI integration. A 23 s 540p20 job now forecasts 171 MB including download.
- `ONLY=gl STOP=1 COMPARE=1 node --experimental-strip-types test/film-direct.mjs` made compact05. The 27-frame Low direct and archive movies matched byte for byte after cancelling a direct render. Checked a fractional-rate 53-picture, five-shot cut with `ONLY=gpu SCENE=window COMPARE=1 ARCHIVES=1 FPS=24000/1001`. In compact06, the last four compressed pictures differed. All audio packets matched and the highest per-picture mean absolute decoded RGB difference between the two movies was 0.327 on an 8-bit scale. The cause remains open. Repeating with `PIXELS=1` in compact07 compared uncompressed canvas hashes against every PNG before decoding. All 53 raw pictures and the two movie files matched exactly. Both archive runs had identical raw images. Decoded mean absolute error against source was at most 3.20, and audio lag at most one sample. This is evidence for those takes only.
- For full shots run `FULL=1 SOUND=1 ONLY=gpu RES=1280x720 FPS=24/1 SHUTTER=180 node --experimental-strip-types test/film-direct.mjs` or `FULL=1 SOUND=1 ONLY=gl node --experimental-strip-types test/film-direct.mjs`. From the checkout run `python3 tools/check_direct_movie.py artifacts/verify/<new> gpu` or substitute gl. Replay in a fresh process with `ONLY=gpu node test/film-watch.mjs` in web using the same ART, or set ONLY=gl. The external check seeks the saved command stream in the native pilot. Require identical saves and use the weather at ignition.

| Full 23 s take | Elapsed in renderer | File size | Pictures | Cut pictures | Max PTS error |
| --- | --- | ---: | ---: | --- | ---: |
| compact08/gpu.webm · 1280 × 720 High, 24 fps, 180° | 22.2 s | 13,721,371 B | 552 | 216, 281, 368, 456 | 0.034 ms |
| compact12/gl.webm · 960 × 540 Low, 20 fps, instant | 7.0 s | 5,984,278 B | 460 | 180, 234, 306, 380 | 0 ms |

Each fresh muted Chrome player reported zero dropped pictures and completed 12 non-linear seeks. See compact08-stills.jpg and compact10-watched.jpg for the High checks. Each movie decoded to 1,104,000 stereo sample pairs. Both WAV exports were byte-identical across all seven corresponding tracks. Vent and radio were silent in these selected intervals. The correlation check against the master measured zero lag in the non-silent windows, minimum 0.99940. The original check incorrectly used the weather at the editor playhead in orbit. compact09 recorded the live mix packets with `POSES=1 FULL=1 SCENE=launch ONLY=gl`. They confirmed 5.22061195 s. compact10 and 12 decoded again using each actual mission at ignition. First engine sample 327390, independent solution 327389.3737. These tests were muted. They do not establish the perceptual quality of the mix.

`node test/film-stop.mjs` in compact11-stop passed unsupported direct and bundled video, a mocked 1 MiB quota, numbered image fallback, cancellation after two pictures, and reuse to finish 15. compact13-red exposed a 52,774-byte partial WebM on cancellation. compact14 passed `FAIL=1 STOP=12 COMPARE=1 node --experimental-strip-types test/film-direct.mjs` on both renderers. An injected readback error after a cut and a separate stop at picture 12 left no private render files. Retrying produced byte-identical movies via the two paths on each tier. No device loss, physical disk exhaustion, other browsers or PC was exercised here.

## Screen the edit

**Play reel** opens a clean presentation when **Hide editor** is checked. The [full short](http://127.0.0.1:4185/flight.html?film=window&reel=flight) and [launch](http://127.0.0.1:4185/flight.html?film=launch&reel=flight&quality=low&backend=gl) links start with this option checked. In an ordinary reel choose the option yourself. Press **H** in the editor or the corners button by **Zoom in** to inspect the current frame without controls. **Space** plays a paused frame. Tap the picture, click, press **H** or press **Escape** to pause and return. Playback finishes back in the editor. The view fills the browser viewport at the film gate aspect. It keeps system and browser window controls untouched.

`node --experimental-strip-types test/film-clean.mjs` in web uses the same BASE and ART settings as [direct WebM](#direct-webm). clean01-red lacked the checkbox. clean02 passed TypeScript and Low, but visual review found the Events label cropped at 320 px. Adjusted spacing. clean03 passed both tiers. Reviewed clean03-tiny.jpg, clean03-desk.jpg, clean04-tiny.jpg and clean04-demo.jpg. The scripted checks require hidden guides, the same state, camera, events, time and film on return, keyboard focus, touch, editor playback without screening, and automatic exit. clean03-controls passed `test/film-controls.mjs` on seven viewport sizes including 667 × 375 and 320 × 568. The phone sizes and touch events were emulated on a Mac.

clean04 ran `FRESH=1 node --experimental-strip-types test/film-short.mjs` at normal speed, with all ten clip endpoints and the three event markers on both backends. Low presented 454 distinct ticks in 24.135 s, High 458 in 23.814 s. clean05 repeated each screening with `REPEAT=1 TRACE=1`. From Play to first observed picture, cold / repeat, Low took 699 / 679 ms and High took 368 / 389 ms. The four cut gaps in ms were 506, 275, 423, 48 on first Low playback and 278, 228, 422, 49 on repeat. On High they were 343, 152, 383, 49 and 167, 144, 378, 51. These include the nominal 50 ms source interval. The sampled Low stacks attribute 238 ms on the first cabin cut and 144 ms on the repeat to WebGL compilation status queries. Longer orbit seeks need separate investigation. See clean05/*-cost.json. JavaScript heap snapshots include instrumentation and omit native and graphics allocations.

## Prepare the camera views

Choose **Play reel** with **Hide editor** checked. While the progress bar is on screen, **Esc** or a tap cancels and returns to the same edit. Preparing a shot uses the actual pilot cursor and the lens at that tick, with a hidden canvas and silent listener. The play clock starts with the first visible view. Repeat the same plan to skip the pass, or uncheck **Hide editor** for immediate editor playback.

- Visit up to twelve distinct combinations of tick and camera. Prefer clip starts, then changes on the active cut list, the first moving picture after a few hardware events, and last included ticks. An explicit angle pins its own lens. Later shots can still pay a compilation or replay cost on a longer reel.
- Reuse up to six sets of visible scene lights and one overflow scene. Keep one shared graph of assets. For comparison add `&lightsets=0` to the director link. Ordinary flight continues to render its own scene.
- The read-only replay cursor keeps up to twelve snapshots after substantial seeks. A backward jump selects the latest usable state across both the recording and its own visits. This changes no command, save, live checkpoint limit or sibling replay.

### Verification on 29 December

Use the same browser, paths and test invocation as [Screen the edit](#screen-the-edit). Run from the director checkout with distinct ART directories under artifacts/verify.

1. clean07 captured the ten ends and ten additional event or neighbouring views per tier with `STILLS=1 KEEP=1 FRAMES_ONLY=1 node --experimental-strip-types test/film-short.mjs`. clean09 compared the lighting change. clean19 used `STILLS=1 FRAMES_ONLY=1 MATCH=../artifacts/verify/clean07` after the cursor change. All 40 pilot state hashes, camera IDs and positions, ticks and listener vectors matched on both runs. All 40 PNGs matched in clean09. In clean19 a single High PNG differed at 1348. The editor JPEG at that tick was byte-identical in clean07, 09, 19 and 20, but clean19 retained only the PNG hash so its pixel difference is unknown. clean20 repeated all 20 WebGPU comparisons with KEEP and each matched clean07. The still comparison uses editor seeks.
2. clean12-red failed the native test for a retained distant position. clean13 rebuilt replay and pilot, then ran `ctest --test-dir build/native --output-on-failure --parallel 1 -R '^(replay|replay_api|preparation|pilot|soundpath|control|cabin_systems)$'`. Seven passed including 24 interleaved positions, eviction, a failed sibling and scheduled input. clean14 rebuilt the Wasm pilot and checked 41 inputs with `python3 tools/web_inputs.py`. clean16-red lacked the plan module. clean16-reel passed `test/film-reel-data.mjs` for repeated intervals, cut and pinned cameras, boundaries and immutable edits. clean17-ts passed TypeScript.
3. clean10 and clean15 isolated the cost of returning to the first orbit with `FRESH=1 REPEAT=1 RATE=5 RSS=1 TRACE=1`. The repeat cut went from 317 ms to 17 ms on Low and 317 ms to 15 ms on High. First plays in clean15 still spent up to 349 and 318 ms across a cut. With the initial pass in clean18, Play to first observed tick took 1371 and 1174 ms. First cuts took 17/17/16/16 and 16/15/19/17 ms. One repeat advance on High took 89 ms **within** the first clip. Accelerated sampling skips preview ticks.
4. clean21 ran `test/film-clean.mjs` on both backends. Cancelling during preparation returned the exact state, event list, camera eye, presented tick and film. Confirmed touch return, keyboard playback and clean views. Reviewed clean23-look.jpg and clean23-review.jpg.
5. clean22 ran `FRESH=1 REPEAT=1 RSS=1 PRIMED=1 node --experimental-strip-types test/film-short.mjs` on this M4 Max in headless muted Chrome. Each screening presented 460 distinct simulation ticks with all three event markers and ten endpoints. The test rejects a cut gap of 100 ms or longer. Times below are from the player's button to first observed tick and between distinct ticks in JavaScript. The 20 Hz pilot clock is distinct from the display refresh rate. No low-end hardware or physical sound measurement here.

| Preview | Start ms | Four cut gaps ms | First to last s | p95 / max ms | Peak KiB |
| --- | ---: | --- | ---: | --- | ---: |
| WebGL 2 Low | 1402 | 50 / 51 / 50 / 50 | 23.049 | 51 / 67 | 1,509,072 |
| Low repeat | 354 | 50 / 50 / 50 / 50 | 23.054 | 51 / 69 | 1,529,664 |
| WebGPU High | 1085 | 51 / 50 / 50 / 51 | 23.067 | 51 / 83 | 2,024,400 |
| High repeat | 168 | 50 / 49 / 51 / 50 | 23.055 | 51 / 72 | 2,102,560 |

Peak is the largest sampled sum of Chrome process RSS at 180 ms intervals through that pass on each tier. Includes browser overhead and possible double counting of shared pages, misses short spikes. At most five retained lighting sets and zero overflow frames here. The initial pause and memory cost are a trade for smoother cuts. This is a developer preview test. Keep the packaged benchmark and actual low-end tests open.

**High repeat check.** clean24 added `ONLY=gpu STILLS=1 FRAMES_ONLY=1 KEEP=1 MATCH=../artifacts/verify/clean07 RECUT=12`. All twelve range-to-cabin repeats at tick 1348 matched. The strict run then failed at tick 3973. Comparing the retained 946 × 532 RGB images with NumPy gave 57 changed pixels, maximum absolute channel delta 6/255 and mean absolute delta 0.0001033 code values. No differences in state or listener. clean25 with `&lightsets=0` and clean26 with the new path both repeated all twenty original High files exactly. No root cause isolated. Keep bitwise WebGPU repeatability open and retain the exact comparison. Use KEEP for future mismatches.

## Web-20 Window

The local package combines the new cabin, editable short, direct WebM, hidden editor and prepared cuts. Run `python3 serve_web.py --film` or `python3 serve_web.py --film --low` in the extracted directory. The **Direct a Film** launchers use the same options. Wait for the simulation to prepare and choose **Play reel**. Press **Esc** to stop. Keep the same port across launches for local projects or download a portable project file. This is a fictional rehearsal. The orbital window looks at the actual simulated first daylight observation, around 7.4965° N, 50.1690° E, outside India.

**Build on 29 December.** In the director checkout, `python3 tools/package_web.py Sitara-Web-20-Window` after the native and Wasm rebuild at 313034a and the launcher changes in this checkpoint. See `artifacts/package/Sitara-Web-20-Window.zip`. Size 39,680,746 bytes. SHA-256 `25bc3e3c8161da404c94de4b68a9907d549a8557e22f8f7b2841aa39e684b720`. No archive is in Git. The two prepared pilot binaries from main and the director checkout have identical SHA-256 beginning 8fff7d96. The existing large JS chunk warning remains.

```sh
D=artifacts/verify/launch20-04
P=Sitara-Web-20-Window
unzip -nq "artifacts/package/$P.zip" -d "$D"
python3 "$D/$P/serve_web.py" --verify-only
"$D/$P/Direct a Film.command" --no-open --port 4337
```

**Checks.** In `artifacts/verify`, unless noted. launch20-01-red lacked the film route. launch20-02 in main rebuilt and tested the pilot. launch20-03 passed `python3 tests/browser_package.py`. launch20-04 verified 60 site files. Exercised the regular Mac film command and the Low film command with `--verify-only`. Windows command files were read but untested. For browser tests use `BASE=http://127.0.0.1:4337`, `ART=../artifacts/verify/<run>` in web and `node --experimental-strip-types test/<name>.mjs`. Fresh headless, muted Chrome on M4 Max.

- launch20-05-package with `INDEX=../artifacts/verify/launch20-04/Sitara-Web-20-Window/build-info.json` checked the served assets first. The offline route to Explore, return and boarding worked on both tiers. Begin visible in 369 ms Low, 427 ms High.
- launch20-06-screen used `FRESH=1 PRIMED=1 RSS=1` and film-short. Low and High presented all 460 ticks, first-to-last 23.050 and 23.065 s. Play to first observed tick 3553 and 1055 ms. Four gaps 51/49/50/48 and 50/51/51/50 ms. Distinct tick p95 52 and 52 ms, maxima 68 and 82. Chrome sampled peaks 1,455,888 and 1,942,496 KiB under the [same caveats](#prepare-the-camera-views). launch20-07-clean passed film-clean including cancellation and touch.
- launch20-08-video used `ONLY=gl FULL=1 SOUND=1` and film-direct. 960 × 540, 20 fps, instant shutter. Rendered in 6.4 s, 6,015,193 bytes. In the checkout `python3 tools/check_direct_movie.py artifacts/verify/launch20-08-video gl` found all 460 pictures on time, keyframes at 180, 234, 306 and 380 and all 1,104,000 stereo samples. Minimum per-second correlation 0.99940 with zero measured sample lag. First engine sample 327390, prediction 327389.3737. Seven WAVs, vent and radio silent. In web, film-watch with the same ART and ONLY played to 23 s with zero drops and 12 non-linear seeks under VP8 software decode. Inspected both sides of each cut in launch20-08-watched.jpg.
- Repeat the paired commands from [browser week](browser-week.md) with the extracted site/pilot.mjs, build/native/pilot and output `artifacts/verify/pair20`. Nominal, early return and escape ended in recovery at ticks 5146158, 283650 and 93714 with 381, 154 and 119 events respectively. Native and Wasm matched including fresh restorations. Both passed phase and yard starts. The 44-state yard comparison matched byte for byte. 125 preparation samples, 115 van poses and occupants passed.

- launch20-09-starts, return and escape (test names after the prefix) used `REF=../artifacts/verify/pair20/starts/native SAVED=../artifacts/verify/pair20/early/native/orbit.sitara`, `FLIGHT=../artifacts/verify/pair20/flight/native` and `REF=../artifacts/verify/pair20/abort/native/flight.json` respectively. Confirmed all eight choices on High and selected cases on Low, touch and small screens. The return and escape exercises reached their recorded recoveries. Inspected launch20-10-sea.jpg and launch20-13-abort.jpg. Contrast around the swimmer on a dark sea is low and needs review. Wider ground and replay checks follow.

The Web-20 checks continued on the same extraction. launch20-09-ground used `REF=../artifacts/verify/pair20/ground/native SCENE=../artifacts/verify/pair20/native-scene.json` with ground.mjs. Both desktop tiers and small touch layouts passed the visible controls. Inspected launch20-15-yard.jpg. launch20-09-replay-live paused at tick 53, restored the live hold at 340 and returned to the prior seat. Source 3a9fd30 was verified on main and feature/film-director, and the annotated tag `playable-m6-web-20-window` peeled to that same commit remotely. The packaged site is local only.

## India from orbit

[Seven shots](http://127.0.0.1:4185/flight.html?film=india&reel=flight) · [Low](http://127.0.0.1:4185/flight.html?film=india&reel=flight&quality=low&backend=gl) · [Start over India](http://127.0.0.1:4185/flight.html?film=india) · [Return at night](http://127.0.0.1:4185/flight.html?film=longpass) · [Keep the original five](http://127.0.0.1:4185/flight.html?film=window&reel=flight)

- From the active checkout run `npm --prefix web run dev -- --port 4185`. Leave **Hide editor** checked in the reel. Press **Play reel** to see the flight at normal speed. Tap or press **Esc** to pause. **Save** preserves the setting with the edit. Untick it for an immediate, visible editor preview. This can stall on a first shader compile or a long seek.
- In a full rehearsal choose **Edit → Build a reel → Include two India passes → Add flight to India**. Each shot has its own trims, camera and two editable keys. Undo removes the new cameras as well. You can choose from all complete Sriharikota contacts under **Start with**. Those are time ranges. Select a suitable camera for the angle.
- In **Scenes** choose **India · first pass** or **India · long pass**. In **Camera** choose **Virtual orbital camera → Surface coordinates**. Enter geographic degrees, east and north positive. Use **Level horizon** for a limb or leave it off to orient the top of the frame toward local north at the target. Pan, tilt, roll and focal length remain available. The readout uses the target vector before these angular offsets. **Below horizon** indicates an occluded point. The editor can still track the point through rise and set.
- The virtual viewpoint is 75 m radially below the vehicle origin, available from 50 km altitude. Earth uses the pilot sphere, the mission rotation and the current solar direction. The camera has no physical spacecraft hardware. Horizon lock uses local north at nadir. A move exactly through nadir can flip orientation, so use north-up for that shot. Two keys interpolate across the shorter longitude interval, including the date line.
- The original recording, attitude, station telemetry, observation and mission clock stay intact. For the nominal rehearsal the first suitable complete contact between module release and observation centres on 124917. Use [124847, 124987) after booster separation. The crew turn and the window still cover [234353, 234507). The longest suitable contact after observation is centred on 1192937. Close with [1192867, 1193007). Each extra shot is seven seconds. No lighting is forced. Other recordings can have different times and lighting. Missing or truncated contacts never create an event. See [orientation and held-out images](../research/earth.md#two-indian-passes--29-december-2026).

### Evidence in artifacts/verify

Use `cd web` then `node --experimental-strip-types test/NAME.mjs` with `BASE=http://127.0.0.1:4185` and a fresh `ART=../artifacts/verify/NAME` for each run. Run Python from the checkout root.

1. shore05-red and shore13-red failed without the two selections. shore14-data and shore21-0 passed **film-india-data** against a new 5,146,158-tick native run. The 25 completed contacts, missing records, return seek, camera round trip, date line, old edit and both added shots were checked. shore19-red exposed an unchecked screening flag. shore21 rejected a string and round-tripped either Boolean. shore21-1 passed the original film-reel-data test. shore21-5 passed **film-scenes** on Low including both virtual frames against the native pilot, the +X observation, cancellation, saved return and rejected import.
2. shore08 to shore11 identified the longitude wrap, grazing pass and regional light edge. shore15 used `COMPARE=1` with **film-india**. Both renderers agreed with the independent sightline, solar elevation, horizon, measured slant range and unchanged state after reseeking. See shore15-gpu.jpg and shore15-gl.jpg. `python3 tests/film_india.py artifacts/verify/shore15` checked the captured pixels against projected geographic controls in shore18-eci.log.
3. shore16 used **film-short**. Reopening with the editor visible skipped preparation and took up to 950 ms crossing to the last scene. shore17 used `FRESH=1 SCENE=india PRIMED=1 RSS=1`. In muted Chromium both tiers presented 740 distinct ticks. Low startup 2.52 s, cuts 49–51 ms. High startup 2.12 s, cuts 50–52 ms. Actual first-to-last presentation intervals 37.083 and 36.996 s. These are local observations. The sum of sampled process RSS includes shared memory. It reached 1,509,008 and 2,069,904 KiB respectively. No inference about a discrete low-end machine.
4. shore17-restore verified the edits, keys, clips, microphone and state after re-opening. At 5×, High replay showed a long first-frame delay of 5,292 ms despite fast cuts. shore23-red catches this. The launch camera could draw on the previous orbit during a resize. Defer that redraw until cueing finishes. shore21-3 reopened the clean seven-shot film on both renderers with the stored setting and shore21-4 reopened the five-shot version with the editor visible.
5. shore21-2 used `ONLY=gl SCENE=india FULL=1 SOUND=1 PIXELS=1` with **film-direct**. `python3 tools/check_direct_movie.py artifacts/verify/shore21-2 gl` independently decoded 740 VP8 frames at 960 × 540 and 20 fps, with keyframes at cuts 180, 234, 306, 446, 520 and 600. Inspected shore22-cuts.jpg. The seven separate WAV files include the mix. The 1,776,000 stereo sample frames at 48 kHz matched Opus duration, minimum per-window correlation 0.99940, zero measured lag. First engine sample 327390 against 327389.37 calculated from the replayed weather. Both virtual orbital segments had digital silence. Vent and radio were silent throughout this edit. No headroom or speaker calibration is implied.
6. shore25 used `SCENE=india PRIMED=1 RATE=5 FRESH=1 REPEAT=1 TRACE=1` and `ART=../artifacts/verify/shore25 node test/film-screen-budget.mjs gl gpu`. The lighting sets stayed within six for first and repeat plays. The worst in-play interval across all four was 34.2 ms at 5×. The second run began in 64 ms on Low and 63 ms on High. The test checks a 100 ms ceiling at each cut, a 200 ms ceiling anywhere else and zero overflow frames for this edit. Accelerated playback intentionally skips intermediate ticks. Test repeated normal-speed playback separately.
7. With the editor closed, `ART=../artifacts/verify/shore21-2 ONLY=gl node --experimental-strip-types test/film-watch.mjs` ran in a fresh muted browser with zero dropped frames, all 37 seconds played and 18 seeks around six cuts. See shore25-watch.log and shore21-2/gl-watch.json. TypeScript and the kit passed with 356 indexed sources. Storage counted 98.684 GB including Unreal, 36.29 GB free.

### India over the regional maps

[Data sources, atlas boundaries, regional and global tests](../research/earth.md#flight-rendering-checks). Run `FRESH=1 PRIMED=1 RSS=1 REPEAT=1 SCENE=india node --experimental-strip-types test/film-short.mjs` from web. shore51 on 4185 presented all 740 timeline ticks on each of four real-time screenings, including a second pass per backend. Between first and last presented ticks, Low measured 37.081 s twice and High 36.995 then 37.082 s. All 24 cut intervals were 47–52 ms, with no lighting overflow and no interval exceeding 68 ms. Initial preparation was 2476 ms Low and 2123 ms High. The repeats started within 57 ms. Peak sampled process RSS sums were 1,538,000 KiB Low and 2,146,944 KiB High. These sums can double count shared pages. No device support claim. shore52-red failed before the launcher selected the India cut. shore52 passed the package checks, all 45 inputs and the kit.

## Web-21 India

[Play the 37-second cut](http://127.0.0.1:4338/flight.html?film=india&reel=flight) · [WebGL 2 Low](http://127.0.0.1:4338/flight.html?film=india&reel=flight&quality=low&backend=gl) · [Where the window points](#india-from-orbit)

Keep **Hide editor** checked and choose **Play reel**. The first daylight pass begins at 15.333 seconds. This camera pulls back from the strait to the limb. The crew view is a separate observation over the Arabian Sea, at the recorded attitude. The last seven seconds show the peninsula after dark on a later pass. Press **Esc** to return to the editor. Choose **Edit → Build a reel → Cue** on either pass to change its two lens keys. Observation, attitude, lighting and station contacts belong to the flight. The city lights, clouds and coastline are [reconstructions](../research/earth.md).

**Local build, 29 December 2026**. Source tag `playable-m6-web-21-india` peeled remotely to `4ab2072f0a28372b014aefceb1473ca5b1efcd6b`. With [prepared inputs](../README.md) run the steps below from the director checkout. Check free space first. Skip the packaging and extraction steps for an existing extraction. No binaries were pushed.

```sh
P=Sitara-Web-21-India
D=artifacts/verify/launch21-01
python3 tools/package_web.py "$P"
unzip -nq "artifacts/package/$P.zip" -d "$D"
python3 "$D/$P/serve_web.py" --verify-only
python3 "$D/$P/serve_web.py" --film --no-open --port 4338
```

The 42,454,123-byte ZIP has SHA-256 `f73aa4c2b33a4a93e985c85eb1400bbd744e20bb6f2143f38c8ce4751ca1a62c`. launch21-01 verified 64 site files on extraction. Both Mac film launchers passed `--verify-only`. The large JS chunk warning remains. launch21-02-main-inputs checked 45 prepared inputs on main.

Evidence is under `artifacts/verify`. In web use `BASE=http://127.0.0.1:4338 ART=../artifacts/verify/<run> node --experimental-strip-types test/<name>.mjs` with the indicated parameters. Separate muted Chrome profiles on M4 Max, no sound device measurement. Each local reproduction should use a fresh evidence folder.

- launch21-03-browser ran package with the extracted build-info.json as INDEX. The title, vehicle inspection, return and boarding worked offline. Begin appeared in 412 ms Low and 451 ms High. world-map checked both maps against original bytes. film-india with `COMPARE=1 WORLD=1 MEMORY=1` saved launch21-03-frames. Run `python3 -Werror tests/film_india.py artifacts/verify/launch21-03-frames` and repeat with film_peninsula.py and film_world.py. The held-out cities, strait and night detail checks passed.
- launch21-03-short used film-short with `PRIMED=1 SCENE=india FRESH=1 RSS=1`. All 740 presented samples on both tiers. From first through last sample 37.082 s Low and 36.993 s High. Lead 2,503 and 2,124 ms. Gaps across the six cuts 47–52 ms. Slowest display intervals 67.4 and 68.7 ms. Sampled Chrome peak 1,487,184 and 2,099,040 KiB with [measurement limits](#prepare-the-camera-views). No lighting cache overflow. The preview still follows the 20 Hz pilot.
- launch21-04 used film-direct with `FULL=1 SOUND=1 ONLY=gpu SCENE=india RES=1280x720 FPS=24/1 SHUTTER=180 PIXELS=1`. VP8 and Opus took 30.59 seconds to render offline. Output 24,415,219 bytes. Separate audio render under **WAV mix + separate tracks**. `python3 tools/check_direct_movie.py artifacts/verify/launch21-04 gpu` decoded 888 pictures. Maximum timestamp error 33.34 µs. Cut frames 216, 281, 368, 536, 624 and 720. Seven 48 kHz stereo WAVs of 1,776,000 samples per channel. Zero measured lag, minimum correlation 0.99940 on compared intervals. Engine onset 327390 against the native wind solution 327389.3737. Radio and vent silent for this edit. Both orbital exteriors silent. A separate film-watch run with `ONLY=gpu` and the same ART directory played through 37 s without a dropped picture and sought to both sides of every cut in reverse order. Reviewed launch21-04-cuts.jpg.
- pair21 compared the native pilot and the extracted pilot.mjs. mission.py with all four restores matched 5,146,158 ticks and 381 events through recovery. With `--exercise` it matched 283,650 ticks and 154 events. abort.py matched 93,714 ticks and 119 events. phase_starts.py, yard_starts.py, yard_scene.py, preparation.py and van_motion.py passed, including 125 preparation samples and 115 transport poses.
- launch21-05 used the corresponding pair21 outputs in the Web-20 test commands for starts, return, escape and ground. Eight phase choices, the replay-live pause at 53 and return to the live hold at 290, all recovery receipts, early escape, integration and boarding passed. Compared launch21-06-yard.jpg and launch21-06-return.jpg. The night swimmer loses contrast against the sea on both tiers. Keep the extraction as a baseline.

Windows launchers, physical low-end PCs, a live listening assessment, sustained 4K exports and an independent player review remain open. These checks apply to the local browser build. Desktop Unreal has separate evidence and gaps.

**Sea baseline**. With the same BASE and ART conventions use film-sea against Web-21 (sea02). It opens the Boat alongside scene, seeks through 11 instants, checks rendered actor positions against independent projection from inertial state, saves each still and returns from the stern to tick 5,110,348. The state, poses, events and camera matched on both tiers. Low PNG repeated exactly. On High three pixels of 1084 × 610 changed by a single code value, all near the orange bags. Do not claim byte-identical High playback. See sea02-views.jpg for the loss of swimmer contrast. Require the new light to stay off before contact, preserve positions, lose intensity with range and illuminate the water. Compare an unchanged lens as well as any new framing.

## Alongside the swimmer

[Play with five seconds of lead](http://127.0.0.1:4185/flight.html?film=swim&preroll=5) or choose **Scenes → Alongside the swimmer**. The latter lands on first contact. Timeline ticks 5110372 through 5110504 are a 6.65 s insert on the nominal recording. The surrounding shot is the existing recovery wide. New edits use the pilot's release, first contact, securing and return events. Older saved sequences keep their cuts.

The virtual camera follows the swimmer's origin. **Ahead** runs parallel to the boat-to-capsule line, **Side** is its signed rightward perpendicular and **Above** follows the local radial vertical. The frame stays level as the swimmer rolls. The default axis and autofocus follow the authored mask socket. Start at 43 mm before contact and ease to 55 mm at the last key. Try a different side or height, add a key, change its timing in **Edit**, then save. **Follow swimmer** is available only while the pilot reports the swimmer in the water. This virtual viewpoint is an editorial choice. The rehearsal sound, surface approach and diver equipment are estimates.

### Check the shot

Use `npm --prefix web run dev -- --port 4185` from the director checkout. In `web`, run `node --experimental-strip-types test/film-swim.mjs`. Use a new folder for each run with `ART=../artifacts/verify/<unique-name>`. Run `test/film-scenes.mjs` and `test/film-sea.mjs` the same way. Set `TIMED=swim` for the actual lead and both cuts in playback. Evidence under artifacts/verify on 29 December follows.

- sea16-red caught the missing scene. sea17 and sea18 covered the first close views. sea19 and sea20 found too little room for seven digits on a narrow display. sea22 measured 54 usable pixels. sea23 on a 390 × 844 touch emulation measured 70 px for 59.01 px of text. Inspected the frame and timestamp. A physical phone remains open.
- sea23 verified the mounted lens, level horizon and radial heights on High WebGPU and Low WebGL 2 including touch. Reconstructed camera position and direction from inertial poses within one micrometre and one microradian at the keys, at the stroke, across first contact and on a saved reverse angle. The save restored identical mission state, events, framing and optical readout. Before departure and once aboard, the option was disabled. See sea23-review.jpg and phone-desk.png inside sea23.
- sea21 matched all 16 scene selections on each backend to the native pilot and checked reopening. sea24 selected the original **Recovery** wide for direct comparison with sea02. The original tests/film_sea.py checks on 22 registered pairs passed with the original state, events, source, camera and actor transforms. Repeating the wide changed zero pixels on Low and three by at most one code value on High.
- The insert reveals angular gear, rigid arms, no local swimmer disturbance and a change in pose at contact. The first native sweep sea25-red measured a 192 mm vertical change and a 164.74° return turn in individual 50 ms steps. These are visible defects to fix before film acceptance.
- sea26 opened the five-second lead and followed normal playback from 5110333 to 5110523. Both tiers presented 191 distinct pilot ticks without a miss, with cuts at 5110372 and 5110505. Median intervals 50.00 ms on both. Low and High 95th percentiles were 50.80 and 50.70 ms on this Mac. This measures simulation cadence. Faster display interpolation and low-end hardware remain to be tested.
