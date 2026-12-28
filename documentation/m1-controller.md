# Browser controller · 28 December 2026

Development branch. Web-02 remains the previous playable fallback. The [Mac bindings](m1-ingress.md) differ.

## Getting started

Use a standard gamepad with the game in focus. Press and release one face button, then centre both sticks and release the triggers. Choose **About → Controller settings** or open the flight menu. Remap ten actions by swapping the buttons, swap the sticks, invert vertical look or adjust the dead zone and sensitivity. The shortcut guide follows the new bindings. Restore defaults at the bottom of the panel. After switching the controller off, enable it again by keyboard, mouse or touch.

The names below follow the physical layout in the [W3C Gamepad specification](https://www.w3.org/TR/gamepad/#remapping). The shortcut choices and response curves are Sitara controls.

| Default | Opening screen | Mission |
| --- | --- | --- |
| Bottom | Start or select | Apply, ride, board or follow a checklist |
| Right | Walk the pad | Back, cancel focus, change cockpit or walk view |
| Left | Choose phase | Covers, escape or return console, ground delegation or director poll |
| Top | Prepare launch | Turn on foot, cinematic view or hold equipment |
| Left shoulder | | Mission control or crew |
| Right shoulder | Recordings | Next camera or other control desk |
| View / Create | Controller settings | Flight menu |
| Menu / Options | Toggle title motion | Pause or resume |
| Press left stick | | Enter or leave replay |
| Press right stick | | Centre view |

The directional pad moves focus. Left and right adjust selectors, sliders and return choices. The bottom button presses the focused control. In replay, left and top face buttons step between events. The left stick walks at the pilot's walking speed. The right stick aims on cameras with free look. The right trigger zooms in and the left zooms out. Firing an escape, replacing a mission and branching a recording retain their separate confirmations.

## Behaviour and checks

A standard layout owns the controls until it disconnects. Incompatible layouts cannot issue orders. The first button on connection only activates the device. Blur cancels walking and requires neutral input. A held confirmation cannot repeat. Changing panel suppresses a held stick and directional repeat. A conflicting button pair issues no request. The profile lives under `sitara.controller.1` on this origin. The game keeps no device IDs on disk. A denied write keeps the changes in memory. Save files still contain simulation commands only.

Before correction, an analogue sweep within one world tick sent 91 headings. The new check expects one heading, the latest direction on the following tick, a one-degree noise band across north, and immediate releases, direct keys and deliberate turns. Two squeezed triggers cancelled each other and incorrectly armed the controller. Each now needs to return to rest. The inspection camera moved from 50 to 58 metres with zoom-in. Inverting the scale for the installed Three.js OrbitControls moves to 43.10345 m. Keyboard and gamepad use the same function.

Small single-worker checks on the Mac, using the built pilot where shown, passed during quiet hours.

```sh
node --experimental-strip-types web/test/gamepad.mjs
node --experimental-strip-types web/test/walking-input.mjs artifacts/verify/works-pilot
node --experimental-strip-types web/test/study-controls.mjs
node --check web/test/controller.mjs
GOMAXPROCS=1 web/node_modules/.bin/tsc -p web/tsconfig.json --noEmit --pretty false --singleThreaded
```

Local evidence in `artifacts/verify/` includes `walk-drift.log`, `pad-trigger.log` and `inspect-zoom-before.log` for failures, then `walk-input.log`, `pad-input.log`, `inspect-zoom.log` and `controller-integrated-type.log`. No pictures, devices or running browser were used for these checks.

## Browser checks pending

Use the [fresh extraction](browser-week.md) after quiet hours. From `web` run `BASE=http://127.0.0.1:4179 node test/controller.mjs`. This substitutes only Gamepad API samples in an isolated profile. The package must run the Wasm worker. Check the phase picker, focus and scrolling, swapped assignment after reload, disconnect and reconnect mid-walk, pause in the lift, boarding, seats, both desks, replay, inspection zoom and ground hold. Compare captures in `artifacts/verify/controllers` at 1280×720 and 393×852.

Physical controllers, browser permission behaviour, assistive technology, alternate layouts, real touch, browser keyboard remapping, native parity and the complete flight with a controller remain open. A synthetic HID check cannot establish hardware latency or compatibility.

## Keyboard and tap movement · 28 December

On the development build select **About → Keyboard settings** from the opening screen or **Keyboard settings** in the flight menu. Changing a letter swaps it everywhere it is used. The 26 rows describe the contexts. For example, swapping Forward to I moves Inspect to W and changes the corresponding movement instructions and shortcut metadata. Tab, Enter, Escape, arrows, Space, numbers, punctuation and function keys stay fixed. Letter shortcuts can be turned off. The keyboard profile, including the walk mode, is stored separately as `sitara.keyboard.1`. If local storage is unavailable it works for the current page only.

By default hold a direction to keep walking. **Tap to walk** applies to letter directions and the on-screen arrows. Select the same direction again to stop. Selecting another direction replaces the first one. A square and pressed state mark an active arrow. The game cancels a latched walk when it first observes arrival at a lift or hatch, on turning, losing focus, pausing, changing camera, opening a menu or handing over control. A deflected walk stick takes over. Its release stops the walk. A controller can also activate a tap button with the directional pad and confirm. Unplugging the active controller cancels the movement. Saved tapes retain the timed pilot commands. A live continuation starts without a latched key.

The letter handler leaves focused inputs and selectors to the browser. It also skips text composition, cancelled events and browser modifier chords. Hold protection covers repeated native button activation and the browser reload fallback on F5. A missed F5 while editing must never discard a flight. Shortcut hints are applied to authored labels only. Mission telemetry, engineering axes, stage designations and event data stay independent.

### Source checks

```sh
node --experimental-strip-types web/test/keyboard.mjs
node --experimental-strip-types web/test/walking-input.mjs artifacts/verify/works-pilot
node --check web/test/keyboard-route.mjs
node --check web/test/controller.mjs
GOMAXPROCS=1 web/node_modules/.bin/tsc -p web/tsconfig.json --noEmit --pretty false --singleThreaded
python3 tools/check_kit.py
```

The first F5 test failed because an ignored key could reach browser reload. The first tap test ended the walk on release. After correction the light checks pass, including every swap against B, disabled letters, malformed storage, press and release under different profiles, cancelled tap, blur and analogue takeover. The native pilot accepted the deck route to the lift at tick 121 and the raised landing at tick 601. At the hatch it stopped at 757 and remained stationary through 777. The first rebinding check accidentally requested tick 20 twice. The corrected test explicitly requires 20 more ticks and unchanged position at 40. Local logs in `artifacts/verify` include `keys-f5-before.log`, `tap-before.log`, `keys.log`, `walk-input.log` and `controller-integrated-type.log`.

From `web` run `BASE=http://127.0.0.1:4179 node test/keyboard-route.mjs` and repeat `node test/controller.mjs` against the fresh extraction. Inspect the 720p and phone captures in `artifacts/verify/keys` and `artifacts/verify/controllers`. Check Tab order, scroll position and focus rings, disabled letters, profile reload, F5 both inside and outside the inspector, tap cancellation and single activation. These routes are queued. Real touch and screen reader use, browser-specific keyboard layout handling, additional key families and native parity remain unverified.
