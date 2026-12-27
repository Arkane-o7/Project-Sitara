# M1 H · Recordings and failed insertion

27 December 2026 · Mac development game, UE 5.9, 1280 × 720, High and Low

## Try it

Open the [Mac game](../README.md#fly-on-mac). **U** suspends the game clock and opens Flight. Use Up, Down, Enter and Backspace. **F5** creates a new recording, **F9** lists recordings and **F6** opens the flight report. Choose a row before pressing Enter. The function keys may require Fn. **U** again returns to the game. The menu works from the capsule, globe and desk. Only the simulation state is recorded. Choose a fresh camera after loading.

1. Press Enter three times, H and Space. Save with F5. Press Enter to leave the menu. Resume with Space and H.
2. Follow the west booster after separation. Save a second file and return to the game. Press F9, Down and Enter to load the earlier paused hold. Press F9 and Enter to return to the later file.
3. Save any current work. Press U, Up and Enter. Read the instructor setup, then press Enter again to replace the unsaved session. Board and launch. Check L for the projected path, F6 for the reason at cutoff and U for a fresh attempt.

## Scope and storage

Each save in `desktop/Saved/Flights` in development contains the portable core recording. It encodes the model and scenario fingerprint, seed, run, branch, tick and ordered issued commands including their scheduled times. The [recorder](../simulation/src/recorder.cpp) rebuilds by simulation and checks the version and checksum before replacing the current state. The filename shows UTC, phase, world seconds, branch and a shortened model ID for browsing. Only the contents determine restored flight state. Previews in the browser use a separate storage area.

New filenames include a random identifier. Write to a private pending file in the same directory, flush, close, read back every byte, compare and rename. Browsing ignores pending files. Leave damaged and incompatible files intact. Failed opens keep the active session. No automatic deletion. A user may archive recordings separately while the game is closed. New model fingerprints can require the corresponding build. The test simulates an interrupted write with a truncated pending file. Actual power loss, disk failure, file system durability and packaged save paths remain unverified.

## Evidence

```sh
python3 tools/desktop.py --build
python3 tools/desktop.py --files-test
python3 tools/desktop.py --low --files-test
```

The controller script creates a new test library under Saved/Screenshots on each run. It never uses the player's flight folder. The 48 views and snapshots per tier include a truncated save, correctly checksummed unsupported version, hidden partial file, held countdown, pause, west booster, orbit, restart, instructor exercise and replay from three files. [The checker](../tests/desktop_files.py) also opens each new file in the standalone pilot, compares the state and saves it back to identical bytes.

The first tests preserved the state but changed rendering to shader complexity after F5 and captured unrelated screenshots on F9. Remove just those two inherited development bindings in the project config and reject both log symptoms. Local comparison in `artifacts/files/{first,check,arc}.jpg`. Results and full frames in `artifacts/ue/{files,files-low}`. All 48 JSON frames matched between settings.

- Held at world 20 s, paused at world 50 s and later restored tick 1000 with both flags intact. Released the count and restored the separated booster state at tick 4550. Both paths reached the same qualifying state at tick 100600. Reload after restart and replay through tick 178600 reached a verified orbit.
- The fictional [high arc exercise](m1-map.md) uses the same trim and cutoff commands as the core test. It stopped at tick 14800, T+680 s, altitude 421.444 km, inertial speed 6111.1 m/s, osculating perigee −3207.670 km and apogee 429.218 km. The report shows the surface intersection, remaining propellant, peak dynamic pressure and load. The stored failure reproduced these values.
- Tested using injected player-controller input on M4 Max. Physical controller, function key layouts, Windows, minimum hardware and a complete interactive replay timeline are outside these checks.
