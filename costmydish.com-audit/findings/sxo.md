# SXO Findings: costmydish.com

SXO Gap Score (separate from SEO Health Score): **58/100**. Reached by judgment from the evidence below, not a formula.

Sources: measured GSC data (raw/gsc-summary.md, 2025-08 to 2026-12), WebSearch SERP snapshots on 2026-12-04, and pages fetched with render_page.py in `--mode never` (static HTML only, not rendered): /pricing/sourdough-bread, /food-cost-calculator, /how-to-calculate-food-cost. The homepage was taken from the cached raw/ files.

## PRIMARY FINDING: intent mismatch on /pricing/* (severity HIGH, CRITICAL for the sourdough query)
- The pages are framed for sellers: "How to price X: cost per X and what to charge", plus a calculator, FAQ schema and a worked example.
- Searchers ask the buyer or maker question: "how much does sourdough bread cost", "how much does X cost", "cost to make X". The sourdough query has 2,817 impressions and 0 clicks at pos ~7. Across the question-style queries the total is 8,238 impressions and 27 clicks.
- The SERP for the sourdough query is price-range content: homemade $1.50-3.50 vs bakery $8-15, retailer listings (Walmart), cost-to-bake blogs and "cost guide" pages. The title and H1 on our page do not promise a price answer, so users skip it.
- The SERP likely carries an AI Overview or snippet with a range, as the search tool returned a synthesized price range. That answer satisfies the query without a click. Inferred, not confirmed: I could not see the live Google SERP.
- The brownies, apple-pie, donuts and cupcakes pages show the same pattern: pos 5-7 with CTR 0.2-0.5%.

## SERP Features & Question Signals
Live Google SERP boxes are not visible through WebSearch. The feature rows are inferred from result mix and are labeled as such.

| Query | Dominant page type (confidence) | Features (inferred) | Does costmydish match? |
|---|---|---|---|
| how much does sourdough bread cost | Informational price-range articles plus retail/product listings (~70%) | AI Overview likely; snippet with price range likely; PAA likely ("is it cheaper to make sourdough", "why is sourdough expensive") | NO. The page is a seller pricing guide. Pos 7, 0 clicks. |
| how to calculate food cost | Informational how-to guides from POS vendors (Toast, Square, SpotOn, TouchBistro, DoorDash, Escoffier) and glossary pages (~85%) | AI Overview likely; snippet with the formula likely; PAA likely; some video | Type matches, but authority and position do not. Ranks pos 11.3 on the page and 24-34 on the exact query. |
| food cost calculator | Free tool pages from vendors (TouchBistro, Lightspeed, Supy, Restaurant365, AppInstitute) plus templates and app-store listings (~75% tool, ~15% app/template) | Snippet unlikely; PAA likely; app-store results present | YES. /food-cost-calculator has a working calculator, WebApplication schema and app CTAs. Pos 7-10, CTR 2.2%. |
| recipe cost calculator | Tool pages, App Store listings, templates (Etsy, Jotform), tutorials (Budget Bytes) (~70% tool or app) | App store packs; PAA likely | YES. Pos 5.7-6.2, CTR 1.4%. Many competing app listings, so the CTR ceiling is lower. |
| cake pricing calculator | Calculator pages (Omni, Craftybase, many .pages.dev clones), Etsy spreadsheets, how-to-price articles, app listings (~60% tool) | Snippet unlikely; PAA likely | Mostly. /cake-pricing-calculator has pos 7.6 and CTR 1.3%. There is a lot of competition from Omni and Craftybase. |
| food cost formula | Informational explainers (Toast, Square, SpotOn, Escoffier, opentextbc) (~90%) | AI Overview and snippet with the formula likely; PAA likely | NO dedicated page. Only 539 impressions, pos 11.5, 2 clicks. |

Question-mining fallback (live Google PAA box hidden in WebSearch): the questions below are inferred from the result mix and GSC, not observed PAA boxes.
- Is it cheaper to make sourdough at home?
- How much does a loaf of sourdough cost at a bakery?
- What is a good food cost percentage?
- How do I calculate recipe cost per serving?
- How much should I charge for a cake per slice?

Related searches and discussion results: none observed. Reddit and forum results were not surfaced by this tool.

Competitor note: the top results for tool queries are POS and software vendors with strong domain authority. Several also give a free calculator with no sign-up (Petpooja, Lightspeed). costmydish does not stand out on authority.

## User stories (each tied to a SERP signal)
1. Consideration: "As a home baker, I want to see a typical cost per loaf so I can decide whether to sell." Signal: the SERP is price-range articles; a $1.50-3.50 vs $8-15 comparison is the answer.
2. Awareness: "As a home cook, I want to know whether baking is cheaper than buying." Signal: the Cultures for Health and Substack "is it cheaper" results.
3. Decision: "As a café owner, I want a calculator that gives me food cost % and a selling price now." Signal: vendor tool pages that return a dish cost and a suggested price.
4. Awareness: "As a new restaurant chef, I want the formula and a worked example." Signal: Toast, SpotOn and Escoffier lead with the COGS formula and an example.
5. Decision: "As a baker, I want to save my recipes and stop using spreadsheets." Signal: app-store results and Etsy templates in the recipe cost SERP.

