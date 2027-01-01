# First Signal static preview

Only the dedicated challenge build has public deployment approval. Do not upload a checkout, raw footage, private receipts, local saves, the full developer distribution or credentials. The final gameplay film uses its own approved Drive viewer link. No form is to be submitted.

## Build and check

After the normal web data build, run from a prepared checkout using new output directories.

```sh
python3 tools/quiet.py --check
python3 tools/storage.py --extra-gb .55 --destination artifacts/verify
npm --prefix web run build -- --outDir ../artifacts/verify/round-site
python3 tools/challenge_pack.py artifacts/verify/round-site artifacts/verify/round-public
PYTHONPATH=tools python3 -c "from challenge_unpack import *; expand(Path('artifacts/verify/round-public'),Path('artifacts/verify/round-test'))"
python3 -m http.server 4532 --bind 127.0.0.1 --directory artifacts/verify/round-test
```

Supply `--film` plus the already verified read-only viewer URL when making a release package. Keep personal details out of the site. The [shared homepage](https://sitara-first-signal.vercel.app/) serves the exact same game as /flight.html. The photo challenge remains at /signal.html. The vehicle study remains at explore.html with a matching link from the flight menu. The rest of the [new round](first-signal.md) and sandbox clients share their original workers. First run the anonymous live, signal, opening, hand assembly, guided rehearsal and transfer checks locally and repeat launch and navigation at the actual HTTPS alias before using that link.

The packer accepts built assets only. It strips the two development livery materials and four related primitive draws, clears their unused buffers in both vehicle detail levels and leaves the part nodes in place. No agency mark is used to brand the game. The local authoring meshes retain their original, restricted target. The credits below apply to the independently authored educational simulation. Recheck all sources before any other release.

The game includes modified Earth, Moon and Mars datasets with notices in the version log, downloadable credits, sources register and library licences. The educational preview uses [NASA image and media guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/) for NASA imagery with authors acknowledged. Contains modified Copernicus Sentinel data 2026 under the [data notice](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice). WorldCover and ETH height data are attributed with the transformation and [CC BY 4.0 licence](https://creativecommons.org/licenses/by/4.0/). The source records also identify USGS and NOAA terrain, Natural Earth, CC0 material and library notices. This preview confers no agency endorsement or rights to reuse third-party material in unrelated products.

## Delivery format

To meet [static upload limits](https://vercel.com/docs/limits) without changing surface detail, the packer inflates seven grid payloads, computes reversible mixed differences of each unsigned 16-bit height, interleaves signs and separates the bytes. XZ compresses each payload independently when useful. The build helper uses the Python standard library. It restores east and south cumulative sums modulo 65536 and compares each reconstructed input to its SHA-256 digest before writing. Elevations are compared after decompression. The final zlib bytes need not match. All other output files are compared byte for byte to their distribution inputs. Never ship the packaging machinery as public files. Host only the unpacked output.

## Public test

The approved [round](https://sitara-first-signal.vercel.app/signal.html), [sandbox](https://sitara-first-signal.vercel.app/hangar.html?parts) and [main menu](https://sitara-first-signal.vercel.app/flight.html) share one Vercel project. The [version log](https://sitara-first-signal.vercel.app/versions.html) links to the separate film. Deploy only the four verified packer outputs from their own directory. Check the file list, expand the site into a fresh local directory, review changes to the digest manifest and run the packaged browser tests before promoting it. The only WebP permitted in the first public pack is a byte match for SHOP.atlas. Generate the 2048 × 1024 title photographs with title_layers in tools/earth_data.py via web_data.py. The three JPEG files are separate from and smaller than the in-flight NASA layers. Check that the existing vehicle, pad, airborne, lunar and planetary data digests are unchanged for a menu update. See [desktop testing](desktop-play.md#reproduce-the-evidence).

For a fresh live check run test/first-signal-live.mjs from web with PUBLIC=1, BASE pointing to the origin without a trailing slash and ART set to a fresh evidence path. It uses a signed-out browser on the real clock, saves a photo and checks the return path. Retain the original results when a cold start fails. A slow page load can occur before the simulator or controls are usable.

### Early interaction preview

The f5d3057 public source corresponds to the verified limb09 pack. On 30 December UTC all four anonymous HTTPS pages matched the expanded files including the approved external film link. Run test/live-desktop.mjs with BASE and a fresh ART to check the live menu, drag a probe, tank and engine into a blank bay, start hand flight, pitch, pause and switch to the map and back. The local and Vercel recordings both reached tick 460, altitude 4,998.943 m with pitch 86.325°. This real-time mouse test can reach a slightly different tick on another machine.

The logged first visits on this connection still paid a download cost. The main menu took 25.265 s. From it the parts tray took 1.686 s and from the launch button to the pad took 3.544 s. First Signal showed its menu in 5.569 s and could take a photo 22.150 s after the launch click. The complete playthrough scored 290/300, downloaded Solar wings and returned through the version log. The earlier vercel04 timing check looked for dimensions on the zero-height HUD wrapper. Use the visible shutter button as the timing point. The test still requires three successful photographs and a restart.

### Menu before the simulator

Welcome09, 30 December UTC. The isolated 81,360,876-byte package restored 102 files locally. The reviewed manifest differed from limb09 only in hashed scripts, styles and five HTML pages. The release used only the four pack inputs. The first verification command inherited the staging directory and failed on a local path. Repeating the comparison from the worktree checked the live root, game, hangar and version log against the expansion, including the film link. No redeploy.

Repeat with the signed-out tests above. In vercel08-desktop, Night shift opened in 2.269 s, the parts tray arrived 5.886 s after Build, and the pad arrived 14.817 s after Fly. The menu no longer blocks on the worker. Some of the wait now falls on the later selections. At tick 460 the hand-built rocket reached 4,998.943 m at 86.325° pitch, matching the local run. Map and return preserved the tick. These timings are single observations on this connection.

In vercel09-live the three actual shutter cues earned 96 + 96 + 98 and the JPEG download worked. Chrome then showed a connection error on navigation to the version log. A separate HTTPS HEAD returned 200. Added path and network-code logging and an explicit navigation assertion. In vercel10-live a fresh signed-out WebGPU session reached the challenge menu in 5.109 s and flight at 24.742 s. It earned 290/300 at ticks 236, 3043 and 12805, saved the orbital photo, retried, checked both log layouts and every internal link, and finished without page errors. The first network failure is unexplained. Keep checking on future releases.

### Rocket library and piloting

Books11 combines the [guided flight instruments](first-flight.md#desktop-pilot-view) and [rocket library](desktop-play.md#find-a-rocket) on the same site as First Signal. The isolated 81,367,132 byte archive unpacked and verified 102 files. Compared to welcome09, the changed inputs were five HTML documents and the generated client bundles. The public film uses the same read-only viewer link.

In artifacts/verify/books12-library-live a fresh local visit started at T−5, accepted a turn, kept direction visible with Fuel and measured the same Cargo mass in the library, hangar and start state. The mission reached 165.73 m at tick 120. See books12-proof.jpg. The first request for versions.html immediately after the production alias changed still returned different bytes. A new connection checked all four public pages twice, including the film href. In vercel11-library and vercel13-library the title worked within 2.8 s but the rehearsal did not reach T−5 in 70 s. Ten outstanding scene requests remained in the second trace. Vercel already serves the GLBs compressed. See vercel15-queue for the separate browser scheduling experiment. A harness that intercepts requests disables the browser cache, so do not publish those timings as ordinary visits.
