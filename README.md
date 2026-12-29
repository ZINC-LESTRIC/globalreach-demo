# Globalreach Logistics — Demo Site

**Reach Beyond Borders**

One-page static demo for Globalreach Logistics, a courier service based in Sialkot, Pakistan, shipping to the USA (DDP, tracked, typically 7–10 days).

> **Demo — not the official website.**  
> This repository is a front-end demonstration. Rates and offers must be confirmed on WhatsApp before booking.

## Live structure

| File | Purpose |
|------|---------|
| `index.html` | Single-page site (Hero, Journey, Calculator, Rates, Offer, Terms, Contact) |
| `styles.css` | Mobile-first cinematic theme (navy / gold / cyan) |
| `app.js` | Calculator, intro, map canvas, scroll story, ticker, magnetic UI |
| `config.js` | **Rate source URL** and WhatsApp number |
| `rates.json` | Fallback rates (used when CSV is empty/failed) |
| `sample-rates.csv` | Example published Google Sheet format |
| `tests/calculation-tests.js` | Chargeable-weight & pricing tests |

## Stack

- HTML, CSS, vanilla JS
- Inline SVG + Canvas
- GSAP + ScrollTrigger (CDN, optional — calculator works without it)
- No backend, no video, no heavy 3D

## Calculator rules (USA only, PKR)

1. **Chargeable weight per box** = `max(actual kg, L×W×H / 5000)`, rounded **up** to the next whole kg.
2. **1–30 kg**: price from the rate table.
3. **31 kg+**: `chargeable kg × 2,850` PKR.
4. **Total** = price per box × number of identical boxes.
5. The “15 parcels → 2 free” offer is **not** auto-applied.
6. Empty, zero, or negative inputs are rejected.

### Test cases (see `tests/calculation-tests.js`)

| Case | Expected |
|------|----------|
| 30 kg actual, small dims | Chargeable 30 → **90,800** PKR |
| 30.1 kg | Chargeable 31 → **31 × 2,850 = 88,350** PKR |
| 5 kg, 50×40×30 cm | Vol = 12 → Chargeable 12 → **37,000** PKR |

Run tests in the browser console after loading the page, or with Node:

```bash
node tests/calculation-tests.js
```

## How to update rates

### Option A — Google Sheet (recommended)

1. Create a Google Sheet with two columns: `key` and `value`.
2. Rows:
   - `1` … `30` → price in PKR
   - `per_kg_31_plus` → e.g. `2850`
   - `last_updated` → e.g. `12 October 2026`
3. **File → Share → Publish to web** → select the sheet → CSV.
4. Copy the published CSV URL into `config.js`:

```js
window.GLOBALREACH_CONFIG = {
  ratesCsvUrl: "https://docs.google.com/spreadsheets/d/e/XXXX/pub?gid=0&single=true&output=csv",
  // ...
};
```

5. On next page load the site fetches the CSV. If the URL is empty, fails, or is invalid, it falls back to `rates.json` and shows **“Saved rates, confirm on WhatsApp”**.

### Option B — Edit `rates.json` directly

Update the numbers and `last_updated`, then commit. The sample CSV mirrors the same data for easy Sheet import.

## Local preview

Any static server:

```bash
npx serve .
# or
python -m http.server 8080
```

Open `http://localhost:8080`.

## Performance notes

- Animations use `transform` / `opacity` only.
- Canvas map and intro pause when off-screen or when `prefers-reduced-motion` is set.
- Fewer particles on mobile.
- Calculator logic is pure JS and does not depend on GSAP.

## Contact (demo)

- WhatsApp: [+92 321 6101125](https://wa.me/923216101125)
- Also: +92 326 4238209

## License

Demo content for evaluation only. Not for production use as an official brand site.
