# First flight

Choose **First flight** on the Gaganyaan title screen. The rocket waits five seconds before ignition with time paused. Press **Space** or choose **Start countdown**. The boosters ignite when the clock reaches zero. The computer takes care of staging unless you choose to do it yourself.

1. Watch the altitude and climb rate rise. Briefly hold the highlighted up arrow on screen or press **W**. The nose tips down. Let go and assisted steering brings the nose back toward guidance.
2. Open **Map** and choose **Flight** to come back. **4** does both. The map shows the current path and what would happen if the vehicle coasted. A path that intersects Earth is expected early in the climb. The vehicle needs sideways speed to stay in orbit.
3. Select **Request 10× time** or press **2** to speed up the climb. The simulation can limit the rate. Press **1** to return to normal speed. Select **Full panel** for load, pressure, horizontal and inertial speeds, mission control, inspection and the log.
4. **Help** or **?** pauses the flight and shows controls for your current view. Choose **Resume flight** when ready. Closing Help leaves time paused. You can enable tips again in Help during early ascent.

**Quick launch** skips the lesson and starts the same T−5 count immediately. **Begin mission** starts before boarding. The mission, authority rules and recorded input format are shared. The extra pause and resume commands are real flight events. The lesson reads the pilot's stick and flight phase. Tip progress is local to this play session.

## From upper stage to crew recovery

- Once the upper stage takes over, choose **Help** and **Resume with orbit readings**. Watch how horizontal speed changes the high point of your orbit. The service module later raises the low point. You can always take over engine timing with **V** when the burn control is visible.
- Choose **Fast forward** during the automatic transfer and orbit check to request up to 1000× time. The computer can restrict the rate. Choose **Normal time** to return to 1×. One lap with both high and low points inside the target band verifies the orbit.
- Choose **Return to Earth**. You can plan for day three, find an earlier pass or set up a manual burn. Read the estimate before approving a timed return. The second press confirms it. Guidance does not make this choice.
- After an ocean splashdown, choose **Recovery team**. Follow the highlighted actions as each becomes available. Wait for the boat before sending the swimmer. Once the capsule is aboard and the hatch is open, pick a seat to assist. The report counts each person when they reach the ship.
- On compact screens **Readings** expands the recovery measurements. All commands stay available. The highlights do not move the selection, run an action or choose the crew handover order.

## Default controls on ascent

| Action | Keyboard | On screen |
| --- | --- | --- |
| Pitch down or up | W / S | ↑ / ↓ |
| Turn left or right | A / D | ← / → |
| Roll | Q / E | ↶ / ↷ |
| Change steering assistance | R | Assisted, Direct or Take control |
| Switch automated or manual staging | V | Auto stages or Manual stages |
| Release the indicated stage when ready | Enter | Named stage button |
| Pause or resume | Space | Pause or play symbol |
| Change view | X | Camera list |
| Open photo and video tools | F2 | Camera symbol |
| Return to flight from a photo | Esc | Back to flight |

Keyboard settings list steering first. Open **Other uses of these keys** to see where else a letter is used. Reassigning a letter swaps both assignments across the game. The lesson reads the active layout. When you turn off letter shortcuts, use the touch buttons or Tab to reach them. On a focused button Enter and Space activate the selected button. If you used a pointer for steering mode, staging or pause, command keys go back to flight.

## Local verification

Use a prepared checkout with the flight worker, data and web dependencies. Run the quiet-hours check before starting the server and before the checks below. Keep the existing server if it is already listening.

```sh
python3 tools/quiet.py --check && cd web && node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort --port 4491
```

In a second shell at the project root, run the following while quiet hours are inactive.

```sh
set -e
python3 tools/quiet.py --check
cd web
export BASE=http://127.0.0.1:4491
node_modules/.bin/tsc --noEmit
for name in keyboard flight-school fly title keyboard-route seat-binding flight-school-live flight-school-orbit
do
  ART=../artifacts/learn/$name node --experimental-strip-types test/$name.mjs
done
```

The orbit test uses the same first flight from launch through one verified lap. Its desktop WebGL 2 case also chooses an early pass and works through recovery. Set `RECOVERY=1` to exercise recovery in all four cases. The test waits for the simulation to enable each order before using the visible controls.

Keep screenshots and prepared game files locally. The browser checks use isolated, muted profiles. The interaction tests advance the worker clock manually. The live comparison records browser callback intervals during T+1 to T+5 for Quick launch and First flight with the normal clock. These measurements do not establish GPU time or low-end PC performance. A physical controller and a first-time player's review are still needed.

