# Performance findings: costmydish.com

## Method (what was and was not measured)
- PageSpeed Insights API: attempted for all 4 URLs via pagespeed_check.py and a direct keyless call. Every call returned HTTP 429 (keyless daily quota exhausted). No PSI or CrUX field data was obtained. Core Web Vitals pass/fail against the 75th-percentile field standard cannot be stated.
- Fallback: pinned local Lighthouse 13.5.0 (via the plugin's guarded run_local, HeadlessChrome 141, performance category only), one run per URL per strategy, 2026-12-04. Mobile = Lighthouse default simulated Slow 4G with 4x CPU slowdown; desktop = desktop preset. Single runs, so variance is expected (TBT in particular).
- INP cannot be measured in a lab run. Total Blocking Time (TBT) is reported as the proxy.
- Stack observed: Next.js (/_next/static chunks).

## Results (lab)
| Page | Strategy | Score | LCP | TBT | CLS | FCP | TTFB |
|---|---|---|---|---|---|---|---|
| / | mobile | 93 | 2.32s | 249ms | 0 | 1.29s | 226ms |
| / | desktop | 99 | 0.66s | 24ms | 0.00002 | 0.56s | 324ms |
| /recipe-cost-calculator | mobile | 84 | 1.51s | 633ms | 0.0001 | 1.37s | 245ms |
| /recipe-cost-calculator | desktop | 99 | 0.78s | 32ms | 0.0001 | 0.64s | 284ms |
| /pricing/brownies | mobile | 87 | 2.51s | 397ms | 0.0003 | 1.42s | 235ms |
| /pricing/brownies | desktop | 100 | 0.56s | 0ms | 0.0001 | 0.48s | 280ms |
| /how-to-calculate-food-cost | mobile | 89 | 1.66s | 408ms | 0 | 1.47s | 255ms |
| /how-to-calculate-food-cost | desktop | 100 | 0.59s | 47ms | 0 | 0.59s | 261ms |

Lab status vs thresholds: CLS good everywhere. LCP good everywhere except /pricing/brownies mobile at 2.51s (just over 2.5s, borderline). Desktop is good across the board. Mobile TBT is elevated (249-633ms; Lighthouse "good" is under 200ms), which is an INP risk, worst on /recipe-cost-calculator (633ms).

## Page weight and resources (same on mobile and desktop, approx. transfer)
- Total about 354-462 KB over 28-35 requests. Scripts about 192-271 KB (largest chunks about 73 KB, 61 KB, 39 KB, 29 KB). Fonts about 49 KB. CSS about 9.5 KB (one stylesheet). Images 1.6-11.6 KB, all WebP. HTML 15-17 KB.
- Render-blocking: one CSS file (/_next/static/chunks/15y6dwu5ono3u.css), flagged on every page. Small (9.5 KB), low impact.
- Images: WebP only; no oversized image issue. LCP element is text (hero paragraph on /, h1 on brownies), not an image.
- LCP breakdown (mobile, / and brownies): TTFB about 0.46-0.51s and element render delay about 0.53-0.63s. The render delay on a text LCP points to render being held up by JS/CSS and fonts, not by image loading.
- Lighthouse insights failing on most pages: unused JavaScript (score 0 on / and brownies mobile), legacy JavaScript (/ and calculator), forced reflow (/ and calculator), network dependency tree, main-thread work breakdown (0 on all mobile pages).

## Recommendations (by expected impact)
1. Reduce mobile main-thread JS (TBT 249-633ms). Defer or lazy-load (next/dynamic) the calculator logic and non-critical client components, remove unused JS, and trim polyfills/legacy transforms by tightening the browserslist target. Highest impact on INP risk, especially /recipe-cost-calculator.
2. Cut LCP element render delay on mobile (about 0.5-0.6s): check font loading (use next/font with display swap and preload only the needed weights; 49 KB of fonts), and inline or reduce the one render-blocking CSS file. Aim to bring /pricing/brownies mobile LCP safely under 2.5s.
3. Fix forced reflows on / and /recipe-cost-calculator (batch layout reads and writes).
4. Flatten the network dependency chain (preload the critical chunk/font).
5. Verify with field data: rerun PSI/CrUX with a Google API key (/seo google setup), since lab results do not decide the CWV pass.

## Caveats
Single lab run per page; no field data; TBT is not INP. Lighthouse mobile simulates throttling, so real-device numbers will differ. Raw numbers: performance-raw-lab.json (mapping: 1=/, 2=calculator, 3=brownies, 4=how-to).
