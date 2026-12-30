# Web-32 Pointing · 30 December 2026 UTC

[Play Web-32 Pointing](http://127.0.0.1:4368/flight.html) · [Low graphics](http://127.0.0.1:4368/flight.html?backend=gl&quality=low) · [Steer into orbit](http://127.0.0.1:4368/flight.html?practice=burn) · [Local copy](#local-copy). From main run `python3 .local/crew-loop/artifacts/verify/launch32-02/Sitara-Web-32-Pointing/serve_web.py --no-open --port 4368`.

## Fly a mission

1. Press **F** to fly from Sriharikota. After liftoff nudge **W/S** to pitch, **A/D** to yaw and **Q/E** to roll. Release for assistance. Use **X** to sit at the controls and **8** to change instruments. Try [releasing the boosters and core](cockpit.md#reach-orbit) yourself.
2. In Transfer press **V** to take over engine timing. Alternatively start at the title and choose **P → 9 → Enter** for the last approach to the burn. This starts with manual engine timing. Press **R** for assisted steering and **X** to fly from your seat.
3. Press **Enter** when the ignition countdown reaches zero. Press **8** twice to watch the nose. Hold **W** for five seconds, release and watch the reaction jets bring it home. Each correction uses propellant. Press **8** again for speed error. Use **3** to speed up and **Enter** at zero error to cut. See [steering and recovery](service-steering.md) for a harder attempt with Direct.
4. If you miss orbit, try **Rewind burn → Branch → Fly from here**. Change pointing or engine timing and compare the results. To move around in orbit, unbuckle with **B**, push with **W** and [cross the cabin](m3-mobility.md#catch-the-rail).
5. Use **F2** to pause and frame a still. **Esc** returns to play. In supported browsers **F3** starts and stops a movie as you fly.

## Local copy

Extract `.local/crew-loop/artifacts/package/Sitara-Web-32-Pointing.zip` in full. In that folder run `python3 serve_web.py` or `python3 serve_web.py --low`. Leave it running. Use Python 3.9 or later and WebGPU or WebGL 2. The default port is 4179. Saves and careers belong to a browser profile and origin. Reuse the same address or use Flight files to transfer a flight. Web-31 on 4367 has its own logbook.

## Build and verify

The offline copy uses the game sources at `203815b`. From the prepared crew checkout, check quiet hours there and in main. Forecast each write from main including the crew checkout, Unreal and the Sitara movies. Use fresh labels for a new run. The original commands were

```sh
python3 tools/package_web.py Sitara-Web-32-Pointing --zip-only --include ../.. --include "$HOME/Movies/Sitara"
ARCHIVE=artifacts/package/Sitara-Web-32-Pointing.zip
ROOT=artifacts/verify/launch32-02
unzip -nq "$ARCHIVE" -d "$ROOT"
SITE="$ROOT/Sitara-Web-32-Pointing"
python3 tests/extracted_web.py "$ARCHIVE" "$SITE"
for launcher in "$SITE"/*.command
do
  "$launcher" --verify-only || exit 1
done
python3 "$SITE/serve_web.py" --no-open --port 4368
```

The 44,513,015 byte ZIP has SHA-256 `818aebe2f3d9afe851d4d18ba15b81f7cbfb391732e09cbc733dbe20ea1ed6f5`. The extraction matched all 78 files. All four macOS launcher checks passed. The server verified 65 site files for model `62b83e9089d0`.

In another terminal in `.local/crew-loop/web`, choose a fresh RUN folder. Use the rebuilt native pilot for the independent comparisons with the browser. No network download is needed to play.

```sh
export BASE=http://127.0.0.1:4368
RUN=../artifacts/verify/new-pointing-check
mkdir "$RUN" || exit 1
run_pointing_check() {
  name="$1"
  shift
  env ART="$RUN/$name" "$@" node --experimental-strip-types "test/$name.mjs" || exit 1
}
run_pointing_check package INDEX=../artifacts/verify/launch32-02/Sitara-Web-32-Pointing/build-info.json
run_pointing_check insertion-stick ONLY=gl,gpu
run_pointing_check insertion-branch
run_pointing_check first-input RUNS=1
run_pointing_check fly-live SEGMENT=insertion
run_pointing_check insertion-live
run_pointing_check flight-start
run_pointing_check arm-start
run_pointing_check bezel-guide HAND_ORBIT=1 ONLY=gl,gpu
run_pointing_check bezel-burn ONLY=small,side
run_pointing_check mobility-photo
```

## What passed

The evidence is in `artifacts/verify/launch32-*` in the crew checkout. These were muted, isolated headless Chromium runs on the development Mac. No external addresses were allowed in the package test.

- 01–02 checked the build, both model detail levels and the installed site. The package build compared native and WebAssembly through a hold, events and restore. The main assembly chunk still triggers a Vite size warning.
- 03 opened the title, vehicle lab and boarding view on both backends. At 1280 × 720 the package test observed Begin after 494 ms on WebGL 2 Low and 277 ms on WebGPU. A separate immediate **F** sample took 1,893 and 3,036 ms to open play respectively. These are individual samples with different measurement boundaries. Crew seat and cabin changes needed no new shader pipelines after preparation.
- 03 compared scripted game actions through tick 180000 against the native pilot. Both renderers showed the 19.8 m/s inward error and 376.2 × 419.1 km miss. Rewind and a different set of commands held 388.9–410.6 km for one unpowered lap. Emulated touch and controller tests covered a held input, save, neutral resume and disconnection.
- 04 flew the orbit insertion exercise on the live clock. Both runs ignited at tick 61271, used 1.073 kg of steering propellant and cut at tick 65788. The orbit at tick 176587 was 391.9 × 407.9 km. **F2** held the flight state. Each **F3** recording contains 320 frames and an audio stream over 10.67 seconds. Maximum gaps between video timestamps were 61 and 56 ms. Inspected both sets of six frames and the guide stills. The external angle hides much of the capsule. The countdown test covered WebGL 2 Low. Both arm starts advanced by 18 ticks in 56 samples.
- 05 checked 16 instrument states, opposite stick inputs, staging, upper cutoff, service burn, photos and orbit on each backend. Both matched the native restore. The narrow and landscape checks reached orbit at 320 × 568 and 667 × 375. Both backends passed the cabin crossing, early grip, sunlit window photo, recall, save, rewind and review.

A browser viewport and simulated controller cannot establish performance on physical phones, low-end PCs or a real gamepad. The Windows launchers, Finder launch, speakers, hardware video path and native Unreal version of the new controls remain unverified. This local package is a gameplay checkpoint.
