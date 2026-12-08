# GEO Findings: costmydish.com (2026-12-04)
Heuristic checklist score only; not a predicted citation rate. Render sandbox: homepage.json reports no sandbox warning.

## GEO Readiness Score: 58/100
| Dimension | Weight | Score | Notes |
|---|---|---|---|
| Citability | 25 | 15/25 | Guides open with a direct formula and short answer ("The short version"), worked example, FAQ. Few third-party-sourced stats; no named author. |
| Structural Readability | 20 | 15/20 | Clean H1/H2 hierarchy, FAQPage on every page, SSR (Next.js, is_spa=false). Headings are mostly statements, not questions. |
| Multi-Modal | 15 | 6/15 | Interactive calculator and live example; no video, no images/diagrams evidenced, no YouTube presence found. |
| Authority & Brand | 20 | 7/20 | Organization.sameAs is EMPTY; author = "CostMyDish" org only; no About page in sitemap; no independent reviews/listicle mentions; 5 App Store ratings. |
| Technical Access | 20 | 15/20 | robots allows all; SSR; sitemap OK. No llms.txt (not required). |

## AI crawler access (robots.txt, measured)
`User-agent: *` Allow: / with Disallow only for /confirm, /dashboard, /forgot-password, /reset-password, /update-password, /delete-account, /get. No bot-specific rules, so all are allowed:
- OAI-SearchBot (ChatGPT Search): allowed
- Claude-SearchBot (Claude search): allowed
- PerplexityBot: allowed
- Googlebot (Search/AI Overviews): allowed
- Applebot (Siri/Spotlight): allowed
- Training/grounding-only controls (optional): GPTBot, ClaudeBot, CCBot, Google-Extended (Gemini training/grounding, not Search/AIO), Applebot-Extended (Apple Intelligence training), cohere-ai: all allowed by default. This is a policy choice; no change needed for visibility.
- Caveat: `Disallow: /get` is a prefix match; confirm it does not catch any public /get-* URL (none in sitemap). `Host:` line is non-standard (ignored by Google).

## llms.txt / RSL
- /llms.txt: missing (curl returned non-200). Low priority; no Google ranking weight; optional plain factual file only.
- /.well-known/rsl.xml: not present. No AI-directed hidden instructions found (crawl ai_directive_pages = []).

