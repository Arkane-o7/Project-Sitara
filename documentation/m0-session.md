# Session and transport review

2026-12-27 · “Share command, replay and lighting state through a portable client boundary”. Release native C++20 on Apple M4 Max.

```sh
cmake --build build/native -j6
ctest --test-dir build/native -j4 --output-on-failure
python3 tests/pilot.py build/native/pilot artifacts/flight/pilot.json
npm --prefix web run flight
# In another terminal
cd web && node test/bridge.mjs
```

## Results

The session test first failed on the absent API. The client test failed on the missing pilot executable. All seven native tests now pass. JSON from 19 client transactions matched the native process over loopback exactly. A second client stayed at tick zero. Short snapshot buffers remained untouched. Tests cover unsupported packs, duplicate and past commands, interlocks, a stopped hold, pause and resume, restoration before and after staging, corrupt and truncated records, a failed alternate branch and 100 create/destroy cycles. Final snapshots, event order and save bytes matched at presentation rates of 30, 60 and 144 Hz.

The Sun is computed in the inertial frame from a fictional 05:55 IST epoch and P05–P06 in the [source index](../RESEARCH.md). SLP initial elevation was −8.730°. All 72 hourly samples agreed with a separate P07 series to within 0.6°. The check excludes refraction. Earth shadow currently assumes a point Sun and spherical Earth. No lunar occultation yet.

## Boundary

- [C interface](../simulation/include/sitara/api.h), ABI 1. Callers supply the scenario name, revision, full data checksum, nonzero seed, run ID and required capabilities. Each session owns its state. Call serially. No pointers to internal state are returned.
- Scalar arguments use C types. Snapshot, command and event records are UTF-8 JSON with integer tick IDs encoded as decimal strings. Query the byte count including NUL, allocate on the calling side and copy. Events are append-only in zero-based sequence order. Commands have an increasing sequence and separate issue and action ticks. Rejected immediate commands leave the sequence available for retry.
- ECI axes are fixed at epoch with X over Greenwich, Z north. Angles are radians. Body quaternions are Hamilton wxyz into ECI. SI throughout except rates in multiples of real time, turns in revolutions and peak G in standard gravity units. The primary position is its mass centre. Transform a released asset using its own centre, orientation and station. The landing tick marks the end of inertial tracking. Mach is unavailable above 86 km.
- Replays store the scenario checksum, seed, run, branch, current tick and accepted timed inputs. Integers are decimal ASCII separated by spaces, with the bit pattern of each binary64 argument written as an unsigned integer. A CRC-32 follows the final #. No host byte order or raw memory layout crosses the boundary. Restore reconstructs the complete deterministic state including pending commands. Only install it on success. In-memory checkpoints retain up to 48 phase changes or five-minute boundaries for branching. Seek further back replays from start. Portable files currently replay from tick zero. Model changes require versioning before compatibility can be promised.
- The temporary development transport serves only the local preview on 127.0.0.1:4174. Each tab runs its own native pilot. There is no external endpoint or hosted service. Plain preview on port 4173 does not start the bridge.

## Open

WASM toolchain still downloading. The worker adapter type-checks. Test in the actual browser and UE before claiming client parity. The initial model has a one-week tick range, 65,536 accepted commands per recording and 2,048 pending commands. The current test does not cover all future crew and role states or multi-day save latency.
