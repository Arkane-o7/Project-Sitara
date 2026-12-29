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
