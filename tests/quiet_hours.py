"""Check deferral without launching an app or touching the real quiet period."""
import contextlib
import io
from pathlib import Path
import re
import runpy
import sys
import tempfile
from unittest.mock import patch

tools = Path(__file__).resolve().parents[1] / "tools"
sys.path.insert(0, str(tools))
import quiet


def set_hours(hours):
    with patch.object(sys, "argv", ["quiet.py", "--hours", str(hours)]), contextlib.redirect_stdout(io.StringIO()):
        quiet.main()


def check():
    quiet.defer_heavy_job()
    set_hours(4)
    until = quiet.deadline()
    with patch.object(quiet.time, "time", return_value=until):
        quiet.defer_heavy_job()
    with patch.object(sys, "argv", ["quiet.py", "--check"]):
        try:
            quiet.main()
        except SystemExit as exc:
            assert "Sitara quiet hours until" in str(exc), exc
        else:
            raise AssertionError("The CLI should defer external tools")
    jobs = [("desktop", "--probe"), ("desktop", "--packaged"), ("desktop", "--build"),
            ("package_web", "quiet-trial"), ("package_game",), ("assets",), ("desktop_data",), ("web_data",), ("flight_bench", "proof")]
    with patch("subprocess.Popen", side_effect=AssertionError("Unexpected subprocess")):
        for name, *flags in jobs:
            path = str(tools / (name + ".py"))
            with patch.object(sys, "argv", [path, *flags]):
                try:
                    runpy.run_path(path, run_name="__main__")
                except SystemExit as exc:
                    assert "Sitara quiet hours until" in str(exc), exc
                else:
                    raise AssertionError(name)
    set_hours(0)
    quiet.defer_heavy_job()
    with patch.object(sys, "argv", ["quiet.py", "--check"]):
        quiet.main()
    tests = tools.parent / 'web/test'
    count = 0
    for path in tests.glob('*.mjs'):
        if path.name == 'browser.mjs':
            continue
        text = path.read_text()
        assert not re.search(r"""['"]playwright['"]|chromium\.launch""", text), path
        if 'await openBrowser()' in text:
            assert "import {openBrowser} from './browser.mjs'" in text, path
            count += 1
    assert count >= 44
    print("PASS quiet hours,", len(jobs), "jobs,", count, "guarded browser suites, automatic expiry and early end")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp, patch.object(quiet, "MARKER", Path(temp) / "until"):
        check()
