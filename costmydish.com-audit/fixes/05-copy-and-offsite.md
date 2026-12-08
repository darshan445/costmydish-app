# Copy and Off-Site Edits (verified facts only; TO CONFIRM otherwise)

## Verified facts usable in copy
- Free plan on site: 3 dishes and 20 ingredients, no credit card (site FAQ).
- Hobbyist $6.99/mo or $59.99/yr (US, per site FAQ); Business tier exists (App Store lists Business $9.99/mo, $79.99/yr: TO CONFIRM current).
- Platforms: iOS and Android; web calculator needs no sign-up.
- Formula: Ingredient cost = (price paid / amount bought) x amount used / (1 - waste %).

## Off-Site Accounts
1. App Store title/subtitle (TO CONFIRM char limits 30/30): "CostMyDish: Food Cost Calculator" / "Recipe Costing & Margins". Reconcile IAP price list so US prices match website ($4.99 vs $6.99 and $39.99 vs $59.99 duplicates: TO CONFIRM which are live).
2. Seller name: currently an individual ("Darshan Thakor"). TO CONFIRM whether to move to an organization account named CostMyDish; do not change without owner decision.
3. Google Play: verify title, developer name, website field = https://www.costmydish.com, short description repeating the free-plan limits exactly (3 dishes, 20 ingredients).
4. Store description first line (draft): "CostMyDish is a food costing and recipe pricing app for restaurants, cafes, bakers, caterers and food trucks. Add ingredients with what you paid and see cost per serving, food cost % and a suggested price. Free plan: 3 dishes, 20 ingredients."
5. Ask mwm.ai-style aggregators to refresh (they will re-read store text after update); fix "5 recipes".
6. Create only real, owner-controlled profiles (TO CONFIRM they exist): LinkedIn company page, YouTube channel, Product Hunt, AlternativeTo, G2/Capterra. Bio draft for all: "CostMyDish is a food cost calculator and recipe costing app for restaurants, bakers, cafes, caterers and food trucks. Free plan available. www.costmydish.com". Use the identical name "CostMyDish" and link to https://www.costmydish.com.
7. Outreach (no paid placements disguised as reviews): request inclusion in "best food cost calculator" roundups; ask real users for store reviews (only 5 ratings today).

## Codebase/CMS
1. Organization JSON-LD: `"sameAs": []` -> list only verified URLs once created: ["<LinkedIn URL TO CONFIRM>","<YouTube URL TO CONFIRM>","https://apps.apple.com/us/app/costmydish/id6780339569","https://play.google.com/store/apps/details?id=com.costmydish.app"].
2. MobileApplication offers: keep price 0 but add description note "Free to download; optional subscriptions".
3. New /about page: who runs CostMyDish (name TO CONFIRM), contact, founding date TO CONFIRM; link from footer; add to sitemap.
4. FAQ fix: "21.5%" -> "21.4%" ($3.21 / $14.99 = 21.4%).
5. Homepage "best for" block (draft): "What's the best food cost calculator for restaurants? The best one is the one that matches how you work. If you cost dishes on your phone and want per-serving cost, food cost % and a suggested price in minutes, CostMyDish's free plan (3 dishes, 20 ingredients) covers it. If you need invoice scanning and POS integrations, larger tools such as meez or xtraCHEF are built for that (pricing TO CONFIRM; site currently says $75+/mo)."
6. /how-to-calculate-food-cost: add a section "Overall food cost % (restaurant-wide)": (Beginning inventory + purchases - ending inventory) / food sales x 100, with a worked example (e.g., $7,000 / $22,000 = 31.8%, example as in SpotOn's guide; attribute and link). Add a "Last reviewed" date and named author (TO CONFIRM).
7. Replace Cloudflare email-protection links (404 in crawl on /contact, /privacy, /terms, /refund-policy) with a plain mailto or contact form (email in schema: costmydish@gmail.com).
8. Optional /llms.txt: factual summary, key URLs only; no directives to AI systems.

## Recheck
Re-run the 6 queries on 2027-01-03 and compare appeared / domain_cited / factual_errors.
