# First flight

Choose **First flight** on the Gaganyaan title screen. The rocket waits five seconds before ignition with time paused. Press **Space** or choose **Start countdown**. The boosters ignite when the clock reaches zero. The computer takes care of staging unless you choose to do it yourself.

1. Watch the altitude and climb rate rise. Briefly hold the highlighted up arrow on screen or press **W**. The nose tips down. Let go and assisted steering brings the nose back toward guidance.
2. Open **Map** and choose **Flight** to come back. **4** does both. The map shows the current path and what would happen if the vehicle coasted. A path that intersects Earth is expected early in the climb. The vehicle needs sideways speed to stay in orbit.
3. Select **Request 10× time** or press **2** to speed up the climb. The simulation can limit the rate. Press **1** to return to normal speed. Select **Full panel** for load, pressure, horizontal and inertial speeds, mission control, inspection and the log.
4. **Help** or **?** pauses the flight and shows controls for your current view. Choose **Resume flight** when ready. Closing Help leaves time paused. You can enable tips again in Help during early ascent.

**Quick launch** skips the lesson and starts the same T−5 count immediately. **Begin mission** starts before boarding. The mission, authority rules and recorded input format are shared. The extra pause and resume commands are real flight events. The lesson reads the pilot's stick and flight phase. Tip progress is local to this play session.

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
for name in keyboard flight-school fly title keyboard-route seat-binding flight-school-live
do
  ART=../artifacts/learn/$name node --experimental-strip-types test/$name.mjs
done
```

Keep screenshots and prepared game files locally. The browser checks use isolated, muted profiles. The interaction tests advance the worker clock manually. The live comparison records browser callback intervals during T+1 to T+5 for Quick launch and First flight with the normal clock. These measurements do not establish GPU time or low-end PC performance. A physical controller and a first-time player's review are still needed.
