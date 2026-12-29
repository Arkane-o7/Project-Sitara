# Direct a launch film

## Launch continuity

Dawn remains the [tested fallback](http://127.0.0.1:4323/flight.html). The working crew checkout unites 09d1547 with 93bc4ac. The cinematography revision keeps all flight roles accessible. The next optional van exit, additional ground procedures and unrelated internal engineering detail are deferred while the player-operated editor takes priority. No changes to the physical crew or launch progression tests.

On the integrated checkout, run `python3 tools/check_kit.py` and `(cd web && node_modules/.bin/tsc --noEmit)` with prepared inputs. Serve on 4185. In web run `BASE=http://127.0.0.1:4185 ART=../artifacts/verify/film01-launch-look node --experimental-strip-types test/launch-look.mjs`. Inspect `film01-compare.jpg` in artifacts/verify. Both portrait backends show two distinct jets and clear the old plume position as the view changes at tick 1360. The centre luminance lies 60 and 65 code points below the dimmer side on High and Low. Check `film01-launch-look.log` for the actual samples.

Also reviewed the other launch worktree's matched Dawn and wake3 frames at trees, wake-1370 and down-1830, see `film01-wake3.jpg` and its g-ground-wake.log. Both profiles reported 19 matching poses and states in that separate comparison. The new tree shadows, irregular crowns and sustained trail are visible. The branch is undergoing further changes to contact and cost. Keep its independent review active before importing revisions. These checks do not certify the interactive editor or its export.
