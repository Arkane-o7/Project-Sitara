# First Signal

[Play First Signal](http://127.0.0.1:4531/signal.html) · [Low graphics](http://127.0.0.1:4531/signal.html?backend=gl&quality=low) · [Version log](http://127.0.0.1:4531/versions.html). From main run `python3 -m http.server 4531 --bind 127.0.0.1 --directory .local/airframe/artifacts/verify/signal05-site`. **Space** launches and takes photos. Catch **400 m**, **100 km** and **70%** wing extension. Press **Space** once in orbit to deploy, **P** to pause, **C** to switch cameras and **R** to restart.

This original photo game was developed for the challenge inside the existing SITARA project. The assembly hall, flight simulation, geography, Gaganyaan rehearsal and Saathi spacecraft predate the round. This distinction matters for any review of the [entry requirements](https://astragamechallenge.com/terms). The challenge has no affiliation with SITARA.

## Play

Play in a browser with WebGL 2 or WebGPU. Touch or click the large shutter or press Space. The white marker passes through green when the numerical error is inside the target window. The button and readout also change wording so colour is optional. Guidance flies the vehicle. Drag or use arrows to look around. Use the camera button or C, the zoom buttons or +/− and M for sound. The ascent starts in real time and speeds up between shots. Fast forward suspends the sound mixer. Switching tabs pauses a running game.

| Photograph | Source | Target | Accepted error |
| --- | --- | ---: | ---: |
| Liftoff | Simulated height | 400 m | 135 m |
| Edge of space | Simulated height | 100 km | 5 km |
| Solar wings | Simulated deployment fraction | 70% | 23 percentage points |

These goals and time changes are game rules. The pilot worker computes the state in 50 ms steps. There is no image recognition. Scoring uses the distance to each target at the recorded tick. A centre hit earns 100, a boundary hit earns 45. An early shutter outside the window scores zero. Waiting too long skips that frame. Deployment uses the existing engine-off, orbit and perigee checks in [Saathi](../research/saathi.md). Select all three on target to win. Save individual JPEGs from the album. Best score is stored in the current browser. No player account or server score is used.

Build another rocket with the Twin satellites payload in the hangar and save it to the same browser to make it available at launch. An underpowered rocket can strand its payload. Any crew rehearsal and Saathi release shown in the trailer are separate simulated flights.

## Reproduce

From a prepared checkout run `npm --prefix web run build`. Serve the built site on localhost. In web run `BASE=http://127.0.0.1:4531 ART=../artifacts/verify/signal-test ONLY=gl,gpu,small,short,phone,wide,tablet node --experimental-strip-types test/signal.mjs`. Use fresh evidence directories. The manual test advances the real pilot directly by an exact number of ticks. Run `test/first-signal-live.mjs` similarly without ONLY for a real-time playthrough including a downloaded photograph and the version log. Set PUBLIC=1 on the challenge host where the photo game opens at the root.

The first distribution is an in-development build. Phone and tablet tests use synthetic input and browser viewport emulation. No physical handset, console or competition result is implied.

## Opening studies

[First Signal](http://127.0.0.1:4532/) · [Build](http://127.0.0.1:4532/hangar.html?parts) · [Missions](http://127.0.0.1:4532/flight.html) · [Log](http://127.0.0.1:4532/versions.html). Run `python3 -m http.server 4532 --bind 127.0.0.1 --directory .local/airframe/artifacts/verify/sky07-local` from main. Cycle the ten scenes with the arrow in the bottom left. Press **Space** to launch and photograph liftoff, the edge of space and the solar wings.

The ten studies use the original [work suit](../research/spacewalk.md) and [satellite](../research/saathi.md). The sculling, kick and counter-roll are a visual joke. The tether tightens as the swimmer drifts, and a scripted return follows. This menu vignette has no inertial, life support or propulsion model. Body poses have two-link elbows and knees. The star layer, reflections, fill light and cable are artwork. The live flight clock stays still. The [NASA March 2022 spacewalk photograph](https://www.nasa.gov/image-article/nasa-spacewalker-raja-chari-pictured-tethered-station/) informed the line. It is not bundled. Original Dawn is still available with `flight.html?opening=dawn`. Choose `opening=1` through `opening=10` to see the ten framings on the game or challenge. Use the pause control or reduced-motion preference for a static composition.

For the static test run `BASE=http://127.0.0.1:4532 ART=../artifacts/verify/studies ONLY=gl,gpu CONTACT=1 node --experimental-strip-types test/opening.mjs` from web. Dawn retains the original independently projected landmark fixture. The current opening needs a stronger art pass before release. Crew models at distance use simplified limbs and the near visor is too flat. The duplicated tool panels also need work for desktop play.

## Recorded game film

Use **Watch the film** on the [version log](https://sitara-first-signal.vercel.app/versions.html) for the 74-second MP4. The first few seconds show pointer input fitting parts in the sandbox. The subsequent cut shows the separate, fictional Gaganyaan rehearsal. The Saathi mission uses its own rocket and trajectory. Only that second flight releases satellites. The last shots show a scored game. Compressed time, cuts, menu overlays and the original score are editorial. The game clock, flight and scores come from the simulator.

### Reproduction

From an approved expanded [public package](challenge-package.md), run a local server on port 4533. Use a new directory for each run. These commands assume the airframe worktree and a prepared game build including the mixer. A quiet-hours check runs before capture. Use the storage forecast in the main checkout before starting. The original recording used the sky07 package for mission footage and glass06 for the illustrated editor and photo round.

```sh
cd web
export BASE=http://127.0.0.1:4533
export PLAY=https://sitara-first-signal.vercel.app/
ART=../artifacts/verify/actions MOVIE=1 node --experimental-strip-types test/signal-actions.mjs
ART=../artifacts/verify/mission MOVIE=1 H=1080 node --experimental-strip-types test/signal-reel.mjs
ART=../artifacts/verify/cards node --experimental-strip-types test/reel-labels.mjs
cd ..
node tools/film_sound.mjs artifacts/verify/mission
python3 tools/finish_signal.py artifacts/verify/actions artifacts/verify/mission artifacts/verify/cards "$ORIGINAL_SCORE" "$NEW_MP4"
```

Set ORIGINAL_SCORE to a rights-cleared original recording of at least 70 seconds and NEW_MP4 to a new destination. The score, audio render, frames and result stay out of source control. The game mixer prints 2,400 stereo samples at 48 kHz per exported frame from the listener state. Cuts reset histories and fade boundaries. The track follows the cut sequence. The changing flight time per frame is an edit and does not claim to be a continuous launch recording. Inspect individual scene transitions, confirm the text of the end card, decode all 1,480 frames and check mix peaks before using a new export.

With MOVIE unset, the two capture scripts can check representative frames. SECTION=orbit on signal-reel samples separation and deployment. Both reject authoring credits or a development-only identifier in either vehicle. This is an additional check after the packer's manifest verification. The demo does not replace the in-game capture tools or prove a full release.
