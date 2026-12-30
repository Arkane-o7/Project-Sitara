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

Supply `--film` plus the already verified read-only viewer URL when making a release package. Keep personal details out of the site. The root copies signal.html. The vehicle study remains at explore.html with a matching link from the flight menu. The rest of the [new round](first-signal.md) and sandbox clients share their original workers. First run the anonymous live, signal, opening, hand assembly, guided rehearsal and transfer checks locally and repeat launch and navigation at the actual HTTPS alias before using that link.

The packer accepts built assets only. It strips the two development livery materials and four related primitive draws, clears their unused buffers in both vehicle detail levels and leaves the part nodes in place. No agency mark is used to brand the game. The local authoring meshes retain their original, restricted target. The credits below apply to the independently authored educational simulation. Recheck all sources before any other release.

The game includes modified Earth, Moon and Mars datasets with notices in the version log, downloadable credits, sources register and library licences. The educational preview uses [NASA image and media guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/) for NASA imagery with authors acknowledged. Contains modified Copernicus Sentinel data 2026 under the [data notice](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice). WorldCover and ETH height data are attributed with the transformation and [CC BY 4.0 licence](https://creativecommons.org/licenses/by/4.0/). The source records also identify USGS and NOAA terrain, Natural Earth, CC0 material and library notices. This preview confers no agency endorsement or rights to reuse third-party material in unrelated products.

## Delivery format

To meet [static upload limits](https://vercel.com/docs/limits) without changing surface detail, the packer inflates seven grid payloads, computes reversible mixed differences of each unsigned 16-bit height, interleaves signs and separates the bytes. XZ compresses each payload independently when useful. The build helper uses the Python standard library. It restores east and south cumulative sums modulo 65536 and compares each reconstructed input to its SHA-256 digest before writing. Elevations are compared after decompression. The final zlib bytes need not match. All other output files are compared byte for byte to their distribution inputs. Never ship the packaging machinery as public files. Host only the unpacked output.

## Public test

The approved [round](https://sitara-first-signal.vercel.app/), [sandbox](https://sitara-first-signal.vercel.app/hangar.html?parts) and [main menu](https://sitara-first-signal.vercel.app/flight.html) share one Vercel project. The [version log](https://sitara-first-signal.vercel.app/versions.html) links to the separate film. Deploy only the four verified packer outputs from their own directory. Check the file list, expand the site into a fresh local directory, review changes to the digest manifest and run the packaged browser tests before promoting it. The only WebP permitted in the first public pack is a byte match for SHOP.atlas. Generate the 2048 × 1024 title photographs with title_layers in tools/earth_data.py via web_data.py. The three JPEG files are separate from and smaller than the in-flight NASA layers. Check that the existing vehicle, pad, airborne, lunar and planetary data digests are unchanged for a menu update. See [desktop testing](desktop-play.md#reproduce-the-evidence).

For a fresh live check run test/first-signal-live.mjs from web with PUBLIC=1, BASE pointing to the origin without a trailing slash and ART set to a fresh evidence path. It uses a signed-out browser on the real clock, saves a photo and checks the return path. Retain the original results when a cold start fails. A slow page load can occur before the simulator or controls are usable.
