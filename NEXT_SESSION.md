# Handoff · Start M0

**State**. The local starter kit is ready. Implementation has not started. No simulator build or remote deployment exists. The owner will use [the master prompt](MASTER_PROMPT.md) for a separate build run.

**First action**. From the repository root inspect the working tree and run the two tools below. Read [M0 and M1](FIRST_MILESTONE.md) before making changes.

```sh
git status --short --branch
git log -3 --oneline
python3 tools/doctor.py
python3 tools/check_kit.py
```

**First deliverable**. Implement a native C++20 simulation target, command-line trace and CTest checks in `simulation/` for [the supplied circular orbit](tests/fixtures/circular_orbit.json). Check quarter revolution, closure, energy drift and a reduced-speed case. Capture the actual errors. Start a reusable Blender vehicle and tower scene with a scale and socket test. Inspect the first renders. Use real core output in the first available client.

**Parallel path**. Check [ENV-01 and ENV-02](KNOWN_ISSUES.md). A missing editor does not prevent native development, Blender or a local trace viewer. Preserve the UE desktop and live WASM obligations.

**After proof**. Replace this handoff with the latest verified checkpoint, exact launch and test commands, uncommitted changes, an evidence link, the most important open issue and the next runnable change. Commit scoped work and keep building. Do not stop at the first successful test.
