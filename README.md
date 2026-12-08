# adleak

**A week with 275% ROAS can still hide ₩155,100 spent on campaigns with zero purchases.** Open the sample and see exactly which two campaigns account for it.

[Live dashboard](https://vanosddfdf.github.io/adleak/) · [한국어](README.ko.md) · [Add a platform preset](CONTRIBUTING.md)

adleak is a zero-upload, MIT-licensed toolkit for auditing ad spend and catching silent commerce CSV corruption. It compares two weeks of campaign performance, then lets you reproduce what happens when a spreadsheet turns both `000123` and `123` into the same product key. The browser, CLI and Claude MCP server share one dependency-free JavaScript engine.

## Read the sample like an operator

The fictional Meta KR export contains five campaigns per day for 14 days. The latest date in the file anchors the comparison. ROAS is total purchase revenue divided by total spend, expressed as a percentage. CPA is total spend divided by purchase count.

| Metric | Nov 2–8, 2026 | Nov 9–15, 2026 | Relative change |
| --- | ---: | ---: | ---: |
| Spend | ₩900,000 | ₩990,000 | +10.00% |
| Purchase revenue | ₩3,150,000 | ₩2,722,500 | −13.57% |
| Purchases | 120 | 100 | −16.67% |
| ROAS | 350% | 275% | −21.43% |
| CPA | ₩7,500 | ₩9,900 | +32.00% |
| Zero-purchase spend | ₩63,000 | ₩155,100 | +146.19% |
| Share of spend | 7.00% | 15.67% | +8.67 percentage points |

The latest week's two flagged campaigns are **신규 탐색 · 머그** (₩98,700) and **관심사 · 유리** (₩56,400). Campaign purchases are summed over each seven-day window before the zero-purchase test. A day without a sale can belong to a campaign that converted later in the same week. Review attribution delays and campaign objectives before acting on a flag. [Inspect the source rows](samples/meta-kr-14d.csv)

## Quick start

### Browser

Open the dashboard to inspect the preloaded example, switch between KR and EN, or drop a CSV from your computer. Open the corruption lab, choose the first fixture and switch between numeric conversion and string preservation to see two keys become one. Copy the prepared KakaoTalk, Slack or Markdown report when ready. The site serves static assets and examples. Selected file bytes are read in browser memory. [Open adleak](https://vanosddfdf.github.io/adleak/)

### CLI

Use Node.js 20 or newer. From a downloaded or cloned copy of this repository, run:

```sh
node bin/adleak.js demo
node bin/adleak.js presets
node bin/adleak.js audit samples/meta-kr-14d.csv --format kakao
node bin/adleak.js audit samples/meta-en-14d.csv --preset meta-en --format markdown
node bin/adleak.js audit samples/sku-edge-cases/01-leading-zero-collision.csv --format json
node bin/adleak.js init-preset samples/naver-sa-14d.csv --id naver-custom --name "Naver Custom"
npm test
```

Preset detection defaults to `auto`. Output formats are `terminal`, `kakao`, `slack`, `markdown` and `json`. `init-preset` discards 100% of real rows locally and emits a validated preset JSON plus synthetic sample CSV so operators can report new platform formats with zero PII. To use the short commands from your shell, run `npm link` in the repository, then `adleak demo` or `adleak-mcp`.

### GitHub Action

Catch silent SKU leading-zero collisions, scientific-notation corruption, or zero-purchase ad spend directly in CI:

```yaml
- uses: vanosddfdf/adleak@v0.1.0
  with:
    files: data/catalog.csv reports/weekly-ads.csv
    fail-on-collision: 'true'
    fail-on-leak: 'false'
```

### Claude MCP

Add this entry to your MCP client's local stdio server configuration. Replace both paths with absolute paths on your machine. Use an absolute path to the Node executable if your desktop client cannot find `node`.

```json
{
  "mcpServers": {
    "adleak": {
      "command": "node",
      "args": ["/absolute/path/to/adleak/bin/adleak-mcp.js"],
      "env": { "ADLEAK_ROOT": "/absolute/path/to/adleak/samples" }
    }
  }
}
```

Restart the client, list the tools and try the fictional data. The two inspection tools accept either a CSV string in `csv` or a local filename in `path`. Relative filenames resolve under `ADLEAK_ROOT`, which defaults to the server working directory. The server reads files locally and returns tool results to the client. A hosted assistant may receive the arguments and results through its client. Use the standalone dashboard or CLI when the report must stay entirely on-device.

| Tool | Example arguments | What to inspect |
| --- | --- | --- |
| `list_presets` | `{}` | Supported export profiles |
| `audit_ad_csv` | `{"path":"meta-kr-14d.csv","locale":"en"}` | Weekly spend, CPA and zero-purchase campaigns, with report text |
| `inspect_sku_csv` | `{"csv":"SKU,Product\n000123,Mug\n123,Glass"}` | Two distinct strings collide on one numeric key |

### JavaScript

```js
import { readFile } from 'node:fs/promises';
import { auditAdCsv, auditSkuCsv } from './src/index.js';

const weekly = auditAdCsv(await readFile('samples/meta-kr-14d.csv'));
console.log(weekly.current.roas, weekly.current.leakSpend); // 275, 155100
const catalog = auditSkuCsv('SKU,Product\n000123,Mug\n123,Glass');
console.log(catalog.columns[0].simulation.lostCount); // 1
```

Pass bytes when the original encoding matters. The parser preserves cell strings, handles quoted commas, escaped quotes and embedded newlines, and recognizes a UTF-8 BOM. A strict UTF-8 decode falls back to the EUC-KR/CP949 decoder for legacy Korean exports. Encoding diagnostics and scientific notation flag text that needs checking against the source system. A CSV that contains only `123` cannot tell you whether its author originally entered `000123`.

## Presets and contributions

| Preset | File to try | Contribution that would help |
| --- | --- | --- |
| `meta-kr` | [Korean Meta Ads Manager, KRW](samples/meta-kr-14d.csv) | Korean purchase-revenue header variants |
| `meta-en` | [English Meta Ads Manager, USD](samples/meta-en-14d.csv) | Verified alternate purchase-only columns |
| `naver-sa` | [Naver Search Ads, KRW, EUC-KR](samples/naver-sa-14d.csv) | Purchase-completion headers and date formats |
| `commerce-sku` | [Six catalog and order fixtures](samples/sku-edge-cases/) | Marketplace-specific barcode, tracking and SKU aliases |

For ads, export daily rows with a campaign, spend, purchases and purchase value in one currency. Select a purchase-specific metric when an advertising platform also offers all-event conversions. The two seven-day windows use calendar dates. The engine reports coverage and suppresses relative change when the comparison lacks full date coverage or its denominator is zero.

For commerce, use the original CSV bytes. The lab models a last-write-wins import keyed on an identifier, so converting the fictional mug and glass to numeric keys drops one distinct product. The original CSV stays intact. Each of the six bundled cases isolates a different export behavior. All campaign names, spend, products and phone-like values in the repository are fictional.

The project grew out of **CCIO**’s hands-on e-commerce & advertising cohorts in Korea (Cohorts 1–9, ~400 operators), replacing fragile shared Google Sheets & Apps Script workflows with a zero-upload open-source engine. If you know how another platform labels purchase value or encodes an order identifier, a JSON profile, a tiny synthetic export and one expected result make that knowledge reusable across all interfaces. [Operational origin](https://vanosddfdf.github.io/adleak/origin.html) · [Ten-minute preset guide](CONTRIBUTING.md) · [Preset schema](presets/schema.json)

## Develop locally

```sh
npm run sync:docs
npm test
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Visit `http://127.0.0.1:8000/`. The static site needs no bundler. Edit the shared engine under `src/`, presets under `presets/`, and fixtures under `samples/`. Sync regenerates the browser copies before testing. Public type declarations live in [types/index.d.ts](types/index.d.ts). [MIT license](LICENSE)
