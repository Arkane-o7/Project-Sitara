# Historical flights

[Rocket workshop](hangar.md) · [Research and measurements](../research/historical-tests.md) · [Launch locally](../README.md)

From the title choose **History**. In the workshop, open **My rockets** and choose **Fly historical tests**. Launch either uncrewed reconstruction immediately. For a two-flight campaign, complete the **2018 pad abort** before **TV-D1**. The wind menu describes where the air goes. East 8 m/s blows toward the bay. Your settings do not represent recorded weather.

## First recovery

1. Choose 2018. Leave **Pause at cues** on. Launch from the Sounding Rocket Complex. The heavy escape motor runs only briefly. Watch the climb rate fall.
2. Press **N** or wait. At the first pause, press **Enter** to release the capsule near the top of its arc. Two small brake chutes deploy after the cover departs. Watch the air load.
3. Wait for the second cue, or press **N** again. Press **Enter** to open the main parachutes. The smaller first opening reduces the load on the lines. Try **V** twice to see the chutes from the capsule.
4. Choose **Touchdown** or wait. Review each release, peak load and contact. Repeat the flight and open the mains as soon as the button becomes available to see what happens under excessive load. A westward wind can also carry you over land.

## Escape at speed

Launch TV-D1 from the First Launch Pad. **W** pitches the nose down, **S** pitches it up, and **G** restores the guided turn. Watch Mach and altitude together. Trigger escape at Mach 1.20 to 1.31 between 11.65 and 12.8 km while climbing. The escape motors carry you clear of the liquid stage. After the climb slows, release the capsule. Wait for descent below 2.47 km before opening the three main chutes. The recovery must meet every cue and touch the sea more than 400 m east of launch, at no more than 11 m/s downward.

These windows are game rules. The actual test vehicles used onboard sequencing. Your result comes from the simulated forces, fuel, pitch, drag and commands. The report separates your flight from historical context. The nominal crewed rehearsal has its own vehicle, escape hardware and rules.

## Controls

| Action | Keyboard or touch |
| --- | --- |
| Next available action | Enter or the highlighted command |
| Pause or resume | Space or Pause |
| Fly to next cue or contact | N or Next cue |
| Rate | 1, 2, 3, 4 select 1×, 5×, 20×, 50× |
| View and aim | V cycles follow, ground and onboard. Drag or use arrows. Pinch, scroll or use + and −. R resets |
| Photo | F2 freezes time. Adjust lens and angle, then save PNG. Escape restores the flight |
| Record | F3 starts and stops a real-time recording of the view and available game audio |
| Display, sound and help | U hides instruments, M mutes, F7 adjusts sound, ? opens instructions |
| Review | L opens the log. Escape or Back closes it |

**N** runs the same 20 Hz solver as live play. It stops at an opportunity, contact or after 1,000 seconds. A missed cue may no longer be reachable. When paused at a cue, **Space** resumes without taking the action. Turn off automatic pauses to choose your own timing. Each direct command and simulated step is recorded. Time jumps do not supply missing simulated video frames.

## Progress

**History** in the flight header returns to the list and retains that flight. **Resume** restores the original wind and commands, paused. **New flight** asks before replacing that year's active attempt. A note contains the first qualifying flight in campaign order. Flying TV-D1 first counts as practice. Choose **? → Reset history** from the list and confirm to clear just the two historical attempts and notes. The workshop, career, rehearsal and sound settings stay separate.

Use the same browser profile, local address and port. The game stores a compact journal in `sitara.trials.1` and verifies it by replay through the worker. An incompatible record is kept separately on the next successful write. A tab that sees another writer stops persisting its own changes. Storage limits, closed private windows and disabled storage can prevent recovery. There is no account or cloud sync.

## Verify the development build

The Vite tests use the prepared pilot and web assets. From the crew checkout, start the server with `npm --prefix web run dev -- --port 4185`. In another terminal use

```sh
python3 tools/quiet.py --check
python3 tests/history.py --wasm build/wasm/pilot.mjs
cd web
export BASE=http://127.0.0.1:4185
node --experimental-strip-types test/trial-fit.mjs
node --experimental-strip-types test/history.mjs
node --experimental-strip-types test/history-save.mjs
node --experimental-strip-types test/history-live.mjs
python3 ../tests/workshop_movie.py --muted ../artifacts/history-live/*-launch.webm
```

The geometry check imports development source. The other browser tests also run against a local extracted package. The renderer captures clean frames, excluding menus and instruments. The live checks run headlessly with muted output. Sound quality, frame pacing under load, real touch hardware and native historical missions have separate open checks.

## Web 38

The local ZIP `artifacts/package/Sitara-Web-38-Escape.zip` in the crew checkout is 86,695,331 bytes with SHA-256 `847f0030b1cab2eea8159f2402832aece246b64d90fb1602c6427b1850f816e9`. The source commit is `2e9f5474e67932dc38e0e53eea8e04f254e0f8f3` under `playable-m5-web-38-escape`. The local launcher checks 83 site files. Extract to a new folder and run `python3 serve_web.py --port 4388`. Open [Flight](http://127.0.0.1:4388/flight.html) or [History](http://127.0.0.1:4388/history.html).

In the crew checkout, hist35 in artifacts/verify records extraction and comparison of 96 files. hist37 checks the launcher offline with external access blocked in the browser, then runs the workshop, First Flight, history, save, live history, EVA, Moon, docking, programme, lunar fleet and live spacewalk suites on the extracted site. The history runs on WebGL 2 Low and WebGPU High reached 5,509 and 10,772 ticks, with the early release control impacting at 1,293. A steered TV-D1 run encountered the first cue at 60.45 s and 11,662 m on each backend. Both live experiments returned PNG and WebM. The muted clips decoded to changing pictures, silence and track ends within 20 ms. The scripts use headless Chrome on a single Mac. The native clients, physical sound output and low-end hardware are separate checks.
