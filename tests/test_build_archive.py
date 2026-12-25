import json
import os
import shutil
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_archive as ba  # noqa: E402


def body(author="Alice", category="Flaw / 缺点", title="T", story="S", handle="@alice"):
    return (
        "### Name\n\n%s\n\n### Handle\n\n%s\n\n### Category\n\n%s\n\n### Title\n\n%s\n\n### Story\n\n%s\n"
        % (author, handle, category, title, story)
    )


class BuildArchiveTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        shutil.copytree(os.path.join(ROOT, "samples"), os.path.join(self.tmp, "samples"))

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def ids(self):
        return [s["id"] for s in ba.load_samples(self.tmp)]

    def test_initial_render_contains_1_and_jsonl(self):
        self.assertEqual(ba.render(self.tmp), 1)
        md = open(os.path.join(self.tmp, "SAMPLES.md"), encoding="utf-8").read()
        self.assertIn("## #1:", md)
        pub = json.load(open(os.path.join(self.tmp, "public", "samples.json"), encoding="utf-8"))
        self.assertEqual([p["id"] for p in pub], ["1"])
        self.assertEqual(len(pub[0]["sha256"]), 64)

        jsonl_lines = open(os.path.join(self.tmp, "dataset", "samples.jsonl"), encoding="utf-8").read().splitlines()
        self.assertEqual(len(jsonl_lines), 1)
        obj = json.loads(jsonl_lines[0])
        self.assertEqual(obj["id"], "1")
        self.assertEqual(obj["license"], "CC-BY-4.0")
        self.assertEqual(len(obj["sha256"]), 64)

    def test_new_issue_gets_2(self):
        self.assertEqual(ba.ingest_issue(1, body(), self.tmp), ("created", "2"))
        self.assertEqual(self.ids(), ["1", "2"])

    def test_second_issue_increments_to_3(self):
        ba.ingest_issue(1, body(), self.tmp)
        self.assertEqual(ba.ingest_issue(2, body(), self.tmp), ("created", "3"))

    def test_edit_updates_in_place(self):
        ba.ingest_issue(1, body(story="old"), self.tmp)
        self.assertEqual(ba.ingest_issue(1, body(story="new"), self.tmp), ("updated", "2"))
        self.assertEqual(self.ids(), ["1", "2"])
        s = [x for x in ba.load_samples(self.tmp) if x["id"] == "2"][0]
        self.assertEqual(s["story"], "new")
        self.assertEqual(s["handle"], "@alice")
        self.assertEqual(len(s["sha256"]), 64)

    def test_missing_required_field_skipped_without_files(self):
        before = sorted(os.listdir(os.path.join(self.tmp, "samples")))
        self.assertEqual(ba.ingest_issue(5, body(story=""), self.tmp), ("skipped", None))
        self.assertEqual(ba.ingest_issue(6, "no form here", self.tmp), ("skipped", None))
        self.assertEqual(sorted(os.listdir(os.path.join(self.tmp, "samples"))), before)

    def test_reserved_founder_sample_untouched(self):
        orig = open(os.path.join(self.tmp, "samples", "sample-1-founder.json"), "rb").read()
        ba.ingest_issue(1, body(), self.tmp)
        now = open(os.path.join(self.tmp, "samples", "sample-1-founder.json"), "rb").read()
        self.assertEqual(orig, now)


if __name__ == "__main__":
    unittest.main()
