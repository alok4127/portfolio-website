# Alok Ramteke — portfolio

[Portfolio](https://alokramtekeportfolio.vercel.app/) · [Résumé](assets/resume/Alok-Ramteke-Resume-2026-12.pdf)

A static portfolio built with HTML, CSS and JavaScript. All eight projects include a browser demo, an application screenshot and source code. Five app walkthroughs show the latest light and dark themes. The three featured dashboards also include screenshot comparisons.

The six demos in `demos/studio.js` illustrate a single task each with fictional data and simplified calculations. They run entirely in memory and reset on reload. They do not expose account services, process real payments, scan messages or submit student records. Margin and Forma retain their standalone browser implementations.

## Run locally

Open index.html directly or run `python -m http.server 8000 --bind 127.0.0.1` in the repository root and visit http://127.0.0.1:8000/. There is no build step. The contact form uses Formspree and requires network access.

## Recordings

| Project | What the recording covers |
| --- | --- |
| [SentinelIQ](assets/demos/sentineliq.webm) | A simulated payment latency spike, error chart, incident details and service catalogue. |
| [FraudGuard](assets/demos/fraudguard.webm) | High-risk payment review, a synthetic transaction, its score and the case queue. |
| [PortfolioIQ](assets/demos/portfolioiq.webm) | Historical teaching data, six-month returns, drawdown, risk, allocation and holdings. |
| [Artha](assets/demos/artha.webm) | Sample spending by day, budgets, savings goals and monthly reports. |
| [Aegis](assets/demos/aegis.webm) | A sample bank alert, its warning signs and the safety guide. |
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

Install Playwright Core 1.56.1 in a separate tooling directory and expose its node_modules via NODE_PATH. With Chrome installed, run `node .github/check.cjs`. The fixture binds only to loopback, applies the page headers from vercel.json, plays the five app videos and intercepts both contact submissions. Four low-resolution colour samples catch large changes to the first viewport. Use `--record` only after reviewing intentional design changes. Verify hosting headers and Formspree delivery separately on deployment.
