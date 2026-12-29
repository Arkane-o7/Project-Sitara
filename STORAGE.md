# Sitara storage budget

Develop on the existing internal drive. **Target 100 GB total**, including Unreal Engine. No hardware purchase, paid cloud storage or additional machine is assumed. Use decimal GB. The allocations are estimates to rebalance after measuring actual builds.

| Category | Target | How to keep the working set small |
| --- | ---: | --- |
| Unreal installation | 50 GB | Use one compatible engine. Check [installation options](https://dev.epicgames.com/documentation/en-us/unreal-engine/install-unreal-engine) and the size estimate. Defer unnecessary platform support, samples and debug symbols. |
| Vehicles, interiors and launch infrastructure | 8 GB | Preserve Blender recipes, original sources and reusable parts. Instance repeated hardware. Generate requested levels of detail on demand. |
| Earth and terrain | 8 GB | Keep a modest offline globe. Fetch high-resolution regions around Sriharikota, the relevant Indian coast and recovery area in bounded, licensed tiles. |
| Textures and materials | 6 GB | Share materials, compress by target, use mipmaps and reserve 4K maps for nearby detail that visibly benefits. |
| Audio | 2 GB | Keep original rights-cleared sources and generate compressed delivery variants as needed. |
| Derived data, shaders and intermediates | 15 GB | Reuse the current working cache. Include external project-specific cache use and transient builds in estimates. |
| Packaged builds and review captures | 8 GB | Produce one target at a time, preserve the working build and retain concise proof of each review. |
| Source, Git history, tooling and metadata | 3 GB | Use pinned dependencies, scripts, references and hashes. Keep large reproducible outputs out of Git. |
| **Total** | **100 GB** | **A planning target. Measure the peak before starting a job.** |

## Check before writing

Run from the project root on resume, before a major download, import, cook, cache rebuild, build or video export, and after a large job. For example, the second command forecasts 8 GB of additional writes without allocating them.

```sh
python3 tools/storage.py
python3 tools/storage.py --extra-gb 8 --destination build
```

Count the temporary archive, extraction, old and new outputs, cache growth and any concurrent installer in the **peak additional** estimate. Use the launcher's remaining requirement for an unfinished engine install. Check every output volume. If size is unknown, inspect metadata or try a small sample and split the job into bounded batches. Recheck before each batch. Keep the most recent measured footprint and outstanding large jobs in the handoff.

| Condition after projected writes | Action |
| --- | --- |
| Below 30 GB free | **Stop large writes.** The check exits 2. Notify the owner, leave work recoverable and continue lightweight tasks. Resume large operations only after a fresh check clears the threshold. |
| 30 GB to below 50 GB free | **Warn the owner.** Defer optional downloads and captures. Reduce or split the job and recheck before continuing. |
| 50 GB or more free | Proceed within the planned budget. |
| Over 100 GB projected footprint at any free-space level | Flag the overage and optimize first. Rebalance categories, reuse or regenerate content and report any remaining overage. The free-space stop always takes priority. |
| Unable to measure | Report incomplete coverage and check the actual destination before heavy work. |

The report sums logical file sizes under the repository including ignored files and Git. It includes the engine under `UE_ROOT` if set, otherwise the standard shared UE_5.9 folder on this Mac when present. Add `--include PATH` for each additional relevant engine or cache directory. Only count directories that belong to this project. External caches, unrelated installations and unlisted paths are outside the total. Links and shared filesystem blocks can affect estimates. Actual free space is read separately from the destination filesystem.

The Blender export, web data preparation and missing Earth-layer downloads check destination space before writing. These use conservative allowances for the current small assets. Reassess the allowance when data sizes change. Native builds, npm, external installers, Unreal and other tools need the explicit preflight above. This is a preflight check, not continuous monitoring or a system quota. It cannot stop an already running installer. Run `python3 tests/storage_test.py` to check thresholds without filling the disk.

## Housekeeping

Prefer avoiding duplicates in the first place. At a checkpoint, review generated files and reclaim only stale, ignored, reproducible Sitara outputs made by the current workflow, after a tested replacement exists and no job is using them. Keep sufficient evidence and a documented rebuild path. Report what was removed and space recovered. The checker itself deletes nothing.

Preserve source art, working models, saves, replays, Git history, active builds, unique evidence, downloaded originals without a recovery path and all unrelated data. Never blanket-clean the checkout, purge shared caches or change a shared engine installation automatically. Leave ambiguous files in place. Keep flight physics, visual accuracy, offline play and platform goals intact.

### Archived ground checks

On 28 December 2026 UTC we consolidated 2,467 identical, inactive screenshots in the local flp, tour and wheel verification directories. Hard links retained all review paths and reclaimed 1,342,493,734 bytes. The ignored local `artifacts/verify/archive-identical-20261228.tsv` records each previous name, identical source, digest, length and original timestamp. Treat these directories as immutable. Write new captures and copies to fresh folders. Never overwrite individual files in these historical directories.

The Unreal launcher estimates a repeated offscreen ground test from two copies of its full frame count at five bytes per pixel, 500 kB per JSON report and a further 3 GB for logs, saves and cache growth. A 132-frame capture at 1280 × 720 forecasts 4.349 GB. This size estimate requires a completed run in that resolution's output directory, with no rebuild, material generation or packaging. For a cold run or general launch retain at least 8 GB. Project and free-space limits still apply. Check the whole checkout from its outer root when using nested worktrees.

The temporary Unreal stage at `desktop/Saved/StagedBuilds/Mac/Sitara.app` was redundant after packaging. On 28 December 2026 UTC both game copies passed the package and signature checks. Comparing all 64 entries and all 31 regular file digests established that the output was identical to `artifacts/package/mission-4c7c3b5/Mac/Sitara.app`. With no process using the stage, removing only that generated copy reclaimed 967,495,620 bytes. The preserved archive passed verification again. The local evidence is `artifacts/verify/packaging-staging-mission-4c7c3b5.tsv` in the test checkout. To reproduce, run `tools/package_game.py` on the same sources or restore that temporary stage with ditto from the archived app.

A second comparison of inactive browser test captures consolidated 1,969 more repeated images (584,037,272 bytes). The local `artifacts/verify/shots-identical-20261228.tsv` lists paths relative to the outer checkout. This pass excluded applications, packages, flight data, references, saves and active captures. It compared bytes and metadata before linking, checked open files and verified the content at every changed path. Keep old test paths read-only and always assign new output directories.

On 28 December 2026 UTC the launcher's completed jobs had left 1,346 redundant numbered PNGs directly inside the two Unreal screenshot staging directories. Their preserved test counterparts under `artifacts/ue` all matched by filename, size, full bytes and digest with a matching suite log. With no active game or open handles, only those ignored temporary PNGs were removed, then all retained copies were verified again. Reclaimed 756,269,550 bytes. The local audit `artifacts/verify/ue-intermediate-doubles-20261228.tsv` in the test checkout lists the two paths, hash, size and original time. Copy the indicated verified PNG back if a temporary file is needed. `tools/desktop.py` requests fresh frames on every run. No recordings, unique captures, nested folders, game data or saves were removed.

### Repeat room captures

On 28 December the editor completed the 58-position room tour at High 1312×738 and Low 1120×630. The launcher now checks both completion logs, the UE 5.9 command, quality, resolution, contiguous JSON and matching PNG dimensions before applying the warm estimate to this suite. At least 58 previous observations are required. The estimate uses the **new** frame count. Each 84-frame pass at those sizes allows 3.897 GB or 3.677 GB including two copies, headers, snapshots and 3 GB headroom. Recheck the reported forecast before starting. A new `--proof-label` saves separate evidence within the original directory. A cold run, build, materials and packages retain their separate allowances. The label does not permit an existing proof directory to be overwritten.

### Room and earlier visual checks

28 December 2026 UTC. A further 6,459 inactive PNGs from completed reviews shared 2,188,607,121 bytes of identical content. An additional hard link preserves every review path. The audit compared full bytes, SHA-256, permissions, owner, group and extended attributes, checked for open handles, excluded active output folders and checked every path after replacement. Files with different data were left alone. The test checkout's ignored `artifacts/verify/paired-views-identical-20261228.tsv` retains both names, digest, size, time and original inode. Keep these review directories immutable. Use a new proof label or a fresh output path on reruns. The outer footprint fell from 94.031 GB to 91.851 GB and free space rose to 53.64 GB.

The 202-position room proof forecasts 5.158 GB for warm High 1312 × 738 and 4.627 GB for Low 1120 × 630, run separately. Round up to 5.2 and 4.7 GB respectively. Use the current launcher for the exact frame count. Keep the general and cold allowances above for other paths.

### Inactive browser extractions

29 December 2026 UTC. The 8 GB editor allowance would have taken the project to 100.92 GB. I checked 27 inactive Web-01 through Web-07 extractions against their ZIPs. After comparing the static models and images by name, full bytes, digest, permissions, owner, group and extended attributes, I consolidated 358 duplicate files with hard links. This preserved all paths and saved 1,725,564,728 bytes. The outer count fell to 91.207 GB including Unreal and the external capture folder, with 57.19 GB free. The 8 GB launch allowance still projects below 50 GB free so use one suite at a time.

The ignored audit `artifacts/verify/archives-01-07-identical-20261229.tsv` in the test checkout records the originals, linked paths, lengths, times, digests and original inodes. The pass excluded open files, new packages, executables, flight data, source assets and every ZIP. All changed paths passed a final digest comparison. Treat the historical extractions as read-only. To change a file, extract its ZIP to a fresh folder.

### Closed camera and browser comparisons

On 29 December 2026 UTC the measured project total reached 92.048 GB, which would put the next 8 GB cold editor job over budget. I consolidated 1,786 byte-identical PNG copies in closed, ignored test directories using hard links. This saved 512,850,707 logical bytes while retaining all paths. With the current browser checks in progress the new combined count was 91.585 GB. The local audit in the test checkout at `artifacts/verify/checked-frames-20261229.tsv` records the identical sources, previous inodes, lengths, timestamps and SHA-256 digests. The check covered full bytes and matching permissions, group, owner and extended attributes. It excluded open folders, active test sequences, packages, source assets and flight recordings. Treat those historical copies as immutable. Choose fresh folders and labels. Copy from the recorded source into an independent new file before editing a historical image.

### Superseded editor compilation

On 29 December 2026 UTC I verified the standalone Mac fallback with `python3 tools/package_game.py --verify-only --output artifacts/package/mission-4c7c3b5` and the newer UE 5.9 editor build with both entry runs. No active Unreal job or open main desktop files were present. I reclaimed 1,122,513,128 bytes in the main checkout from 28 older Mach-O object files and one Clang precompiled header under `desktop/Intermediate/Build/Mac/arm64`. All were ignored, single-link generated editor intermediates with compiler response files and matching tested successors in the development checkout. No game compilation files, linked libraries, source code, packages, saves or user files changed. Rebuild with `python3 tools/desktop.py --mute --build` after checking budget and quiet hours. The local test checkout audit `artifacts/verify/obsolete-mac-editor-intermediates-20261229.tsv` retains names, sizes, timestamps and hashes of both sets.

### Preflight image comparison

On 29 December 2026 UTC, 360 closed test directories included 2,465 matching PNG copies. We preserved all paths, verified equal bytes, SHA-256, ownership, permissions, group and extended attributes, excluded open files and shared their storage through hard links. The logical saving was 723,265,696 bytes. The following count was 91.564 GB including the engine and local game recordings. The untracked audit in the test checkout is `artifacts/verify/checked-preflight-frames-20261229.tsv`. Preserve these images as read-only evidence and use fresh directories for future checks. No installed application, live served site, flight recording, source asset or package changed.

### Closed Mac game objects

29 December 2026 UTC. The cold 8 GB editor allowance put the project over target. In the main checkout, the superseded 4c7c3b5 Game link had 28 ignored, local ARM64 objects and two Clang PCH outputs. Before removal, I checked ownership, compiler response paths, linked object names, file headers, link count, dates, obsolescence against newer desktop sources, ignored status, open files and build processes. The dry run wrote a per-file path, inode, size, mtime and digest. I repeated the checks and required the same manifest before removing only those 30 files. Running the same UE build can regenerate them. Leave linker responses, editor work, archives, captures and the engine in place.

Both game executables have the same UUID and identical contents through the signature offset at 488002512. The separate signatures differ. The archive passed `python3 tools/package_game.py --verify-only --output artifacts/package/mission-4c7c3b5` before and after. Both full executable hashes were unchanged. Reclaimed 944,695,312 logical bytes. Count went from 92.355 to 91.410 GB including UE and the separate movies directory. See `artifacts/verify/closed-game-20261229.tsv` and `road25-signed.log`, `road26-audit.log`, `road26-reclaim.log` and `road26-verify.log` in the test worktree. Repeat a fresh peak forecast before any native job, including writes from concurrent checkouts.

### Closed comparisons and temporary Mac payload

29 December 2026 UTC. The new extraction pushed the cold-editor forecast above 100 GB. I checked 206 inactive, ignored comparison directories for identical existing proofs. The per-path audit is `artifacts/verify/early-regressions-20261229.tsv` in the test checkout. I matched SHA-256, full bytes, owner, permission and extended attributes, skipped active files and kept every path. A hard link now replaces each of 2,134 identical copies, freeing 725,805,692 logical bytes. See `house11-survey.log` and `house11-preserve.log`. Keep these archived outputs immutable. Always use a fresh evidence directory.

The signed 4c7c3b5 fallback contains the same 24 payload files as the earlier temporary Mac staging directory. The original build is superseded and the application stage was already gone. Rechecked the signature, inactive status, paths, ignore rules, file ownership and exact byte hashes. Removed only the 22 duplicate staging files under `desktop/Saved/StagedBuilds/Mac/{Engine,Sitara}`. This recovers 477,993,401 bytes. The notices, command line, manifests, cooked content, engine and standalone app remain. Verified every preserved payload against its hash and ran `tools/package_game.py --verify-only --output artifacts/package/mission-4c7c3b5` again. See `closed-ue-stage-20261229.tsv` and `house12-{audit,reclaim}.log`. A future run of the packaging tool recreates the stage.

### Preserving crew and comparison frames

29 December 2026 UTC. Replaced 650 identical inactive PNG copies across 157 closed proof directories with hard links, preserving each path and recovering 379,559,426 bytes. The second pass compared each eligible static image and model from eight inactive Web-08 through Web-10b test extractions with the ZIP member and build index. It consolidated 112 identical copies, saving 574,493,696 bytes. No server directory, executable, receipt, ZIP, unique frame or source asset was changed. The manifests in the test worktree are `artifacts/verify/closed-rehearsals-20261229.tsv` and `archives-08-10b-identical-20261229.tsv`. See house13 and house14 audit and preserve logs for the two separately reviewed digests. Both passes compared bytes, SHA-256, owner, permissions, attributes, ignored status and open handles before replacement and rechecked each resulting path. Use fresh evidence folders for future runs and fresh extractions for any editing.

### Repeated preparation tests and shader copies

29 December 2026 UTC. The matching-frame audit covered 84 closed Web-11b and earlier comparison folders. It matched 507 exact copies and kept every path with hard links (263,607,755 bytes). Treat the evidence as immutable. See `artifacts/verify/web-rehearsal-20261229.tsv` and house15 logs in the preparation checkout.

The 4c7c3b5 Mac cook left the same four SM5 and SM6 shader files in three locations. Verified the standalone package before and after and retained all four cooked archives under `desktop/Saved/Cooked/Mac/Sitara/Content` in main. The eight redundant generated copies under `Metadata/ShaderLibrarySource` and `desktop/Saved/Shaders` had identical SHA-256, full bytes and extended attributes, predated the signed package and were inactive, ignored and superseded. Rechecked a dry-run manifest before removal. This recovered 440,493,074 bytes. See `artifacts/verify/obsolete-mac-shader-copies-20261229.tsv` and house16 logs. The preserved content and manifest map every path. A Mac cook with `tools/package_game.py` recreates these intermediate files.

The first preparation runs reserved 8 GB each. The High 1280 × 720 proof directory measured 39 MiB for 45 views. Warm repeats reserve 3 GB plus two conservative frame sets as for the room checks. The actual High estimate is 3,459,720,000 bytes. For the outer forecast use at least 3.6 GB at this size, individually. The launcher requires a previous complete, clean, muted 5.9 offscreen preparation run with matching native archive, dimensions, graphics tier, log markers, count, PNG headers and JSON files. Cold and unrelated launches retain at least 8 GB. Negative checks in `tests/desktop_suites.py` include wrong tier and pilot, failed or partial captures and conflicting selections.

Another closed-output pass covered 113 inactive comparison directories in main and the test worktree, including historical suit and tower variants. After dry-run review, checked contents, metadata, ignore status and inactivity again and hard-linked 417 exact image and geometry duplicates. Every path passed the post-write digest check. This saved 810,134,748 bytes, bringing free space back above 50 GB. Preserve the historical files as read-only. Never rebuild into these directories. The audit trail is `artifacts/verify/previous-variants-20261229.tsv` with house17b-audit and house17-preserve in the test worktree.

For house18, rechecked 424 generated working PNGs against byte-identical proof images from rc30, prepue10, prepue13 and prepue15. Required complete proof sets, matching content and PNG signatures, ignored paths, the same owner, no open files and an idle editor. Removed only those working duplicates from the test checkout's desktop/Saved/Screenshots and verified all retained evidence against the reviewed hashes. This saved 240,121,356 bytes. See `artifacts/verify/render-stage-18.tsv` and `house18-reclaim.log`. The project, engine and additional movie folder counted 91.898 GB after the following Low recovery run.

House19 checked the five older muted offscreen demonstrations whose log identified a matching working directory by the generated ID. Both copies matched across run.txt, history.jsonl and views.jsonl. Verified all images individually, excluded existing hard links, required idle files and processes, then removed 348 working PNGs and five duplicate test histories only. All 353 proof copies verified again, saving 335,733,604 bytes. All saved games remain. See `artifacts/verify/render-stage-19.tsv` and `house19-reclaim.log`.

House20 compared 231 closed sets of Web and UE review images. The test checkout's `artifacts/verify/closed-preparation-20261229.tsv` records 758 exact copies with verified path, owner, mode, extended attributes and equal content. After a dry run and an inactivity check, linked these to their counterparts and verified all hashes and paths. This saved 407,729,763 bytes. Treat those archived proofs as read-only. See house20-audit and house20-preserve.

The first pose31 forecast reached 100.032 GB. House21 verified the static assets in the two inactive Web-11 and Web-11b test worktree package folders, separately from the extractions serving ports 4201 and 4202. Checked ZIP members, digests in the build index, open files and running server directories. Linked 16 duplicate assets, saving 89,126,444 bytes. Every preserved path passed the follow-up digest review. The record is `artifacts/verify/archives-11-unserved-20261229.tsv` in the test worktree. Extract to a fresh directory for changes. Do not write to the old packages.

House22 verified 69 closed demonstration directories against generation logs and paired working captures. After dry-run review and an inactivity check, linked 318 byte-identical history, view and PNG copies with matching metadata. Verified all original paths. Saved 279,263,613 bytes. See `artifacts/verify/closed-histories-20261229.tsv`, house22-audit and house22-preserve in the crew worktree. Preserve these closed runs as read-only. Kept the Mac target's required resources and all saved games unchanged.

### Director evidence · 29 December

After the independent comparisons, reviewed the inactive, ignored PNG and ZIP evidence generated by film01–61 under .local/crew-loop/artifacts/verify. Verified regular files, owner, attributes, no open handles, all ZIP CRCs or PNG signatures, equal bytes and SHA-256. Checked the manifest, replaced only redundant copies with hard links and verified the retained hashes and shared file IDs. This kept every evidence path and consolidated 232 duplicate pictures and 14 repeated archives, saving 397,167,009 bytes by the project counter. Counted 96.452 GB including Unreal and the extra movie folder afterward. See film-archives-closed.tsv and film64-review.log and film64-link.log in the verification folder. Earlier comparison reports refer to independently generated files before consolidation. Keep archived evidence immutable. Reproduce with the commands in [Director](documentation/director.md) under a fresh ART name.

### Redundant Mac test archive

On 29 December 2026 UTC the outer project reached 97.633 GB. Compared the superseded before-systems test copy with the retained dawn Mac archive in artifacts/package. Rechecked both signed packages, ignored status, inactivity, owner, permissions, extended attributes, exact bytes, digests and the complete inventory. The ignored .local/crew-loop/artifacts/verify/film83-archive.json records all 32 files. Removed only that obsolete duplicate, equal to 955,688,268 logical bytes. Rechecked every retained digest and the signature. See film83-check.log and film83-verified.log. If needed, reproduce the redundant directory from the retained archive with `ditto artifacts/package/dawn artifacts/package/before-systems` after a forecast. Kept all other application packages. The new count was 96.990 GB with concurrent writes. The filesystem reported 43.64 GB free, so the storage warning still applies.

### Closed picture evidence

The outer count reached 98.965 GB on 29 December 2026 UTC. Audited inactive browser and Unreal test images against one another in the main and crew checkouts. Verified ignored paths, regular files, ownership, permissions, extended attributes, no open handles, byte comparisons and SHA-256. Hard-linked 3,113 exact duplicate PNG and JPEG captures to their matching closed test counterparts. Verified every resulting path and digest. Saved 1,289,067,272 logical bytes. Excluded running builds, apps, packages, flight records, audio and reference originals. The selection manifest is .local/crew-loop/artifacts/verify/film103-pictures.tsv. These captures are immutable. Always repeat tests with fresh output paths. Count after the pass was 97.427 GB. With 42.87 GB free, keep forecasting before heavy writes.

### Inactive handoff archives

On 29 December 2026 UTC compared the 11 inactive Web-03b, 04, 05, 06, 07, 08, 09, 10, 10b, 11 and 11b delivery ZIPs in the crew worktree against the copies kept in main. Verified ignored status, ordinary files, ownership, permissions, extended attributes, no open handles, ZIP CRCs, identical bytes and SHA-256. Hard-linked the redundant copies, verified both paths and all hashes, saving 393,397,138 logical bytes. All archives remain available. Treat both paths as immutable. No extracted package, running server or signed app changed. The manifest is .local/crew-loop/artifacts/verify/film116-zip.tsv with film116-audit.log and film116-link.log. Use tools/package_web.py with the respective revision and a fresh output name to reproduce. Count afterward was 98.028 GB with 42.01 GB free.

### Horizon browser packages

On 29 December 2026, verified four independent offline builds from Web-14 through Web-14d. Kept each ZIP and serving directory under artifacts/package in the main checkout. Removed only this run's redundant staging copies in .local/mission-light/artifacts/package after comparing full directory contents, ZIPs, site indices and checksums. Checked ignore rules, ordinary files, ownership, links, server arguments and open files. All 272 retained files passed SHA-256 rechecks. This released 574347971 bytes. See 14c-staging.log and 14d-staging.log in the feature checkout's artifacts folder. The outer total after the film checks was 98.385 GB including Unreal and the movie folder, with 41.74 GB free. The space warning and native capture reserve still apply.

### Cobalt capture review

On 29 December 2026 the outer count reached 98.901 GB. Consolidated 2,218 identical closed browser test outputs in the old arm, launch, surface and mission lighting test folders. Each pair passed ignored-path, owner, mode, extended-attribute, regular-file, idle, SHA-256 and byte checks. Hard links preserve all names, including identical test ZIP payloads. The ignored mission-light artifacts/identical15.tsv records both names, digest, size, prior timestamp and inode pair. Never overwrite those historical outputs. Run tests into a fresh ART directory. No packages, originals, application files or flight recordings were removed. Saved 1,454,311,444 logical bytes. The next count was 97.482 GB with 42.08 GB free.

### Web-16 browser handoff

On 29 December 2026, Web-16 Cobalt's main-checkout ZIP passed a SHA-256 comparison and archive CRC. Every extracted delivery file in main and the lighting checkout matched its archived bytes. Kept the main ZIP and server folder, removed only this job's ignored duplicate staging copies in the lighting checkout (143,658,661 bytes). The subsequent whole-project tally including UE and review movies reached 98.947 GB. The 0.75 GB follow-up allowance fits. The 4 GB Unreal build allowance does not.

The same ZIP, CRC, file-by-file and ignore checks applied to this run's Web-16b delivery. Kept the main archive and serving folder, removing only 143,661,880 redundant staging bytes. After the two motion comparisons and audio exports, the count including the engine and local review movies was 99.302 GB with 39.46 GB free. Recheck the outer checkout before further jobs.

### Film evidence and old staging assets

29 December 2026 UTC. The crew worktree reached an outer count of 98.946 GB including Unreal, before the next movie renders. In the inactive film62 through film158 test folders, checked exact files, owners, modes, attributes, SHA-256, image signatures or archive CRCs, ignore rules and open handles. Replaced 378 duplicate test outputs with hard links, keeping every path and verifying each digest again. That recovered 510,566,383 counted bytes. The audit is under .local/crew-loop/artifacts/verify/film159-matches.tsv. Always use a fresh ART folder.

The count later reached 99.154 GB. In the same worktree compared the inactive Web-12 Director, Web-13 Movie and Web-15 Departure staging folders against their complete original ZIPs, inventories and site indices. Checked the server commands, open handles, ignored paths, owners, modes, flags, attributes and exact bytes of static assets. Linked 42 duplicate assets, recovering another 194,454,336 counted bytes. Rechecked all three packages against the ZIPs after linking. See film165-staging.tsv and film165b-linked.log. The three running extractions under artifacts/verify, all ZIPs and all source files stayed independent. To restore a separate copy, extract its ZIP to a new folder after a storage check. With concurrent writes the next full count was 99.108 GB and 39.65 GB free. Continue forecasting small batches.

The same comparison on 29 December included the inactive Web-17 staging site. It verified the existing three-way groups against film165-staging.tsv, verified every file and original ZIP again, then shared 21 identical, inactive static assets totalling 97,227,168 bytes in the fourth staging tree. Review artifacts/verify/film183-{stages.py,staging.tsv,static.log} in .local/crew-loop. Keep these staging trees immutable. Re-extract the matching ZIP into a new directory for modifications. The active film168 extraction on 4334, comparison images, authored files and all archives were left independent.

### Inactive Mac verification copies

29 December 2026 UTC. At 99.664 GB counted, the older Mac archives artifacts/package/local and artifacts/package/focus in main had the same complete inventory of 32 regular files. The separate mission-4c7c3b5 replacement already had a [tested muted launch](documentation/mission-light.md), with its newer editor mismatch recorded there. Checked the three packages, both old trees' ignored status, owner, links, flags, modes, extended attributes, inactivity, byte comparisons and every SHA-256. Preserved both old archives and launchers. Shared the ten identical immutable files larger than 1 MB across the two old archives. This saved **952,492,196 logical bytes** against the project budget. Actual free space changes with APFS and other work. Verified each byte digest, matching paths, permissions and both deep strict signatures again before and after removing the temporary duplicate links. Evidence in .local/crew-loop/artifacts/verify/film189-{archive.json,control.log,verified.log,share.py}. These are sealed snapshots. Use a fresh output folder for any future packaging, signing or modifications. For an independent copy, use `ditto artifacts/package/local artifacts/package/new-name` after the space check. No other archive, engine install or project source shared these files.
