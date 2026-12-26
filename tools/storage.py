"""Read-only Sitara disk budget report and free-space checks for asset jobs."""
import argparse
import math
import os
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
GB = 1_000_000_000
TARGET, WARN, STOP = 100 * GB, 50 * GB, 30 * GB


def check_space(path, extra=0, *, report=False):
    """Check the filesystem receiving the output, even before its folder exists."""
    target = Path(path).resolve()
    while not target.exists():
        if target == target.parent:
            raise OSError(f"No mounted destination for {path}")
        target = target.parent
    free = shutil.disk_usage(target).free
    remaining = free - extra
    status = "STOP" if remaining < STOP else "WARN" if remaining < WARN else "OK"
    if report or status != "OK":
        print(f"{status}  {target}  |  {free / GB:.2f} GB free, "
              f"{remaining / GB:.2f} GB after estimated writes",
              file=sys.stderr if status != "OK" else sys.stdout)
    if status == "STOP":
        print("Defer large writes to preserve 30 GB free. See STORAGE.md.", file=sys.stderr)
        raise SystemExit(2)


def footprint(paths):
    """Sum file sizes, skipping symlinks and repeated paths or hard links."""
    seen = set()
    total = 0

    def fail(error):
        raise error

    for path in paths:
        if not path.is_dir():
            raise NotADirectoryError(path)
        size = 0
        for directory, _, names in os.walk(path, onerror=fail):
            for name in names:
                file = Path(directory) / name
                try:
                    if file.is_symlink():
                        continue
                    info = file.stat()
                except FileNotFoundError:
                    continue  # Transient build files may vanish during a scan.
                key = (info.st_dev, info.st_ino)
                if info.st_ino and key in seen:
                    continue
                seen.add(key)
                size += info.st_size
        print(f"{size / GB:8.3f} GB  {path}")
        total += size
    return total


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extra-gb", type=float, default=0, help="peak additional GB on destination")
    parser.add_argument("--destination", type=Path, default=ROOT, help="planned output path")
    parser.add_argument("--include", type=Path, action="append", default=[],
                        help="count an additional engine or cache directory (repeatable)")
    args = parser.parse_args()
    if not math.isfinite(args.extra_gb * GB) or args.extra_gb < 0:
        parser.error("--extra-gb must be finite and nonnegative")
    extra = math.ceil(args.extra_gb * GB)
    check_space(args.destination, extra, report=True)
    paths = [ROOT]
    if os.environ.get("UE_ROOT"):
        paths.append(Path(os.environ["UE_ROOT"]).expanduser())
    elif sys.platform == "darwin":
        engine = Path("/Users/Shared/Epic Games/UE_5.9")
        if engine.is_dir():
            paths.append(engine)
    total = footprint(paths + args.include)
    print(f"Counted {total / GB:.3f} GB, projected {(total + extra) / GB:.3f} GB "
          f"against a {TARGET // GB} GB target. Unlisted caches excluded.")
    if total + extra > TARGET:
        print("WARN  Above target. Review duplicated data and stage the job in smaller batches.")


if __name__ == "__main__":
    try:
        main()
    except OSError as error:
        sys.exit(f"Storage check incomplete: {error}")
