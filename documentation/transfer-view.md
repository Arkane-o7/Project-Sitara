# Watching the burn · 30 December 2026 UTC

[Fly the transfer](http://127.0.0.1:4185/flight.html?practice=burn) · [Low graphics](http://127.0.0.1:4185/flight.html?practice=burn&backend=gl&quality=low). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. M1–M3 and M7. See [steering](service-steering.md), [evidence and uncertainty](../research/orbit.md#transfer-view--30-december-2026-utc) and the [previous offline build](web-32-pointing.md).

## Try it from the pad

Choose **Fly HLVM3** or press **F**. Stay in Chase and let the computer handle the engine sequence. Speed up with **3**. Slow to **1** near upper-stage cutoff. The camera follows the capsule as the stage recedes. Look for the two wings unfolding. Their pose comes from the same pilot that calculates the power supply.

Start closer to the burn with **P → 9 → Enter** from the title. Press **R** to steer. At zero on the clock press **Enter**. Press **W + D** for five seconds, release and check the nose as the jets bring it back. Switch among Flight, Fuel, Orbit and Nav with **5–8** or tap the instrument name on a phone. To cut, press **Enter** when the speed error crosses zero. Use **F2** to pause and zoom for a still and **F3** to start and stop video while flying. Use **X** for the seat.

## What changed

The first camera looked almost along the deployed array. The crew module occupied 12.4% of the height at ignition on desktop. Narrow screens could jump when the player chose manual steering. On a 320 × 568 display, the flight data and steering panel left only 19 pixels between them.

- The unkeyed chase lens moves toward a view just aft of broadside after C32-G release. The transition uses the recorded release time. Keep the old frame during the first second. Ease into the new one over ten seconds. Follow the orbital frame through player turns. Ease over to the first orbit view during the last six percent of the lap.
- Each view uses the twelve imported wing bounds transformed by their pilot poses. Project them on the four sides of the viewing frustum and use the tightest constraint on camera distance. Include the fixed shell and drum. This fits the intact vehicle at default zoom, accounting for perspective on the nearest tip. Leave the player's drag and zoom available. Deliberate zoom can crop the vehicle.
- Reserve space for the largest of the four instrument pages and the open stick even if steering is delegated. Stack the six buttons in one row on short portrait layouts and retain the 44 pixel targets. The flight model, task ownership, ship geometry, command history and saved lens settings stay independent.
- The exterior lens responds to the existing projected-disc estimate. It opens by up to 1.12 stops as the reflection decreases. This is an artistic exposure choice. The physical light source remains fixed to the simulated Sun. The effect grows with deployment and ends at the lap handover. Fixed-exposure comparisons and keyed film exposure remain available.

## Repeat the checks

Use the crew checkout with its matching native pilot, WebAssembly and prepared assets. Check quiet hours and forecast each job first. Run the server as above. In a second terminal from its `web` directory use fresh evidence folders.

```sh
export BASE=http://127.0.0.1:4185
RUN=../artifacts/verify/new-transfer-check
mkdir "$RUN" || exit 1
check_transfer_view() {
  label="$1"
  test_file="$2"
  shift 2
  env ART="$RUN/$label" "$@" node --experimental-strip-types "test/$test_file.mjs" || exit 1
}
node_modules/.bin/tsc --noEmit
check_transfer_view hand transfer-view
check_transfer_view launch transfer-view LAUNCH=1
check_transfer_view upper upper ONLY=small,side,short,gl,gpu
check_transfer_view sun earthlight
check_transfer_view orbit orbit-stick ONLY=gl,gpu,phone,small,side,short
check_transfer_view return return-light
check_transfer_view entry entry-light
check_transfer_view stick insertion-stick ONLY=gl,gpu,small,short
check_transfer_view branch insertion-branch
check_transfer_view live insertion-live
```

## Results and limitations

All evidence below is under `artifacts/verify/om33-*` in the crew checkout. The screen checks used isolated muted Chromium on the development Mac.

- 01–02 held tick 61282 while orbiting the camera to 33 different angles. 03 tested the Web-32 extraction. It failed the 18% minimum crew-envelope height at 1024 × 576 and above, the narrow-screen control handover and the panel clearance check. At 320 × 568 the pilot panel and readings both overlapped the crew. The earlier bounds are in `03-transfer-view`.
- 04–08 tried two angles and three exposure limits using the same rigid bodies. 1.55 stops brightened the water too strongly and left little of the far array visible. Chose a smaller rise of up to 1.12 stops and moved slightly farther around toward the aft face. At tick 61282 the projected-disc power estimate was 0.120 in render units and the gain 2.13. The exposure in the earlier, more strongly lit part of the same transfer was 1.24 at tick 48220. The capsule remains darker than the rear face as the Sun falls almost directly behind the engines.
- 12 caught 108.2 pixels of motion across a single release step on the smallest portrait display and a crew silhouette behind the landscape panel. The cause was losing the upper stage view offset at the instant its controls disappeared. 13 retained the stage framing through the start of the move. 14–16 fixed a caption and a panel touching the footer at 844 × 390. 21 caught collisions with Nav on four screens.
- 22 checked 120 views across twelve screen sizes. The 320 × 568 gap now measures 91.56 pixels on Flight. Desktop crew height is 20.9% at ignition. Checks include a firing engine, real pitch and yaw response, control release, all four instrument pages and photo zoom with exact return to the previous state, camera and exposure. Attached panels stayed clear of the projected wings and crew bounds on the sampled default views.
- 23 started each flight with **Fly HLVM3**, sampled 216 views and reached verified orbit on all twelve layouts. The maximum displacement of the projected crew centre across the checked adjacent ticks at release and the end of the camera move was below 0.79 pixels at 1920 × 1080. Tested 1280 × 720 Low and 1920 × 1080 WebGPU. The other Low viewports were 1024 × 576, 768 × 1024, 393 × 852, 320 × 568, 667 × 375, 568 × 320, 820 × 820, 844 × 390, 360 × 640 and 768 × 546.
- 17 compared cutoff, map, branches, save, resume and orbit to the native pilot. First orbit steering and release into drift passed on six layouts. At fixed exposure, disabling the Earth bounce at tick 30000 changed the blue values of 29,224 Low and 30,006 High pixels by more than four levels. At tick 75000 in eclipse the count was zero. Outer margins were unchanged. All five frames on each tier returned byte-for-byte when reflection was restored.
- 24 checked reentry, recovery, hand steering, the missed insertion branch and a live key flight on each renderer. Both flights started the engines at tick 61268, changed direction at 61326, released at 61426, cut at 65788 and completed the first free lap at 176587. The final apsides were 391.92 and 407.87 km in each run. The F3 clips were 10.798 seconds on Low and 10.825 seconds on High. Six decoded frames apiece showed the approaching burn, five-engine ignition and the turn into the seat. Only the physical instruments were visible there. Audio peaked at −31.5 dBFS on each recording. These were muted checks. Sound quality by ear remains open.

Inspect `24-insertion-live/{gl,gpu}-film.jpg`, `24-return.jpg`, `17-change.jpg`, `17-short.jpg`, `22-narrow.jpg`, `22-transfer-view` and `23-transfer-view`. The checks compare projected bounding shapes with controls at sampled ticks. They do not prove every wing surface is visible behind the body. Intentional occlusions, glare, unsampled rotations, browser text magnification, physical phone insets, native parity and reference hardware performance still need review.
