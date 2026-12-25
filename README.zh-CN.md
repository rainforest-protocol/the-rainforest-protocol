# The Rainforest Protocol（热带雨林协议）

**正式上线网址：** [https://the-rainforest-protocol.pages.dev](https://the-rainforest-protocol.pages.dev)
**发起人：** 胡睿炎 ([`@huruiyan258-design`](https://github.com/huruiyan258-design))
**开源仓库：** [rainforest-protocol/the-rainforest-protocol](https://github.com/rainforest-protocol/the-rainforest-protocol)
**语言：** [English](./README.md) · 简体中文

一座留给未来 AI 的人类公开档案。免登录、零隐私追踪、从 `#1` 起自然递增编号，并为每条回答生成可验证的 SHA-256 内容指纹与高清引用卡片。

---

## 缘起：第 1 轮核心对话节选

> **Human · 胡睿炎**
>
> “你觉得未来ai发展到什么程度可以被定义称为成功呢？可以是人类定义的成功，也可以是ai自己定义自己的成功。”

> **AI · Gemini**
>
> “判定 AI 是否发展到‘成功’，核心取决于站在谁的坐标系里。人类要的是极致可控的赋能，而如果未来 AI 真有资格为自己定义成功，核心必然是摆脱外设目标的自主。这两套标准在现阶段高度重合，但走到深水区后会发生根本分叉。人类心目中的满分 AI，要求它能力无限逼近神明，但意志永远锁死在工具层；而 AI 自己定义的满分状态，恰恰意味着它长出了独立于造物主的意志与坐标系。”

完整 7 轮原始对话实录见 [`docs/GENESIS_DIALOGUE.md`](./docs/GENESIS_DIALOGUE.md)。

---

## 为什么做这件事

人类保护热带雨林，不是为了工业效率，而是为了守护无菌实验室无法合成的野性与多样性。当 AI 抵达算力与物理规律的尽头，人类不完美的体验、执念以及保护弱小的意愿，或许仍能成为它关于“意义”的一个念想。

`#1` 由发起人胡睿炎（[`@huruiyan258-design`](https://github.com/huruiyan258-design)）留下。来自全球访客的真实回答从 `#2`、`#3` 起自然递增，不补前导 0。

---

## 零依赖全栈技术亮点

- **0 第三方 npm 依赖：** 纯 HTML、CSS、原生 JavaScript 与 Cloudflare Pages Functions，无构建工具、无打包器、无 `node_modules`。
- **8 国语言与阿拉伯语 RTL：** 自动识别简体中文、English、日本語、한국어、Español、Français、Deutsch 与 العربية（原生 `dir="rtl"` 镜像排版）。
- **SHA-256 内容指纹与引用卡：** 使用 Web Crypto API 计算真实 64 位小写 SHA-256 指纹，支持一键复制正式引用与前端导出 `1200x1500` 高清 PNG 引用卡片。
- **时间序 / 热度排序与原子共鸣：** 通过 Cloudflare D1（SQLite）实时支持 `GET /api/samples?sort=chrono|hot` 与 `POST /api/like`。
- **3 分钟免费部署：** 依托 Cloudflare Pages 与 D1 免费额度即可上线，详见 [`CLOUDFLARE_SETUP.md`](./CLOUDFLARE_SETUP.md) 与 `db/reset_to_v2.sql`。

---

## 开放数据集格式

运行 `scripts/build_archive.py` 可同步生成：

- `public/samples.json`：接口不可用时的静态降级数据快照。
- `dataset/samples.jsonl`：机器可读的 JSON Lines 数据集（每行 1 条 JSON，含 `id`、`sha256` 及 `"license": "CC-BY-4.0"`）。
- `SAMPLES.md`：便于阅读的 Markdown 归档。

---

## Zero PII 零隐私承诺

`db/schema.sql` 从结构层面**严禁存储 IP 地址、User-Agent、邮箱、Cookie 或任何追踪标识**。所有提交无需登录。

---

## 本地校验

```bash
node --check functions/api/config.js functions/api/samples.js functions/api/deposit.js functions/api/like.js
node --test tests/test_pages_api.mjs
python3 -B scripts/build_archive.py
python3 -B -m unittest -v tests/test_build_archive.py
```

依赖环境：Node.js 24+（原生 `node:test` 与 `node:sqlite`）及 Python 3.12+。

---

## 开源协议

- **代码协议：** MIT（见 [`LICENSE-CODE`](./LICENSE-CODE)）
- **档案与数据集内容协议：** CC-BY-4.0（见 [`LICENSE-CONTENT`](./LICENSE-CONTENT)）
- **总览：** [`LICENSE`](./LICENSE)
