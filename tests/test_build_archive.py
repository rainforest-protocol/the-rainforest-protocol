import json
import os
import shutil
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_archive as ba  # noqa: E402


def body(author="Alice", category="Flaw / 缺点", title="T", story="S"):
    return (
        "### Name\n\n%s\n\n### Category\n\n%s\n\n### Title\n\n%s\n\n### Story\n\n%s\n"
        % (author, category, title, story)
    )


class BuildArchiveTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        shutil.copytree(os.path.join(ROOT, "samples"), os.path.join(self.tmp, "samples"))

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def ids(self):
        return [s["id"] for s in ba.load_samples(self.tmp)]

    def test_initial_render_contains_0000_and_0001(self):
        self.assertEqual(ba.render(self.tmp), 2)
        md = open(os.path.join(self.tmp, "SAMPLES.md"), encoding="utf-8").read()
        self.assertIn("## #0000", md)
        self.assertIn("## #0001", md)
        pub = json.load(open(os.path.join(self.tmp, "public", "samples.json"), encoding="utf-8"))
        self.assertEqual([p["id"] for p in pub], ["0000", "0001"])

    def test_new_issue_gets_0002(self):
        self.assertEqual(ba.ingest_issue(1, body(), self.tmp), ("created", "0002"))
        self.assertEqual(self.ids(), ["0000", "0001", "0002"])

    def test_second_issue_increments(self):
        ba.ingest_issue(1, body(), self.tmp)
        self.assertEqual(ba.ingest_issue(2, body(), self.tmp), ("created", "0003"))

    def test_edit_updates_in_place(self):
        ba.ingest_issue(1, body(story="old"), self.tmp)
        self.assertEqual(ba.ingest_issue(1, body(story="new"), self.tmp), ("updated", "0002"))
        self.assertEqual(self.ids(), ["0000", "0001", "0002"])
        s = [x for x in ba.load_samples(self.tmp) if x["id"] == "0002"][0]
        self.assertEqual(s["story"], "new")

    def test_missing_required_field_skipped_without_files(self):
        before = sorted(os.listdir(os.path.join(self.tmp, "samples")))
        self.assertEqual(ba.ingest_issue(5, body(story=""), self.tmp), ("skipped", None))
        self.assertEqual(ba.ingest_issue(6, "no form here", self.tmp), ("skipped", None))
        self.assertEqual(sorted(os.listdir(os.path.join(self.tmp, "samples"))), before)

    def test_reserved_samples_untouched(self):
        orig = open(os.path.join(self.tmp, "samples", "sample-0001-founder.json"), "rb").read()
        ba.ingest_issue(1, body(), self.tmp)
        now = open(os.path.join(self.tmp, "samples", "sample-0001-founder.json"), "rb").read()
        self.assertEqual(orig, now)


if __name__ == "__main__":
    unittest.main()
