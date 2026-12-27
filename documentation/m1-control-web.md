# M1 · Browser control desk

[Launch instructions](../README.md#fly-in-the-browser) · [Native sequence](m1-control.md) · [Source assessment](../research/control.md)

The browser uses the same station, poll and receipt history as the Mac development client. Small windows show one data pane and the optical tracker. A resize moves the renderer into the tracker at the actual viewport size. K restores the previous camera with its orientation. The plot cursor stores only a view of the selected history. A station change clears the cursor.

## Repeat

Generate the [Mac control proofs](m1-control.md). After the web data preparation in the README, run `npm --prefix web run build`, start the preview on 4173 and the optional native bridge on 4174. From the web folder with Chrome and the local Playwright install run the following.

```sh
UE=../artifacts/ue ART=../artifacts/control/reg-control node test/control.mjs
UE=../artifacts/ue ART=../artifacts/control/reg-native-control BASE=http://127.0.0.1:4174 node test/control.mjs
ART=../artifacts/control/reg-control-fit node test/control-fit.mjs
ART=../artifacts/control/reg-control-live node test/control-live.mjs
```

## Results

- **Pass** on the development M4 Max. Chrome WebGPU at 1280×720, forced WebGL 2 Low at 1366×768 and emulated touch WebGPU at 390×844. The first pre-implementation test kept role 1 on K. The finished keyboard and pointer inputs change roles through the simulator. Both the WebAssembly and native bridge runs matched the Mac client at 17 sampled times for phase, tick, role, arm, mission time, hold, poll, event count, launch epoch, pause, packet state, notices and quantized plot. The test checks packet numbers within 0.00001 SI. The browser saves at tick 891 and continues through one liftoff at 1981. Loading the held state then confirming a scrub closes that attempt. The two additional frames check the terminal state in the desk and crew views.
- **Pass** for a separate live pointer run at 1× and 10× on forced WebGL 2. The test reloads a paused partial poll on a new page at tick 31 in the observed run, rejects a station change, resumes the poll and authorizes. The count held at T−37.85 with the arm 2.35% retracted. The plot remained fixed while range time increased more than four seconds. Returned to the camera and observed increasing mission time. Actual input ticks vary with performance.
- **Pass** for 11 layouts from 320×640 to 2560×1080 with all compact panes, 44 px targets, no page overflow or clipped desk controls. Review found short arrow targets, an inaccessible confirmation via Tab, caption overlap in the seat and a toast obscuring an accelerated launch. Fixed the targets and tab handling, moved portrait captions and dismiss the saved notice on the next action. Local before and after evidence in `artifacts/control/fit1.jpg`, `fit2.jpg`, `desk-web.jpg` and `real.jpg`. The underlying PNGs and JSON are in the four output directories above.
- **Regression pass** in `web/test/` for sound, flight, plume, cross-runtime, handling, services, ingress, walk, study, native study, lab, cadence and the offline hearing exercise. The input cadence runs matched after 20 world ticks at 30/60/144 Hz. These checks ran before the final change allowing Tab through the confirmation handler. Repeated control, native control, layout and live checks with that change.

## Limits

The receiver and 12 m/s test threshold are illustrative. The tower and vegetation look darker and more angular in the browser tracker than on Mac. Browser timing and the simulated touch profile cannot establish physical phone or low-end PC support. The physical room, other consoles, handovers, spoken calls and wider device matrix remain open.
