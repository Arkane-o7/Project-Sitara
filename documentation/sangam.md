# Dock two flights

[Dock two flights](http://127.0.0.1:4185/hangar.html) · [Low graphics](http://127.0.0.1:4185/hangar.html?backend=gl&quality=low) · [Flight guide](#two-launches). From main run `npm --prefix .local/crew-loop/web run dev -- --port 4185 --force`. Choose **Dock two flights → Launch → 100×**. At orbit use **Build second rocket** and launch again. Choose **Choose target → Meet → Start transfer**. Press **N** to step through arrival and **Enter** twice to align and release. **N** advances to the 15 m hold. **Enter** starts docking. Stop at 3 m with **N** for a photo with **F2**. Use **Space** to watch and **F3** to record.

## Two launches

1. Keep the starting rocket or choose **My rockets → Sangam 01**. Pick **Dock two flights** to fit one docking satellite. The launcher carries a 1,600 kg assembly including the dispenser and two shells. For a single launch with a pair aboard, use [Saathi](saathi.md) instead.
2. Choose **Launch → 100×**. Time pauses at orbit. **Build second rocket** brings you back to the Hangar. Give the second flight a different name if you like. Its launch time comes from the running programme. Launch with the same payload.
3. Choose **Choose target → Meet** beside the first flight. Flight numbers are unique. The initial plan aims 225 m behind the first rocket with five extra minutes of travel. You can compare it with 500 m. **Start transfer** commits this plan. [Setu](setu.md) explains the two burns and what **X** cancels.
4. **N** advances, pausing for ignition, engine cutoff, the midpoint, turn, braking and arrival. At arrival watch for **Align rockets**. Press **Enter** to turn both outward. Press it again to **Release both**. The carriers keep flying. You now control satellite A. **L** shows the launchers, including which flight controls the pair.

## Hand flying and filming

- Press **Space** during release. Both shells open and the satellites turn clear of their rails. Watch the solar panels unfold. Press **V** to follow the target, again to ride the chaser. Use **4** to toggle the carrier orbit map. **F3** starts a recording. Press it again to save.
- **N** advances to the next observed event. Try the 50 m stop and then the hold at 15 m. **W** and **S** move closer or back. **A** and **D** slide sideways. **Q** and **E** move vertically. A short tap commands a pulse. Resume time to see the result. The jets consume fuel. **H** brakes and centres you at the current gap.
- **Enter** starts automatic approach. Advance to 3 m, 1 m and 10 cm, then first contact and lock. At 3 m try **F2**, drag to a side view, set your lens and save a PNG. **Escape** returns to flight. At the last stop before contact use **Space** for a real-time approach.
- Once locked, **A → B** and **B → A** send power. Compare both batteries, the sunlight on the panels and energy delivered in **Flight log**. **Undock** releases the springs. **N** advances to the 3 m hold. You can dock again.

## When plans change

A launch with the wrong payload can fly but cannot complete this objective. A completed rendezvous only measures one instant. Thrust or excessive drift can invalidate release. An unsafe contact damages the ports. A turn or release that fails validation leaves the fleet unchanged. Return to the Hangar to try another launch. A new launch advances all active craft. Reload on the same local address and choose **Fleet → Fly** to resume.

Sangam is a fictional uncrewed flight. See [assumptions, timing, checks and limits](../research/sangam.md) for the separate-launch mechanics. The Gaganyaan rehearsal is independent.

## Verification

In `web` set BASE to the local test server and ART to a fresh evidence directory for each test. For controlled time use `RELOAD=1 LENS=1 ONLY=gl,gpu,small,short node --experimental-strip-types test/two-launch-docking.mjs`. For ordinary browser clocks and recording use `ONLY=gl,gpu node --experimental-strip-types test/sangam-live.mjs`. From the worktree root run `python3 tests/workshop_movie.py --muted ART/*-{release,capture}.webm` with the actual evidence path. The [shared-core tests](../research/sangam.md) cover failure cases separately.

The sang14 real-clock runs reached the formation at ticks 211,860 and 211,859, with approximately 8.16 cm of displacement after a manual lateral pulse. Both braked, docked, transferred power to A, restored both vehicles and backed off to about 2.98 m. All four muted films decoded and the largest difference between the final track timestamps was 22 ms. For contact, the two sang15 capture statistics logs covered 272 frames each. The longest frame intervals were 76 and 77 ms respectively. None of those neighbouring frames were identical at the 200-pixel check width. These results describe this test machine and headless browsers. Low-end PC performance needs a hardware test.

## Web 44

[Play Web 44](http://127.0.0.1:4394/flight.html) · [Dock two flights](http://127.0.0.1:4394/hangar.html) · [Low graphics](http://127.0.0.1:4394/hangar.html?backend=gl&quality=low) · [Flight guide](#two-launches). From main run `python3 .local/crew-loop/artifacts/package/Sitara-Web-44-Sangam/serve_web.py --port 4394`. Choose **Dock two flights → Launch → 100×**. At orbit use **Build second rocket** and launch again. Choose **Choose target → Meet → Start transfer**. Press **N** to step through arrival and **Enter** twice to align and release. **N** advances to the 15 m hold. **Enter** starts docking. Stop at 3 m with **N** for a photo with **F2**. Use **Space** to watch and **F3** to record.

Sang21 built from `356655d18bb186579cb0b16a62ec2704e162f3c2` in the crew worktree. From that directory run `python3 tools/package_web.py Sitara-Web-44-Sangam --zip-only --include ../.. --include ~/Movies/Sitara` using a fresh name for a future build. The ZIP contains 121,206,614 bytes and has SHA-256 `12f7d0d36b3d8b4d706bc49df6ce5428f5e176fcbf90114b6d09fbd1c2a4d033`. The extracted folder matched all 101 files with `python3 tests/extracted_web.py ZIP FOLDER`. The server checked 88 site files with `python3 FOLDER/serve_web.py --verify-only --no-open --port 4394`. Use the extracted server as BASE for the verification commands above.

### Offline results

Sang22 ran the extracted build on 4394 with no development server dependency. Both WebGL 2 Low and WebGPU High opened offline and boarded the rehearsal vehicle. The 44 top-level checks and 22 additional media checks finished on 30 December. See the `artifacts/verify/sang22-*.log` files. The docking controls passed on nine layouts at the same arrival tick 211920. The vehicles held at 15.020 m, touched at 0.01000075 m/s, moved 0.6 Wh and separated again. In the ordinary clock runs arrival varied by one second with the launch controls. Both runs recovered from a lateral input, docked, restored the pair and released with approximately 2.98 m clearance.

The four muted release and docking videos decoded. The longest gap between the ends of their video and audio tracks was 26 ms. Each capture sequence contained 272 frames. Every neighbouring pair differed in luminance at the 200-pixel check width, with maximum frame spacings of 75 ms and 71 ms respectively. Inspect the paired poses in `artifacts/verify/sang22-real.jpg`. The same suite exercised rendezvous and a missed intercept, hand flight, log and map, orbital burns, water and land returns, lunar and Mars flight, opening lessons, historical flights, fleet persistence and EVA. Hardware, hearing and the broader release matrix remain separate.

Verified annotated source tag `playable-m5-web-44-sangam` on GitHub. Its peeled commit matches the packaged source above. The archive and captures remain local.
