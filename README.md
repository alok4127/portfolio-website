# Alok Ramteke — portfolio

[Portfolio](https://alokramtekeportfolio.vercel.app/) · [Résumé](assets/resume/Alok-Ramteke-Resume-2026-12.pdf)

Five featured projects open inside the portfolio or in a separate tab. The browser builds in `apps/` use local examples, with no account or backend required. Try a checkout timeout, inspect a payment, compare investments, adjust savings or check a sample bank alert. Reset demo reloads the embedded page. No real transactions or live account services are connected. The older project URLs redirect to these builds. Margin, Forma and student registration remain under More work.

The five inline examples use the demo checkout timings, default payment rules, historical benchmark data, sample savings plan and a bank alert excerpt. The chart in examples.js uses the 237 displayed rows from PortfolioIQ’s Chart data table. It shows historical examples only. The smaller WebP images in assets/demo-previews are derived from the original PNG screenshots, which remain available at full size.

The IICT certificate and Google AI Essentials badge and five course records open on site. Use the arrow keys to move between Google records or open a full-size image.

## Run locally

Open index.html directly or run `python -m http.server 8000 --bind 127.0.0.1` in the repository root and visit http://127.0.0.1:8000/. There is no build step. The contact form uses Formspree and requires network access.

## Recordings

| Project | What the recording covers |
| --- | --- |
| [SentinelIQ](assets/demos/sentineliq.webm) | Walk through a checkout trace, run a simulated outage, then acknowledge and investigate the incident. |
| [FraudGuard](assets/demos/fraudguard.webm) | Payment-by-payment review, a simulated transaction, its score and the case queue. |
| [PortfolioIQ](assets/demos/portfolioiq.webm) | Holding values, six-month returns, drawdown, risk, allocation and a saved valuation. |
| [Artha](assets/demos/artha.webm) | Monthly savings, adjusting goal contributions, projected completion dates, budgets and reports. |
| [Aegis](assets/demos/aegis.webm) | Inspect clues in a bank alert and a delivery message, then review the results and safety guide. |
| [Margin live demo](demos/margin/) | Interactive sample notebook, with edits saved locally in the visitor's browser. The full-stack source is available in the notes-management-system repository. |
| [Student Registration](assets/demos/registration.webm) | Swing form entry and clearing, without a MySQL submission. |
| [Forma Calculator](demos/forma/) | Interactive browser companion to the Java Swing scientific calculator. |

The browser recordings use local app builds. The Swing clips capture the running components directly. No production accounts or private ledgers are used.

## Maintenance

- Edit project copy and links in index.html. Keep the case study captions aligned with the recorded data source.
- Videos are loaded on demand. Keep the featured time labels in sync with the WebM durations.
- Check keyboard navigation, both colour themes, screenshot enlargement and video playback before publishing.
- Keep the résumé PDF at assets/resume/Alok-Ramteke-Resume-2026-12.pdf so existing links continue to work.

## Local portfolio checks

Install Playwright Core 1.66.1 in a separate tooling directory and expose its node_modules via NODE_PATH. With Chrome installed, run `node .github/check.cjs`. The fixture binds only to loopback, applies the page headers from vercel.json, plays the five app videos and intercepts both contact submissions. Four low-resolution colour samples catch large changes to the first viewport. Use `--record` only after reviewing intentional design changes. Verify hosting headers and Formspree delivery separately on deployment.

### Rebuilding the five embedded apps

Use Node 24 and sibling checkouts named `Aegis`, `Artha - Give your money purpose`, `Sentinel IQ`, `Fraudguard` and `PortfolioIQ`. Run the documented standalone builds in Aegis and Artha first. Run `npm ci --prefix frontend` in each of the three dashboard repositories. From this repository run `node .github/rebuild-demos.cjs` (optionally pass the parent directory of the five checkouts).

The script copies the standalone builds, builds the dashboards with their own Vite installations and attaches browser-only adapters. Start from a clean checkout with the tracked `apps/` files present. They hold the synthetic JSON samples reused for offline runs. PortfolioIQ also uses its checked-in price fixtures. Never substitute a capture from a personal account. Run the browser checks in `.github/check.cjs` before publishing and review the generated diffs. The demos simulate data changes within the page, so resetting the demo discards those edits.
