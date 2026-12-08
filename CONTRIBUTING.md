# Contributing to adleak

Thank you for helping make ad spend reporting and commerce CSV handling safer across platforms and languages.

The highest-impact contribution takes about **10 minutes**: adding or improving a **platform CSV preset** so everyone using that ad manager or marketplace gets instant local audits across the browser dashboard, CLI, and Claude MCP server.

## What makes a great contribution

- **Platform presets (`presets/*.json`)**: Coupang Ads/Wing, Naver SmartStore, Cafe24, Google Ads, TikTok Ads, Shopify, Kakao Moment, Karrot Business, Meta JP, Amazon Seller, etc.
- **Header aliases & locale variants**: Real column names exported when platforms update Korean, English, or Japanese CSV headers.
- **Synthetic regression fixtures (`samples/`)**: Tiny fictional CSVs that reproduce a real encoding, date format, leading-zero, or scientific-notation edge case.
- **Reporter or rule improvements (`src/reporters/`, `src/rules/`)**: Better clarity, localization, or edge-case safety.

> **Privacy rule:** Never commit real advertiser spend, customer phone numbers, tracking numbers, or order exports. Always use fictional campaign names, synthetic numbers, and invented IDs.

## Add a new platform preset in 5 steps

1. **Create a preset JSON file** in `presets/<platform-id>.json` following [`presets/schema.json`](presets/schema.json).
   - For ad platforms (`"kind": "ad"`), map `date`, `campaign`, `spend`, `purchases`, and `revenue` (always prefer purchase-specific conversion metrics over all-event totals).
   - For commerce catalogs/orders (`"kind": "sku"`), list identifier column aliases (`sku`, `barcode`, `tracking`, `phone`, `orderId`).
2. **Add a tiny synthetic CSV fixture** under `samples/` (14 daily rows for ad presets, or 2–6 rows for commerce presets) using invented names and numbers.
3. **Sync the generated preset registry and browser copies:**
   ```sh
   npm run sync:docs
   ```
4. **Add a test** in `test/audit.test.js` (or `test/csv.test.js`) checking auto-detection and exact expected arithmetic on your synthetic fixture.
5. **Run the full test suite and sync check:**
   ```sh
   npm test
   npm run check:docs
   ```

## Local development

- Requires **Node.js 20+** and **zero runtime dependencies**.
- Preview the static dashboard locally:
  ```sh
  python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
  ```
- Open `http://127.0.0.1:8000/` and verify your preset loads cleanly without browser console errors.

## Pull request checklist

- [ ] No real customer, order, or advertiser data included
- [ ] `npm run sync:docs` executed so `src/presets/registry.js` and `docs/core/` match `src/`
- [ ] `npm test` and `npm run check:docs` both pass
- [ ] PR description states the exact platform/export menu used to verify the column headers
