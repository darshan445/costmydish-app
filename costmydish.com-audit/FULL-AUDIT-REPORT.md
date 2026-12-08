# CostMyDish SEO audit (www.costmydish.com, 2026-12-04)

## Executive verdict
**SEO health: 70/100.** The site is a food-costing app for bakers, cafés and restaurants, and its business type is SaaS / mobile app.

The technical base is healthy: every page checked is indexed, the pages are server-rendered and fast on desktop. Search demand is growing fast too. Impressions went from ~350/day before Oct 29 to **8,261/day on Dec 1**, and clicks from ~20/day to **104/day**.

The problem is clicks, not rankings. The ~30 `/pricing/*` pages earn about **110k impressions at under 1% CTR**, because they answer "how to price X" while searchers ask "how much does X cost". Visitors who do arrive are also never pushed toward the app.

**Biggest lever:** an answer-first rewrite of the pricing pages (titles + a 2-sentence answer block), plus internal links into them. At the current impression level, moving pricing-page CTR from ~0.5% to 2% is worth roughly **+50–70 clicks/day**. That estimate assumes impressions stay flat.

**Top 3 blockers**
1. Intent mismatch on `/pricing/*`, worst on sourdough: 2,817 impressions, 0 clicks.
2. No route from a calculation to the app. The only app CTA on calculator and pricing pages is a small header link.
3. Weak authority and entity signals. There's no About page, no author and no sources, and the brand is absent from "best food cost app" results. Prices also conflict between the site and the App Store.

## Coverage and data limitations
| Item | Value |
|---|---|
| Pages crawled | 45, complete crawl, 0 errors |
| Sitemap URLs | 42 |
| Search Console | ✅ measured: queries, pages, country, device, URL Inspection on 20 URLs, sitemaps |
| Lighthouse | ✅ lab only, 4 URLs, mobile and desktop |
| Screenshots | ✅ 3 pages, desktop and mobile (`screenshots/`) |
| CrUX field data / PageSpeed API | ❌ keyless quota (429) |
| GA4, App Store / Play install analytics | ❌ not connected, so conversions are unknown |
| Search volume | ❌ not measured. Search Console impressions are used instead. |
| AI assistant visibility | WebSearch proxy only, not live assistants |

## Weighted score breakdown
| Category | Weight | Score | Points | Takeaway |
|---|---|---|---|---|
| Technical SEO | 22 | 78 | 17.2 | Sound. Fix internal links, email links and hreflang. |
| Content Quality | 23 | 68 | 15.6 | Good examples, wrong framing, no E-E-A-T, a few factual errors |
| On-Page SEO | 20 | 60 | 12.0 | Titles don't match ranking queries. Proven queries have no page. |
| Schema | 10 | 75 | 7.5 | Valid. Organization duplicated, empty sameAs. |
| Performance | 10 | 80 | 8.0 | Desktop 99–100. Mobile TBT 249–633 ms. |
| AI Search Readiness | 10 | 58 | 5.8 | Crawlers allowed, but no brand presence or entity signals |
| Images | 5 | 75 | 3.8 | WebP. One generic OG image. |
| **Total** | 100 | | **70** | |

## Search Console snapshot
- **Trend:** the site's data starts in June 2026. A step change came on 2026-10-29, when the pricing pages were indexed. Since then growth has been steady.
- **Top pages by clicks (16 months):**
  - Homepage: 1,835 clicks, www and non-www combined.
  - /recipe-cost-calculator: 180 clicks from 12.5k impressions, position 6.2, CTR 1.4%.
  - /recipe-costing-template: 174 clicks.
  - /food-cost-calculator: 97 clicks.
- **Countries, last 3 months:** USA has 77k impressions but 1.3% CTR. The Philippines, India, UK, Canada and Australia convert 2–4.6%.
- **Devices:** mobile 55% of impressions, 2.0% CTR. Desktop 1.7%.
- **Brand demand is tiny.** "costmydish" plus "cost my dish" got about 140 impressions in 16 months, so almost all growth must come from non-brand search.

## Question regex analysis (the regex method, adapted for costmydish)
I ran the method's regexes on 16 months of Search Console data for costmydish.
- **8+ word regex `^(?:\S+\s+){7,}\S+$`:** 200 query–page pairs and 1,704 impressions. Only 1 query reached 100 impressions. That's too thin to use as written, and much of it is junk: maths homework and text pasted from AI chats.
- **Searches of 6–7 words carry more:** 4,352 impressions, against 2,146 for 8+ words. That's why the plan uses the method's own small-site version, `{5,}`.
- **Question and cost regex** (`^(how|what|why|…)\b|cost to make|sell for|charge for|price per|per slice|per serving`): **970 query–page pairs, 8,238 impressions, 27 clicks**. This is where the opportunity is.

Question impressions by page:

| Page | Question impressions | Clicks | Position |
|---|---|---|---|
| /pricing/sourdough-bread | 3,282 | 0 | 7.1 |
| /how-to-calculate-food-cost | 624 | 4 | 34.0 |
| /recipe-cost-calculator | 483 | 5 | 9.8 |
| /pricing/apple-pie | 358 | 1 | 7.3 |
| /pricing/brownies | 350 | 2 | 6.1 |
| /pricing/pizza | 311 | 1 | 8.4 |
| Homepage, www and non-www ("what's the best food cost calculator for restaurants?") | 345 | 4 | ~4.4 |
| /pricing/macarons, tacos, latte, donuts, cake-pops, smoothies, sandwiches, cupcakes, burgers | 144–223 each | 0–1 | 4.5–8.9 |

**What I kept from the method:**
- Put the question as a heading with a 2-sentence answer at the top.
- Start with positions 8–15.
- Request indexing after each change.
- Judge results after a few weeks.

