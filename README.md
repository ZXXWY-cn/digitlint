# DigitLint

**AI 改稿后，数字还对吗？** / **Did AI change your numbers?**

一个纯本地、零依赖的数字与引用核对工具，专门用于检查文章经过 AI 润色、改写或翻译后，其中的**数值、量级、单位、比较符号和文献引用**是否被悄悄改错。支持浏览器离线直接使用，也支持 Node.js 命令行集成。无需 API Key、不联网、不上传任何文本。

A local, zero-dependency checker for **figures, scales, units, comparison operators, and citations** after AI translation or rewriting. Runs entirely offline in a browser or via Node.js CLI — no models, no API keys, no uploads.

---

## 核心示例 · What It Catches

| 原文 · Original | 改写稿 · Revision | 核对结果 · Result | 说明 · Note |
| --- | --- | --- | --- |
| `3.2 亿` | `3.2 billion` | 数值变化 · Value | 改为原值的 10 倍 · 10× the original |
| `3.2 billion` | `3.2 亿` | 数值变化 · Value | 缩小为原值的 1/10 · 1/10 of the original |
| `300 毫秒` | `0.3 seconds` | 等值 · Match | 换算后一致 · Equivalent |
| `2 个百分点` | `2%` | 单位变化 · Unit | 百分点 ≠ 百分比 · Points ≠ percent |
| `p < 0.05` | `p > 0.05` | 符号变化 · Operator | 核对比较条件 · Check condition |
| `[12]` | `[21]` | 引用变化 · Citation | 请核对出处 · Check reference |

---

## 快速开始 · Quick Start

### 1. 浏览器直接使用（推荐）

- **单文件离线版**：直接下载并双击打开仓库中的 [`DigitLint.html`](DigitLint.html)，无需任何环境即可离线使用。
- **源码版 / GitHub Pages**：将 `index.html`、`formats.js`、`digitlint.js` 放在同一目录下双击打开 `index.html`，或在仓库 Settings → Pages 中直接启用 `main` 分支根目录部署。

操作方式：
1. 在左右两栏粘贴文本，或直接拖入文件（两侧格式可以不同）。
2. 点击任意核对结果，页面会自动定位并选中对应文本中的数字或引用。
3. 点击 **只看差异** 筛选异常项，点击 **复制差异** 一键复制核对清单（方便直接发回给 AI 修正），点击 **交换** 可互换左右内容。

### 2. 命令行（CLI）与脚本调用

需要 Node.js 18+，无需安装任何第三方依赖：

```bash
# 运行全部测试
npm test

# 查看帮助
node cli.js --help

# 对比两个文档（4 项等值，退出码 0）
node cli.js examples/original.docx examples/equivalent.tex

# 对比含差异的改写稿（3 项待核对，退出码 1）
node cli.js examples/original.docx examples/revision.md

# 重新打包单文件离线版 DigitLint.html
npm run build
```

CLI 输出包含 `checked`（检查项总数）和 `differences`（差异列表）的 JSON，退出码约定如下：
- `0`：未检测到差异（建议同时关注 `checked` 项数）
- `1`：存在待人工核对的差异
- `2`：参数错误、格式不支持或文件读取失败

也可以作为 Node.js 模块引入：

```js
const { compare } = require('./digitlint');
const rows = compare('延迟 300 毫秒 [12]', 'Latency 0.3 s [21]');
console.log(rows.map(r => r.kind)); // ['same', 'citation']
```

---

## 支持的文件格式 · Supported Formats

直接将文件拖入编辑框或点击 **导入文件** 即可解析，原文件不会被修改：

| 格式 | 解析范围 |
| --- | --- |
| Word `.docx` | 纯 JS 解析未加密 `.docx` 的正文段落、表格与可见引文；跳过独立的页眉、脚注、批注和图片。旧版 `.doc` 请先另存为 `.docx`。 |
| LaTeX `.tex` / `.latex` | 支持常见行内公式、转义百分号、`\SI`/`\qty` 单位及常见 `\cite*` 命令；跳过注释、导言区和常见代码环境，不编译也不展开自定义宏。 |
| Markdown `.md` / `.markdown` | 支持正文、表格与简单 Pandoc 引文键（`[@Key]`）；跳过 front matter、代码块和行内代码。 |
| 纯文本 `.txt` | UTF-8 编码文本。 |

> 体验示例：左侧导入 `examples/original.docx`，右侧先导入 `examples/equivalent.tex` 可看到 4 项等值；右侧换成 `examples/revision.md` 可看到 3 项待核对、1 项等值。

---

## 覆盖范围与边界 · Coverage & Limits

- **覆盖范围**：识别阿拉伯数字及中英文量级（千/万/亿/万亿、k/million/billion/trillion 等）、常见度量单位与货币（重量、长度、容积、温度、时间、百分比、百分点、基点、CNY/USD/EUR 等）、比较符号（`<`、`>`、`≤`、`≥`、`≈`、`=`）、数字编号引用（`[12]`、`[3–5]`）、作者-年份引用、DOI 和常见 LaTeX 引用。采用字符串十进制移位归一化，长整数和小数不丢精度。
- **已知边界**：
  - 每侧最多识别 **250 项**（超长文档请分段核对）；单文件及解压后的 Word 主文档上限均为 **16 MiB**。
  - 基于顺序对齐（编辑距离），若改写时大幅调换语序或存在大量重复数字，可能出现误报。
  - 工具仅核对数值与引用形式，无法判断数字归属对象是否张冠李戴，也不验证文献是否真实存在。请结合上下文人工复核。

---

## 参与贡献 · Contributing

欢迎补充边界用例：在 `cases.json` 中添加最小复现样例与期望标签序列，然后运行 `npm test` 验证。请勿在 Issue 或 PR 中提交涉密或未公开的个人稿件。

## 免责声明 · Disclaimer

本工具仅作为文本改写与翻译后的**辅助核对工具**使用，按“现状”（AS IS）提供，不对其识别完整性、准确性或适用性作任何明示或暗示的担保。

- 本工具基于规则与顺序对齐，可能存在漏报、误报或上下文误判；**不能替代人工审校**。
- 涉及学术论文、财报、合同、医疗、法律或其他关键数据时，请务必由专业人员结合原文上下文逐项核对，并自行验证文献出处的真实性。
- 因使用或依赖本工具输出结果而产生的任何直接或间接损失，作者及贡献者概不承担责任。

This tool is provided **"AS IS"** as an **auxiliary proofreading aid** only, without warranty of any kind. It relies on heuristic parsing and order-preserving alignment and may produce false positives or miss discrepancies. It is **not a substitute for human review**. Always manually verify critical figures, context, and citation authenticity in academic, financial, legal, medical, or other high-stakes documents. The authors and contributors accept no liability for any loss or damages arising from the use of this tool.

---

## License

[MIT](LICENSE)
