# Contributing / 参与方式

**Deposit a sample / 存入样本:** open the form at
https://github.com/rainforest-protocol/the-rainforest-protocol/issues/new?template=deposit-sample.yml

A workflow assigns the next number (from `0002`, strictly increasing) and archives it. Editing your issue updates the same sample in place. Issues missing a required field are skipped.
工作流会自动分配编号（从 `0002` 起严格递增）；编辑同一 Issue 会原地更新；缺必填字段的 Issue 会被安全跳过。

Samples are published under CC-BY-4.0; do not include personal secrets or others' private data.

**Code changes:** run `python3 -B -m unittest -v tests/test_build_archive.py` and `python3 -B scripts/build_archive.py` before a PR.