## Gap analysis (target: /pricing/sourdough-bread, with the tool pages noted)
| Dimension | Score | Evidence |
|---|---|---|
| Page type | 7/15 | Aligned for the tool queries; mismatched for the "how much does X cost" queries. |
| Content depth | 11/15 | ~1,640 words, worked example, FAQ. Missing a buyer-side range and a "make vs buy" section. |
| UX signals | 9/15 | Calculator on page (29 inputs) is good. Install CTA sits low, after the content. |
| Schema | 12/15 | Article, FAQPage, MobileApplication, Breadcrumb, Offer. Add price or Product-style data only where accurate. |
| Media | 6/15 | Few images, no video, no chart. Competitors use product photos and cost tables. |
| Authority | 5/15 | Brand demand is tiny (about 105 brand impressions). Competitors are POS vendors. |
| Freshness | 8/10 | Pages appear recently built. No visible "updated" date was checked. |
| Total | ~58/100 | Rounded from the seven scores. |

## Why impressions but few clicks (pos 5-8, CTR 0.2-1%)
1. Title and H1 are seller-framed, so they miss the buyer query wording.
2. The SERP answer is a price range that an AI Overview or snippet likely gives above the organic results. Inferred.
3. Dozens of near-identical /pricing/* pages share one template, so snippets look alike. Doorway or thin-content risk is also possible, so check Google's treatment of the set.
4. Competing results include product listings with prices and photos.
5. Branded demand is near zero, so there is no recognition factor.
6. For the buyer-framed queries, CTR of ~0.3% at pos 7 is below typical, which confirms intent mismatch rather than just ranking.

Fix: lead each title with the answer, e.g. "Sourdough Bread Cost: $2-4 to Make, $8-15 to Buy (2026)". Put a "cost at home vs bakery" range table at the top, then the seller calculator. Test on 3 pages first (sourdough, brownies, apple pie).

## Persona scoring (25 points each on Relevance, Clarity, Trust, Action)
Scores are on the pricing and calculator pages, based on the static HTML.

| Persona | Rel | Clr | Trs | Act | Total | Improvement |
|---|---|---|---|---|---|---|
| Home baker pricing treats | 15 | 19 | 13 | 14 | 61 | Lead with a cost-to-make range and make vs buy; add a "save this recipe" install prompt right after the result. |
| Café owner | 18 | 17 | 11 | 15 | 61 | Add named benchmarks (target food cost % by item type), a sample menu cost sheet, and proof of use (reviews, user counts). |
| Restaurant chef | 15 | 16 | 9 | 11 | 51 | Add yield %, waste, sub-recipes, and inventory-method COGS. Weakest: needs credibility and depth, plus a dedicated food cost formula page. |

Order recommendations by the weakest persona first: chef, then café owner, then home baker.

## Conversion path (page to install or sign-up)
- Good: every page examined has App Store and Google Play links with tagging (`ct=pricing-sourdough-bread`, `referrer=utm_*`), so installs can be attributed per page.
- Gap 1: the calculator result is not tied to an action. Needs an inline "save this recipe in the app" call after the calculation.
- Gap 2: the CTA sits at the bottom ("Ready to cost your next dish?") on the pricing page. Pages with an app section mid-page (food-cost-calculator) do better, with a 2.2% CTR.
- Gap 3: no web sign-up or account path was found. All conversions require leaving the page for a store. Mobile visitors can install directly; desktop visitors cannot easily (no QR code or "send link to phone" was seen).
- Gap 4: homepage conversion is the strongest (CTR 5.7%), but the 308 redirect split dilutes data across www and non-www.
- Measurement gap: GSC cannot show on-site conversion. Check store analytics by campaign tag (`ct=`) to see which pages actually drive installs.

## Cross-skill recommendations
- `/seo content` for E-E-A-T (authorship, chef credentials, data sources for price ranges).
- `/seo schema` to review the FAQPage and MobileApplication markup. FAQ rich results are restricted for most sites.
- `/seo page` on the pricing template, to check thin or duplicate content across the /pricing/* set.
- Build a dedicated "food cost formula" page, since none exists today.

## Limitations
- The live Google SERP (AI Overview, snippet, PAA, video) was not observable; the feature rows are inferred from WebSearch results and GSC data.
- Only 3 costmydish pages were fetched, in static mode without JS rendering. The calculators' behavior was not tested.
- No analytics, so page-level conversion and engagement are unknown.
- SERP results are from the US-oriented search tool and may differ by region.
- Persona scores are estimates, not user testing.
- Wireframes were not requested.

Generate a PDF report? Use /seo google report
