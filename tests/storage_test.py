"""Check disk policy with simulated free space. No large allocations."""
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import storage


class StorageTest(unittest.TestCase):
    def test_projected_thresholds(self):
        for gb, status in [(50, "OK"), (49, "WARN"), (30, "WARN"), (29, "STOP")]:
            with self.subTest(gb=gb):
                result = StringIO()
                usage = SimpleNamespace(free=(gb + 5) * storage.GB)
                with patch.object(storage.shutil, "disk_usage", return_value=usage), \
                        redirect_stdout(result), redirect_stderr(result):
                    if status == "STOP":
                        with self.assertRaises(SystemExit) as raised:
                            storage.check_space(".", 5 * storage.GB)
                        self.assertEqual(raised.exception.code, 2)
                    else:
                        storage.check_space(".", 5 * storage.GB, report=True)
                self.assertTrue(result.getvalue().startswith(status))

    def test_does_not_create_output_or_count_nested_directory_twice(self):
        with TemporaryDirectory() as tmp, redirect_stdout(StringIO()):
            root = Path(tmp)
            (root / "assets").mkdir()
            (root / "assets" / "file").write_bytes(b"example")
            with patch.object(storage.shutil, "disk_usage", return_value=SimpleNamespace(free=storage.TARGET)):
                storage.check_space(root / "absent" / "output")
            self.assertFalse((root / "absent").exists())
            self.assertEqual(storage.footprint([root, root / "assets"]), 7)


if __name__ == "__main__":
    unittest.main()
