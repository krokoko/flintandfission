"""Exercise the weekly issue contract without contacting external sites."""
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import Mock, patch

HERE = Path(__file__).parent
check_links = runpy.run_path(str(HERE / "quality-files.py"))["check_links"]
PAGE = "https://flintandfission.com/article"


class LinkCheck(unittest.TestCase):
    def check_status(self, statuses, expected):
        probe = Mock(side_effect=lambda url: statuses[url])
        with tempfile.TemporaryDirectory() as directory:
            doc = Path(directory) / "links.md"
            doc.write_text("[private](http://127.0.0.1:8787/)\n" +
                           "".join(f"[one]({url}) [duplicate]({url})\n" for url in statuses))
            with patch.dict(check_links.__globals__, http_status=probe), \
                    patch.object(Path, "read_text", return_value=PAGE), \
                    redirect_stdout(StringIO()), redirect_stderr(StringIO()):
                try:
                    check_links([doc])
                except SystemExit as error:
                    self.assertEqual(error.code, expected)
                else:
                    self.assertEqual(expected, 0)
            self.assertCountEqual([call.args[0] for call in probe.call_args_list], statuses.keys())

    def test_only_reviewed_access_blocks_are_warnings(self):
        for code in (403, 429):
            self.check_status({PAGE: code}, 0)
            self.check_status({PAGE + "-new": code}, 1)

    def test_reviewed_page_can_still_disappear(self):
        self.check_status({PAGE: 404}, 1)
        self.check_status({PAGE: 410}, 1)

    def test_outage_preserves_previous_issue_state(self):
        for problem in ("connection timed out", 503, 502):
            self.check_status({PAGE: problem}, 2)

    def test_confirmed_failure_takes_precedence(self):
        self.check_status({PAGE: 404, PAGE + "-new": "timeout"}, 1)

    def test_success(self):
        self.check_status({PAGE: 200}, 0)


if __name__ == "__main__":
    unittest.main()
