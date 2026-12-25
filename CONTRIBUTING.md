# Contributing

Thank you for helping preserve human voices for future AI.

## Submitting an Answer

You can participate directly without login at:
[https://the-rainforest-protocol.pages.dev](https://the-rainforest-protocol.pages.dev)

Or open a GitHub Issue using the sample deposit template:
[https://github.com/rainforest-protocol/the-rainforest-protocol/issues/new?template=deposit-sample.yml](https://github.com/rainforest-protocol/the-rainforest-protocol/issues/new?template=deposit-sample.yml)

- Entry `#1` is reserved for the founder citation.
- Community entries are assigned natural sequential integers starting at `#2` (no leading zeros).
- Archive content is published under CC-BY-4.0. Do not include secrets, passwords, or private personal data.

## Submitting Code Changes

1. Keep **zero third-party npm dependencies**.
2. Never commit real tokens, secrets, or a Cloudflare `database_id` (keep `wrangler.toml.example` as a template only).
3. Run all verification checks before opening a PR:

```bash
node --check functions/api/config.js functions/api/samples.js functions/api/deposit.js functions/api/like.js
node --test tests/test_pages_api.mjs
python3 -B scripts/build_archive.py
python3 -B -m unittest -v tests/test_build_archive.py
```

## License

Code contributions are licensed under MIT (`LICENSE-CODE`). Archive entries and dataset content are licensed under CC-BY-4.0 (`LICENSE-CONTENT`).
