"""Local, expiring protection against focus changes and heavy Sitara jobs."""
from datetime import datetime
from pathlib import Path
import argparse
import math
import time

MARKER = Path(__file__).resolve().parents[1] / ".local" / "quiet-until"


def deadline():
    try:
        return float(MARKER.read_text().strip())
    except FileNotFoundError:
        return 0.0


def status():
    end = deadline()
    if end > time.time():
        return ("Sitara quiet hours until " + datetime.fromtimestamp(end).astimezone().isoformat(timespec="minutes")
                + ". The owner is gaming. Defer all windows, cursor/keyboard control, audio, "
                  "captures, GPU jobs, packaging and heavy builds. Do not retry or bypass. "
                  "Continue with lightweight text work or small single-worker checks only.")
    return ""


def defer_heavy_job():
    message = status()
    if message:
        raise SystemExit(message)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="exit nonzero while a job should be deferred")
    group.add_argument("--hours", type=float, help="set quiet hours from now, or 0 to end early")
    args = parser.parse_args()
    hours = args.hours
    if args.check:
        return defer_heavy_job()
    if hours is not None:
        if not math.isfinite(hours) or hours < 0:
            parser.error("Use a finite nonnegative duration.")
        if hours == 0:
            MARKER.unlink(missing_ok=True)
        else:
            end = time.time() + hours * 3600
            try:
                datetime.fromtimestamp(end)
            except (ValueError, OverflowError, OSError):
                parser.error("Quiet hours must end at a valid local date.")
            MARKER.parent.mkdir(parents=True, exist_ok=True)
            tmp = MARKER.with_suffix(".tmp")
            tmp.write_text(str(end)+"\n")
            tmp.replace(MARKER)
    print(status() or "Sitara quiet hours inactive.")


if __name__ == "__main__":
    main()