## Citability review (key guides)
- /how-to-calculate-food-cost (1,465 words, Article datePublished/dateModified 2026-10-28): strong extractable formula "Ingredient cost = (price paid / amount bought) x amount used / (1 - waste %)", 5-step structure, worked example, FAQ. Gaps: GSC shows 178 impressions at avg position 34 and 0.45% CTR, so ranking, not citability, is the bottleneck; no overall (inventory-based) COGS formula, which the top-ranking sources (Toast, SpotOn, Square) lead with; no cited benchmarks; author is Organization only.
- /food-cost-calculator, /recipe-cost-calculator: tool pages with FAQ and WebApplication schema; answer blocks good. Largely duplicate FAQ/schema blocks across pages (sitewide FAQ on guides).
- Homepage: GSC ~184 impressions for "what's the best food cost calculator for restaurants?". Homepage has a comparison table (vs enterprise tools, bakery-only calculators) but the claims are generic. No honest "who it is / isn't for" best-for block that answers this question directly.
- Factual consistency issues on-site: FAQ says pizza $3.21 cost / $14.99 price = "21.5%" (3.21/14.99 = 21.4%; example elsewhere says 21%).
- /pricing/* (about 25 pages, 3k-6k impressions each, ~0 clicks): question-style queries ("how much does sourdough bread cost", 2,817 impr, 0 clicks). Good AI-answer candidates; ensure first 40-60 words state a direct price range with date/source and region.

## Search & Entity Grounding Check (WebSearch Proxy)
Data source: WebSearch only, NOT a Live Assistant Visibility Snapshot. tested_date 2026-12-04; recheck_date 2027-01-03. Point-in-time disclaimer: LLM and AI-search answers are non-deterministic and vary by model, session and location; this is directional evidence only.

| query | query_type | appeared | domain_cited | sources_cited | factual_errors |
|---|---|---|---|---|---|
| CostMyDish | Brand | Yes | No | mwm.ai/apps/costmydish/6780339569 (aggregator), unrelated chownow, producthunt (dishcost), apps.apple.com other apps | Aggregator says free tier = 5 recipes / 20 ingredients; site says 3 dishes / 20 ingredients. costmydish.com not returned in this result. |
| CostMyDish app store reviews | Brand | Yes (mwm.ai only) | No | mwm.ai, unrelated apps.shopify.com review pages, appfollow | No rating info surfaced; stale free-tier numbers (5 recipes) repeated. |
| best food cost calculator app | Category | No | No | apps.apple.com (KitchenCost, RecipeCost, CostBite etc.), appshunter.io, gitnux.org, upmenu.com, recime.app, alternativeto.net, wifitalents.com | None observed (CostMyDish absent) |
| free recipe cost calculator | Category | No | No | apps.apple.com apps, jotform.com, recipal.com, lightspeedhq.com, taskade.com, capterra.co.uk, marginedge.com, budgetbytes.com | None observed (absent) |
| how to calculate food cost | Use-Case | No | No | spoton.com, escoffier.edu, toasttab.com, squareup.com, indeed.com, isbe.net, fitsmallbusiness.com, doordash.com, touchbistro.com, gfs.com | None observed (absent) |
| recipe costing app for bakers | Use-Case | No | No | apps.apple.com (BakeCost, CakeCost, Portion Margin, Cookara, others) | None observed (absent) |

Interpretation: Brand is recognised only via a third-party aggregator; the canonical domain is not surfaced for brand queries in this proxy. Non-brand: absent from all four, despite Google rankings (e.g., "food cost calculator app" pos 4.0 in GSC). Competitor visibility is driven by App Store pages and listicles, so off-site presence (App Store listing quality, listicle inclusion, reviews) is the main lever.

## Off-Site Entity Matrix
| platform | url | links_to_site | name_match | facts_status | notes |
|---|---|---|---|---|---|
| Website | https://www.costmydish.com | n/a | "CostMyDish" | Reference | Free = 3 dishes + 20 ingredients; Hobbyist $6.99/mo or $59.99/yr |
| Apple App Store | https://apps.apple.com/us/app/costmydish/id6780339569 | Yes (developer website = www.costmydish.com) | No: listing name "Food Cost Calculator & Recipe" (brand not in title); seller "Darshan Thakor" (individual) | Conflicting | 5 ratings, 4.2; v1.3.7 (Nov 24). IAP list shows Hobbyist monthly at both $4.99 and $6.99, and annual at $59.99 and $39.99, versus site $6.99 / $59.99. Possibly regional/legacy SKUs: TO CONFIRM |
| Google Play | https://play.google.com/store/apps/details?id=com.costmydish.app | Linked from site | Title "Food Cost Calculator & Recipe" (could not fetch full page) | Not verified | Fetch was truncated; verify developer name, website, rating |
| mwm.ai aggregator | https://mwm.ai/apps/costmydish/6780339569 | Unknown | Yes (describes CostMyDish) | Stale/conflicting: 5 recipes vs 3 dishes | Surfaces for brand query; text derived from App Store description |
| Social (X, LinkedIn, YouTube, Instagram, GitHub, Product Hunt) | none found | n/a | n/a | n/a | Site declares sameAs: []; no social links in homepage HTML; none surfaced in brand search. Existence unverified: TO CONFIRM with owner |
| Directories (G2, Capterra, Crunchbase, Product Hunt) | none found | n/a | n/a | n/a | Not surfaced in search |
| Wikipedia / Wikidata | none found | n/a | n/a | n/a | Absence is neutral |

fact_contradictions:
1. Free-tier limit: website "3 dishes and 20 ingredients" vs aggregator (from store text) "5 recipes and 20 ingredients".
2. App Store IAP prices (Hobbyist monthly $4.99/$6.99; annual $59.99/$39.99) vs site ($6.99/mo, $59.99/yr).
3. Brand/app naming: store title "Food Cost Calculator & Recipe" vs "CostMyDish"; seller is an individual name while the site Organization is "CostMyDish" with a gmail contact (costmydish@gmail.com in Organization schema).
4. Schema: MobileApplication offers price "0" is correct only for download; it does not mention IAP.
5. Free copy: homepage says "free ... calculator"; FAQ details paid tiers; fine, but keep consistent.

## Platform readiness (qualitative; no paid-tool numbers)
- Google AI Overviews / Search: Good. Crawlable, SSR, schema, ranks top-10 for core terms; CTR low (1-2%) so snippet/title tests matter.
- ChatGPT Search (OAI-SearchBot): Crawlable; no evidence of citation in proxy check.
- Perplexity: Crawlable; competitors win via listicles and store pages.
- Bing Copilot: Crawlable; confirm Bing Webmaster Tools / IndexNow (not checked).
- Claude search: Crawlable; no evidence of citation.

## Top 5 changes
1. Populate Organization.sameAs with real, verified profiles (only those that exist) and add an About page naming the company/founder. Codebase/CMS, 1-2 h. TO CONFIRM profiles.
2. Rename store listings so title/subtitle include "CostMyDish" and reconcile IAP prices and free-tier wording with the site. Off-Site Accounts, 1-2 h.
3. Create/claim profiles with canonical link: Product Hunt, LinkedIn page, YouTube (short how-to-cost videos), G2/Capterra, AlternativeTo; seek inclusion in "best food cost calculator" listicles. Off-Site Accounts, ongoing.
4. Add a "best for" answer block on homepage and /food-cost-calculator answering "best food cost calculator for restaurants" with honest fit/limits, and add overall (inventory) COGS method plus cited benchmarks to /how-to-calculate-food-cost. Codebase/CMS, 3-4 h.
5. Add Person/named author + reviewed date to guides, fix 21.5% to 21.4%, and fix /cdn-cgi/l/email-protection 404 links (Cloudflare email obfuscation breaking crawl) and add a plain contact mailto. Codebase/CMS, 1-2 h.

Optional: minimal llms.txt (factual product summary, key URLs) at 15 minutes; no ranking weight.