## Desktop pilot view

### Sound and captions

The first interaction enables browser audio. A crossed-out speaker means the audio is waiting for input, suspended, muted or at zero master volume. Select it to hear a short confirmation. In **First flight**, the clock starts paused with ventilation audible at T−5. **Ambience** sets its level and the menu and hangar background levels. Start the countdown to hear pad vents and five tones. A double tone signals a hold. The higher, longer tone marks the final second. The engine sound arrives when the simulated pressure wave reaches the camera. Staging gets a separate instrument cue.

Press **M** to toggle sound in the flight view. **F7** opens the mix. Choose **Test sound** to hear the staging cue without waiting for separation. **Interface** controls the tones, switches, assembly clicks and shutter. In the workshop, repair, docking, main parachute deployment and touchdown have instrument cues at normal speed. The other sliders control the simulated microphones. If the flight mixer fails to load, use **Retry audio** in the sound panel. In the hangar, open **? → Sound and captions**. Mute and levels are saved in this browser. The game pauses the flight microphone on the map and during fast-forward. Return to 1× for live engine sound.

For a muted check, run `node --experimental-strip-types test/instrument-sounds.mjs` and `BASE=http://127.0.0.1:4598 node test/flight-audio.mjs` from web. The browser check measures the game's output before the device and checks the persisted setting in a fresh profile.

In **First flight**, start the countdown from the bottom right or press **Space**. The same spot changes to **Hold count** and then **Release hold**. **Pad escape** stays beside it. At liftoff the steering instruments take over. Use **WASD** and **Q/E** or select the keyboard icon to show the on-screen controls. Touch players keep the steering buttons.

The chase camera keeps the rocket between the clock and the speed readout during early ascent. Altitude, fuel and the instruments sit at lower left. **Map** and the camera selector are at upper left. At upper right, the information icon or **?** pauses for help. The grid icon opens **Full panel** for additional readings and mission controls.

The ball between them looks along the thrust axis. The orange mark is your nose, the green one is the direction of travel. A broken mark near the rim points aft. The velocity mark disappears when the direction is undefined. Click the ball to change between **Surface**, which subtracts Earth rotation, and **Inertial**, which keeps it. Pages **5**, **6** and **7** show flight, propellant and orbit without moving the ball. **8** opens the large instrument. Press it again to switch velocity frames. The small sight by your steering keys is a separate comparison with the guidance command.

Fuel bars show usable propellant in the lowest attached bank and any other engines firing. The booster separation charge is excluded. To take over, use **V** before burnout. Watch for the action to become available, then press **Enter** or click **Release boosters**. The launcher's solid motors cannot be throttled. This is the crew rehearsal. In the [free builder](desktop-play.md#build-and-fly), **Space** stages and **P** pauses.

### Desktop check · 30 December UTC

M1/M4 interaction review, Q14–16, Q24, Q26, Q30, Q38, Q40. Same M4 Max and headless, muted Chrome as the [desktop check](desktop-play.md#keep-control-through-launch). Run from web with BASE=http://127.0.0.1:4526 and a fresh ART directory per command. Use `node --experimental-strip-types test/launch-deck.mjs` for 1024×640 and 1280×720 Low plus 1600×900 and 1920×1080 High. Repeat the adjacent tests below with ONLY=gl,gpu. See artifacts/verify in .local/airframe.

- Compare welcome11-ascent-before.jpg with deck02-views.jpg. Deck01-red lacked a visible ball. In deck03-red the engine end projected to y=604.62 behind the speed bar starting at 550.23 in the 720-line frame. Deck04-bells.jpg shows the corrected chase lens position. The tests project the two ends of the 53 m framing envelope at liftoff. Intentional user zoom, film keys and alternative lenses are outside that guarantee.
- Deck05 passed launch-instruments, nav, flight-school, launch-load, flight-capture, upper and pilot-orbit. The two recorded clips contain VP8 video and 48 kHz stereo Opus streams. This is a stream check only. The first fuel-tab test deck06-red lost the sphere. Compare deck07-switch.jpg. Deck07 passed launch-deck, launch-instruments, flight-school, keyboard, and `RECOVERY=1 node --experimental-strip-types test/flight-school-orbit.mjs`. At tick 3400 the worker exposed both booster and liquid feed. After separation at tick 3920 only the core bar remained, with 85.57% available. Page switches preserved the snapshot. High and Low recorded identical guided reports, including a first verified revolution between 389.40 and 410.96 km and all three crew recovered at tick 3021775. No integrated GPU or controller check in this review.