**What I changed:**
- The impression threshold is 20+ instead of 100.
- Questions are grouped by page.
- Junk queries are not used as headings.
- No service-account key and no Klint connector. Your OAuth connection already covers this.

The method appears in the action plan as task 0 (find), tasks 1 and 1b (answer), task 7 (request indexing) and task 14b (monthly review).

## Keyword opportunities (top 10 of 25; full table in `findings/cluster.md`)
| Keyword | Search Console data | Action |
|---|---|---|
| how much does sourdough bread cost | 2,817 impr, 0 clicks, pos ~7 | Answer block + retitle /pricing/sourdough-bread |
| food cost calculator | 2,705 impr, 69 clicks, pos 10 | Push /food-cost-calculator onto page 1: links, title |
| cake cost | 1,375 impr, 1 click, pos 9.4 | **New page** /pricing/cake |
| recipe cost calculator | 1,249 impr, pos 5.7 | Title fix, add an app CTA after the result |
| food cost formula | 539 impr, pos 11.5 | Formula answer block on /food-cost-percentage |
| food cost calculator free | 467 impr, pos 9.7 | Put "free" in the title and H1 |
| cake cost calculator | 377 impr, pos 7.6 | Add to /cake-pricing-calculator copy |
| recipe costing app | 353 impr, pos 5.8, CTR 0.8% | Homepage title and description |
| recipe costing template | 234 impr, pos 22 | Strengthen /recipe-costing-template, add a Google Sheets version |
| how to calculate food cost | 178 impr, pos 24–34 | Formula in the first 2 lines, internal links |

## Content gaps: new pages to build (from `findings/cluster.md`)
1. **/pricing/cake**: "cake cost" has 1,375 impressions and no matching page.
2. **/food-cost-formula** (or a dedicated section): 539 impressions.
3. **/ingredient-cost-calculator** and **/price-per-serving-calculator**: 159 and 77 impressions.
4. **/food-truck-menu-pricing**: a named audience. The search results are led by Toast and Upmenu.
5. **/catering-pricing-calculator**: "free catering food calculator app" already brings clicks.
6. **/food-cost-percentage-by-restaurant-type**: a benchmarks page, the kind of thing people link to.
7. **/google-sheets-recipe-costing-template**: template demand is proven.
8. **/compare/** alternatives pages (meez, MarketMan, Apicbase, spreadsheets), with sources.
9. **/how-to-price-baked-goods**: for home and cottage bakers.
10. Country pages (India first, then UK and AU) **only after** the above. Then add real hreflang.

Competitors seen in results: Craftybase (free calculators and templates), Toast and Square (guides), Petpooja (India).

## AI search and entity consistency
- **Crawlers:** all AI crawlers are allowed, for both search and training. There's no llms.txt; a draft is in `fixes/03-llms.txt`.
- **WebSearch proxy, 6 queries on 2026-12-04:** costmydish.com was not cited for any category query. The brand only appears through the aggregator mwm.ai.
- **Contradictions to fix:**
  - The site says $6.99/mo and $59.99/yr. The App Store in-app list also shows $4.99/mo and $39.99/yr.
  - The free plan is described as "3 dishes / 20 ingredients" on the site but "5 recipes" on the aggregator.
  - The App Store title is "Food Cost Calculator & Recipe" and doesn't use the brand name.
- `Organization.sameAs` is empty, and no social or directory profiles were found.

## Top inline fixes (full files in `fixes/`)
1. **Pricing answer blocks:** `fixes/06-pricing-answer-blocks.md`, with templates for the top 10 pages.
2. **Titles and descriptions:** `fixes/04-titles-and-descriptions.csv`, 20 rows. For example: `/pricing/sourdough-bread` → "How Much Does Sourdough Bread Cost? Cost to Make a Loaf".
3. **Organization and WebSite schema with @id:** `fixes/01-organization-schema.jsonld`.
4. **Homepage "best for" answer block and off-site edits:** `fixes/05-copy-and-offsite.md`.
5. **Remove hreflang:** delete the 6 `<link rel="alternate" hrefLang=…>` tags, which all point to the same URL.

## Category findings
Details, evidence and fixes for each category are in `findings/*.md`. The key items:

**Technical:**
- Pricing pages have 1–4 inlinks, and nothing links into them from the calculators.
- `/cdn-cgi/l/email-protection` returns 404 from 4 pages.
- Hreflang is pointless.
- The old non-www sitemap is still submitted.
- Sitemap lastmod is the same on every URL.
- Security headers are missing.

**Content:**
- Buyer-versus-seller framing on the pricing pages.
- No author, About page or sources.
- Biryani shows INR in the meta but $ in the body.
- The sourdough FAQ says 15%, but the example uses 30%.
- Food-cost pages compete with each other.
- /compare is thin, at 279 words.

**On-page:** long titles and descriptions (homepage 74 and 189 characters), and proven queries with no page.

**Schema:**
- Organization appears 3 times with no @id.
- `logo` is a string, not an image object.
- Article author is the Organization.
- FAQPage gives no rich results now, so don't add more.

**Performance, lab:**
- Mobile scores: home 93, calculator 84, brownies 87, guide 89.
- Total Blocking Time is 249–633 ms, a risk for responsiveness (INP).
- CLS is about 0.

**Visual and mobile:**
- The logo overlaps "Sign in" on mobile on every page.
- There's no mobile menu.
- Calculator and pricing pages have no in-content app CTA.
- There are no App Store or Play badges.

**Search experience:** gap score 58. The restaurant chef persona is weakest (51) and needs yield and waste detail plus a formula page.
