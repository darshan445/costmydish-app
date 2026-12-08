# Cluster / Keyword Gap Findings: costmydish.com

Data: GSC (measured) + 11 WebSearch queries. Volumes and difficulty scores are null (not measured). PAA boxes hidden -> question-mining fallback labelled.

## Keyword Opportunity Table

| # | Keyword | Cluster | Intent | Difficulty (est) | Opp | GSC pos | GSC impr | Action | Target |
|--|--|--|--|--|--|--|--|--|--|
| 1 | food cost calculator | Food cost | Commercial | High | High | 10.0 | 2705 | Push from pos 10 to top 5: add embedded interactive calculator above fold, worked example, FAQ schema, link from all /pricing/* pages | /food-cost-calculator |
| 2 | recipe cost calculator | Recipe costing | Commercial | High | High | 5.7 | 1249 | Rewrite title/meta for CTR (page CTR 1.4% at pos 6); add free-calculator widget and screenshot/video | /recipe-cost-calculator |
| 3 | recipe cost calculator free | Recipe costing | Transactional | Medium | High | 5.9 | 427 | Add 'free' to H1/title; clarify free tier limits | /recipe-cost-calculator |
| 4 | food cost calculator app / food costing app / costing app | Food cost | Commercial | Medium | High | 4.0 | 2040 | Defend; add App Store/Play badges + app screenshots + SoftwareApplication schema with rating | / |
| 5 | cake pricing calculator | Cake pricing | Commercial | Medium | High | 7.5 | 320 | Improve CTR; add worked example and labor/overhead inputs; compare against Omni/Craftybase | /cake-pricing-calculator |
| 6 | cake cost / cake cost calculator | Cake pricing | Commercial | Medium | Medium | 9.4 | 1752 | Add 'cake cost calculator' H2 section and 'cost to make a cake' variant; consider dedicated /pricing/cake page | /cake-pricing-calculator |
| 7 | how to price cakes | Cake pricing | Informational | Medium | Medium | 5.6 | 4945 | Add pricing table by size/tier, formula box, FAQ; refresh title with year | /how-to-price-cakes |
| 8 | how to calculate food cost | Food cost | Informational | Medium | High | 24.5 | 180 | Deepen: formula, worked example, inventory-method vs theoretical, step-by-step HowTo/FAQ; target pos <8 | /how-to-calculate-food-cost |
| 9 | food cost formula | Food cost | Informational | Medium | Medium | 11.5 | 539 | Add dedicated formula section with H2 'Food cost formula'; resolve cannibalization between the two pages | /food-cost-percentage |
| 10 | recipe costing template | Templates | Transactional | Medium | High | 22.0 | 234 | Add Google Sheets version + Excel download landing, on-page preview, FAQ | /recipe-costing-template |
| 11 | recipe costing app | Recipe costing | Commercial | Medium | Medium | 5.8 | 353 | Link /recipe-costing to homepage app section; add app-focused section | /recipe-costing |
| 12 | menu costing app / restaurant food cost calculator | Menu pricing | Commercial | High | Medium | 10.0 | 300 | Strengthen /menu-pricing-calculator and add restaurant-specific page | /menu-pricing-calculator |
| 13 | how much does sourdough bread cost | Pricing pages (buyer intent) | Informational | Low | High | 7.0 | 2817 | Rework page: lead with 'cost per loaf at home vs bakery' answer table, then seller pricing section; FAQ schema | /pricing/sourdough-bread |
| 14 | how much do brownies cost / cost to make brownies | Pricing pages (buyer intent) | Informational | Low | High | 5.2 | 6671 | Same buyer-intent reframe (cost per batch, per brownie, retail price range) | /pricing/brownies |
| 15 | how much does it cost to make a pizza | Pricing pages (buyer intent) | Informational | Low | Medium | 11.5 | 100 | Add 'cost to make at home / per pizza' headline block, move up from pos 11.5 | /pricing/pizza |
| 16 | how much does apple pie cost | Pricing pages (buyer intent) | Informational | Low | Medium | 6.0 | 161 | Buyer-intent reframe | /pricing/apple-pie |
| 17 | how much does smoothie cost | Pricing pages (buyer intent) | Informational | Low | Medium | 4.5 | 121 | Add 'smoothie shop price' vs 'cost to make' table | /pricing/smoothies |
| 18 | food truck menu pricing | Segment pages | Informational | Medium | High | None | None | NEW page + calculator walkthrough | /food-truck-menu-pricing |
| 19 | catering pricing per person | Segment pages | Informational | Medium | High | None | None | NEW page: per-person catering pricing + calculator | /catering-pricing-calculator |
| 20 | restaurant food cost percentage / ideal food cost percentage by restaurant type | Benchmarks | Informational | High | High | 6.8 | 2958 | NEW benchmarks page by concept (bakery 25-35%, cafe, pizzeria, food truck 25-35%, catering 25-30%); refresh existing page CTR | /food-cost-percentage-by-restaurant-type |
| 21 | recipe costing google sheets template | Templates | Transactional | Medium | High | None | None | NEW Google Sheets landing page | /google-sheets-recipe-costing-template |
| 22 | meez alternative / marketman alternative / apicbase alternative | Comparison | Commercial | Medium | Medium | None | None | NEW per-competitor vs pages; expand /compare | /compare/meez-alternative |
| 23 | biryani cost per plate / biryani price | India | Informational | Low | Medium | 5.2 | 2888 | Add INR examples, per-plate cost, regional pricing; create India hub page | /pricing/biryani |
| 24 | bakery pricing calculator | Bakery | Commercial | Medium | Medium | 9.5 | 775 | Add cottage-food/home-baker angle and overhead inputs | /bakery-pricing-calculator |
| 25 | how much to charge for baked goods / cottage food pricing | Home bakers | Informational | Medium | Medium | None | None | NEW home-baker pricing guide | /how-to-price-baked-goods |

## PAA / Questions

| Question | source_type | Intent | Stage | Answered | Target | Format | Note |
|--|--|--|--|--|--|--|--|
| how much does sourdough bread cost | gsc_query | Informational | TOFU | partially | /pricing/sourdough-bread | answer table + FAQ | 2817 impr, 0 clicks, pos ~7 (GSC) |
| how much does it cost to make a pizza | gsc_query | Informational | TOFU | partially | /pricing/pizza | answer box | 100 impr, pos 11.5 (GSC) |
| how much do brownies cost / cost to make brownies | gsc_query | Informational | TOFU | partially | /pricing/brownies | answer table | 97 impr (GSC) |
| how much does apple pie cost | gsc_query | Informational | TOFU | partially | /pricing/apple-pie | answer table | 161 impr (GSC) |
| what's the best food cost calculator for restaurants? | gsc_query | Commercial | MOFU | yes (homepage) | / | list/comparison | ~184 impr (GSC) |
| how to calculate food cost | gsc_query | Informational | TOFU | yes | /how-to-calculate-food-cost | HowTo steps | 178 impr at pos ~34 for question form (GSC) |
| what is a good food cost percentage for a restaurant | autocomplete_or_forum | Informational | TOFU | partially | /food-cost-percentage-by-restaurant-type | definition + table | Question-mining fallback; benchmarks 28-35% per Toast/ChowNow |
| what is a good food cost percentage for a food truck | inferred_question | Informational | MOFU | no | /food-truck-menu-pricing | table | 25-35% commonly cited by vendor guides |
| how do you price a cake for profit | inferred_question | Informational | MOFU | yes | /how-to-price-cakes | formula |  |
| how much should I charge for catering per person | inferred_question | Commercial | MOFU | no | /catering-pricing-calculator | formula + range | Observed via SERP: Toast, Thumbtack |
| how to cost a recipe in Excel / Google Sheets | inferred_question | Transactional | MOFU | partially | /google-sheets-recipe-costing-template | download + steps |  |
| what is the markup on food at a restaurant | inferred_question | Informational | TOFU | no | /food-cost-percentage-by-restaurant-type | formula |  |
| what is the difference between food cost and COGS | inferred_question | Informational | TOFU | no | /food-cost-percentage | definition |  |
| meez vs CostMyDish / cheapest recipe costing software | inferred_question | Commercial | BOFU | partially (/compare thin) | /compare | comparison table |  |
| how much does a plate of biryani cost to make | inferred_question | Informational | TOFU | partially | /pricing/biryani | answer box | Observed SERP: Petpooja, DineOpen, news |

## Competitor Snapshot

Selection: Organic/App results observed on 'recipe cost calculator free', 'cake pricing calculator', 'food cost calculator app restaurant', 'meez vs apicbase vs marketman' WebSearches (2026-12)

- **Craftybase (craftybase.com)**: Free cake-pricing, food-cost calculators and recipe-costing template (Excel/Numbers/Sheets); formula + margin benchmarks (25-40%). Dimensions: landing_pages: Multiple free-tool pages per niche; depth: Formula, margin benchmarks, worked logic; proof: Brand authority among makers; schema: not verified; tools_assets: Free calculators + downloadable template; pricing_clarity: Product pricing separate from tools. Versus CostMyDish: CostMyDish has comparable calculator/template pages but fewer niches and no Google Sheets landing.
- **Toast (pos.toasttab.com/blog)**: Guides on food truck menu pricing, catering pricing, baked goods pricing, food cost % with benchmarks and formulas. Dimensions: landing_pages: Dozens of segment guides; depth: Long guides with formulas and ranges; proof: Big-brand authority; schema: not verified; tools_assets: Some calculators; pricing_clarity: n/a (POS). Versus CostMyDish: CostMyDish has no segment guides (food truck, catering, bakery, cafe) -> largest gap.
- **Petpooja (blog.petpooja.com)**: Free recipe costing, food cost and menu pricing calculators with India/INR examples and 28-35% benchmark. Dimensions: landing_pages: Separate page per free tool; depth: Medium; proof: India restaurant POS brand; schema: not verified; tools_assets: Free no-sign-up calculators; pricing_clarity: n/a. Versus CostMyDish: Owns India intent; CostMyDish only has /pricing/biryani.

meez, Apicbase, MarketMan, xtraCHEF appear mainly in Capterra/GetApp alternatives listings (aggregators), not first-party comparisons; CostMyDish /compare is only 279 words and has no per-competitor pages.

## Content Gap Matrix

| Topic | Type | Stage | Why | Format | Priority | Effort | Target keyword | URL |
|--|--|--|--|--|--|--|--|--|
| Food truck menu pricing guide + calculator | missing page (segment) | MOFU | Named audience; SERP led by Toast/Upmenu guides; no CostMyDish page | Guide + embedded calculator, 25-35% benchmark, example menu | High | Medium | food truck menu pricing | /food-truck-menu-pricing |
| Catering pricing per person calculator | missing page (segment) | MOFU | Named audience; Toast/Thumbtack/FreshBooks rank; high-ticket users | Calculator + per-person formula + ranges | High | Medium | catering pricing per person | /catering-pricing-calculator |
| Food cost percentage by restaurant type (benchmarks) | missing page (benchmark data) | TOFU | /food-cost-percentage has 2,958 impr but CTR 0.4%; benchmark table by concept is linkable and cited | Benchmark table (bakery, cafe, pizzeria, food truck, catering, fine dining) with sources | High | Low | ideal food cost percentage by restaurant type | /food-cost-percentage-by-restaurant-type |
| Recipe costing Google Sheets template | missing page | Transactional | Existing template page ranks 22 for the query; Craftybase/Jotform/Etsy compete; sheet drives app trials | Landing page with preview, copy-to-Sheets link, upsell to app | High | Low | recipe costing google sheets template | /google-sheets-recipe-costing-template |
| Restaurant menu costing / menu engineering page | missing page | MOFU | Existing /menu-pricing-calculator only 1,075 impr; restaurants are core audience | Guide + calculator + menu-engineering matrix | High | Medium | restaurant menu costing | /restaurant-menu-costing |
| meez alternative (per-competitor vs pages) | comparison | BOFU | Only a thin /compare; capture BOFU alternative searches | One page each: vs meez, vs MarketMan, vs Apicbase, vs spreadsheets, vs Craftybase; verified facts only | High | Medium | meez alternative | /compare/meez-alternative |
| Home baker / cottage food pricing guide | missing page (segment) | MOFU | Core audience (home bakers); cottage-food SERPs by Toast, UCANR, Findhomegrown | Guide with formula and 30-40% targets (sourced) | Medium | Medium | how to price baked goods for profit | /how-to-price-baked-goods |
| India/INR food cost hub (biryani, thali, dosa etc.) | country-specific | MOFU | Petpooja owns the intent; /pricing/biryani already 2,888 impr | Hub /in/ with INR examples, per-plate cost, GST note (verify) | Medium | Medium | food cost calculator India | /food-cost-calculator-india |
| UK/NZ/AU variants (GBP, NZD, AUD, metric units, VAT/GST) | country-specific | MOFU | Audience signals in UK/NZ/AU; localized units reduce friction | /uk/, /nz/, /au/ variants with hreflang and local examples | Medium | High | food cost calculator UK | /uk/food-cost-calculator |
| More /pricing/* dishes with demand (cake, cheesecake exists; add banana bread-style: chocolate chip cookies, cinnamon rolls exist; add bagels, focaccia, lasagna, fried chicken, ramen, burritos, pancakes, waffles, croissant sandwich, cold brew exists) | programmatic content | TOFU | /pricing/* pages avg pos 4.4-7 with 2-6k impr each; template proven | Reuse template but with buyer-intent answer first. Validate dish list against GSC/keyword tool before building | High | Low per page | how much does [dish] cost to make | /pricing/focaccia |
| Cost to make a cake / /pricing/cake page | missing page | TOFU | 'cake cost' 1,375 impr pos 9.4 | Cost per cake by size table | High | Low | how much does it cost to make a cake | /pricing/cake |
| Food cost vs COGS / markup vs margin explainers | explainer | TOFU | Supports hub, captures definitional PAA | Short explainers, 800-1200 words | Low | Low | food cost vs cogs | /food-cost-vs-cogs |
| Plate cost / portion cost calculator | tool | MOFU | Plate-cost searches seen (Toast, Petpooja) | Calculator page | Medium | Medium | plate cost calculator | /plate-cost-calculator |
| Ingredient price per serving calculator | tool | MOFU | GSC: ingredient cost calculator 159 impr pos 8.9; price per serving calculator 77 pos 8.4 | Tool page | Medium | Low | ingredient cost calculator | /ingredient-cost-calculator |
| Compare/Proof: case studies + reviews | trust/E-E-A-T | BOFU | Brand demand tiny (~140 impr); app-store ratings/testimonials absent from crawl | Case studies, testimonials | Medium | Medium | costmydish reviews | /case-studies |

## Hub and Spoke

Site has multi-topic content (calculators, guides, 24 /pricing/ pages); hub/spoke is warranted.
- Hub /food-cost-calculator (Food cost): /how-to-calculate-food-cost, /food-cost-percentage, /food-cost-percentage-by-restaurant-type (new), /food-cost-vs-cogs (new), /plate-cost-calculator (new)
- Hub /recipe-cost-calculator (Recipe costing): /recipe-costing, /recipe-costing-template, /google-sheets-recipe-costing-template (new), /ingredient-cost-calculator (new)
- Hub /pricing (Dish pricing (programmatic)): all /pricing/* dishes grouped: bakery, cafe/beverage, savory/restaurant, India
- Hub /menu-pricing-calculator (Restaurants and segments): /restaurant-menu-costing (new), /food-truck-menu-pricing (new), /catering-pricing-calculator (new)
- Hub /cake-pricing-calculator (Bakers): /how-to-price-cakes, /bakery-pricing-calculator, /how-to-price-baked-goods (new), /pricing/cake (new)
- Hub /compare (Comparison): /compare/meez-alternative (new), /compare/marketman-alternative (new), /compare/apicbase-alternative (new), /compare/spreadsheets (new)

Internal link rules:
- Each /pricing/* page: link up to /pricing hub, to its cluster hub calculator, and to 2-3 sibling dishes (crawl: several pricing pages have only 1 inlink: apple-pie, cake-pops, croissants, donuts, scones).
- Each hub links to all its spokes; each spoke links back to hub (bidirectional) and to 2 sibling spokes.
- Segment pages (food truck, catering, restaurant) link to /food-cost-percentage-by-restaurant-type and to /menu-pricing-calculator.
- Benchmarks page <-> /food-cost-percentage and /how-to-calculate-food-cost; set clear primary keywords to avoid cannibalization.
- Home page links to the 6 hubs in a contextual block; use descriptive anchors, not only nav/footer.

## Cannibalization

- /food-cost-percentage vs /how-to-calculate-food-cost vs /food-cost-calculator all target 'food cost' formula/calculation queries: assign formula->how-to-calculate, benchmark->percentage, tool->calculator.
- /recipe-cost-calculator vs /recipe-costing vs /recipe-costing-template: calculator=tool, recipe-costing=explainer, template=download. /recipe-costing at pos 14.4 with 1.7k impr is the weakest.
- /cake-pricing-calculator vs /how-to-price-cakes vs /bakery-pricing-calculator: differentiate tool/guide/bakery commercial.
- '/ non-www' duplicate resolved via 308 (GSC shows both historic).

## Key finding
Dish /pricing/* pages rank 4.4-7 but CTR 0.2-1% because intent is buyer/maker cost ('how much does X cost') while pages are seller-framed. Total ~110k page impressions at <1.5% CTR across pages.