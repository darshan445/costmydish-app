# CostMyDish action plan

**Goal:** more clicks and more app users.
**Baseline (2026-12-01):** 104 clicks/day, 8,261 impressions/day, average position 6.5, CTR 1.26%.

Each task lists its priority, where the change is made, effort, what it depends on, how to check it worked, and the early sign to watch.

## Quick wins (days 1–7)

**0. Find the unanswered questions with Search Console regex (the regex method, adapted)**
- Priority: Critical. This tells you which questions tasks 1, 2 and 9 should answer.
- Where: Search Console, then Performance, then Search results, then Add filter, then Query, then Custom (regex). Set the date to Last 16 months.
- Effort: Low (about 15 minutes; I already ran these once, and the results are in `raw/gsc-summary.md`)
- Regexes to use:

| Regex | What it finds | Use it for |
|---|---|---|
| `^how (much\|to)\|cost to make\|sell for\|charge for` | Cost questions, your main opportunity | Answer blocks on the pricing pages (task 1) |
| `^(who\|what\|when\|where\|why\|how\|which\|can\|does\|do\|is\|are\|should\|will)\b` | All questions (the regex method's line) | Guides and FAQ headings (tasks 2 and 9) |
| `^(?:\S+\s+){5,}\S+$` | 6+ word searches (the small-site version of the method) | AI-chat-style questions for the homepage "best for" block (task 11) |
| `cake\|cupcake\|brownie\|cookie\|bread\|pie` | Bakery demand | Picking new `/pricing/*` pages (task 9) |

- Rules (where I differ from the original method):
  - Use 20+ impressions per query, not 100. Your volumes are smaller.
  - Group the questions by page, then fix each page once.
  - Turn a query into a heading word for word **only if it's a real question**. Skip maths homework ("12 tacos for $8.88…") and text pasted from AI chats.
  - Work on pages at positions 8–15 first. These are /how-to-calculate-food-cost (pos 11.3), /recipe-costing (14.4), /food-cost-calculator for "food cost calculator" (10) and /pricing/pizza for "cost to make a pizza" (11.5).
- Check: every question group with 20+ impressions is mapped to a page in `fixes/06-pricing-answer-blocks.md` or task 9.

**1. Answer block and new titles on the top 10 pricing pages**
- Priority: Critical
- Where: Codebase
- Effort: Low (one component plus data per page)
- Files: `fixes/06-pricing-answer-blocks.md` and `fixes/04-titles-and-descriptions.csv`
- Depends on: retail price ranges with sources. Without them, publish only the cost-to-make sentence.
- Check: Search Console CTR for /pricing/* after 3–4 weeks.
- Early sign: CTR on /pricing/sourdough-bread above 1%.

**1b. Answer at the top of the guides ranking 8–15 (the regex method's steps 6–7)**
- Priority: High
- Where: Codebase
- Effort: Low
- Pages:
  - **/how-to-calculate-food-cost**, pos 11.3, 6,218 impressions, 0.45% CTR. Add an H2 "How do you calculate food cost?" with the formula in the first two sentences: "Food cost per serving = total ingredient cost ÷ servings. Food cost % = cost per serving ÷ selling price × 100."
  - **/food-cost-percentage**, for "food cost formula" (539 impressions, pos 11.5). Add an H2 "What is the food cost formula?" with a 2-sentence answer.
  - **/recipe-costing**, pos 14.4, for "how to cost out a recipe" and "how do you cost out a recipe". Add an H2 with that question and a 2-sentence answer.
- Check: these pages move from position 11–14 into the top 8.

**2. Fix factual errors**
- Priority: High
- Where: Codebase
- Effort: Low
- What: biryani currency (INR in the meta, $ in the body); the sourdough FAQ's "15%" against its own 30% example; the FAQ's 21.5% that should be 21.4%.
- Check: meta and body numbers match.

**3. Link into the pricing pages**
- Priority: High
- Where: Codebase
- Effort: Low
- What: add a "Popular pricing guides" block on /recipe-cost-calculator, /food-cost-calculator, /cake-pricing-calculator, /how-to-price-cakes and the homepage. Add 2–3 related pricing pages at the bottom of each pricing page.
- Check: re-crawl shows at least 4 inlinks per pricing page.
- Early sign: average position on pricing pages improves.

**4. Add an app CTA after every calculation**
- Priority: High
- Where: Codebase
- Effort: Medium
- What: after a result appears on calculators and pricing pages, show "Save this recipe and track price changes: get the free app", with App Store and Play badges. On desktop, add a QR code or "send link to phone".
- Check: App Store and Play installs tagged with the page's `ct=` campaign.
- Early sign: installs per campaign tag.

**5. Fix the mobile header**
- Priority: High
- Where: Codebase
- Effort: Low
- What: the logo overlaps "Sign in"; add a mobile menu.
- Check: re-capture the mobile screenshot.

**6. Small technical fixes**
- Priority: Medium
- Effort: Low
- Remove hreflang tags (Codebase).
- Turn off Cloudflare Email Obfuscation, or use a contact form (Hosting/DNS).
- Remove the old `https://costmydish.com/sitemap.xml` in Search Console (Off-Site Accounts).
- Shorten the homepage title and description (Codebase).

**7. Request indexing for each changed URL (the regex method's step 8)**
- Where: Search Console, by hand. Paste each URL into URL Inspection and click Request indexing.
- Depends on: tasks 1, 1b, 2 and 3

## Strategic investments (weeks 2–8)

**8. Roll the answer block out to all ~30 pricing pages**
- Priority: High
- Effort: Low
- Depends on: task 1 results. Wait 3 weeks; if CTR rises, roll out.

**9. Create pages for queries that already show demand**
- Priority: High
- Where: Codebase
- Effort: Medium
- Pages, in order:
  1. /pricing/cake
  2. /food-cost-formula
  3. /ingredient-cost-calculator
  4. /price-per-serving-calculator
- Check: each new URL gains impressions within 2–4 weeks.

**10. Add trust signals (E-E-A-T)**
- Priority: High
- Where: Codebase
- Effort: Medium
- What: an About page (who builds CostMyDish and why), a named author or reviewer on guides, sources for the 25–35% food cost benchmarks, and "Prices checked {month year}" on pricing pages.
- Then: use a Person author in the Article schema.

**11. Make the brand consistent everywhere**
- Priority: High
- Where: Off-Site Accounts
- Effort: Low
- What:
  - Align subscription prices on the site, App Store and Play, and remove stale in-app purchase tiers.
  - Add "CostMyDish" to the store titles.
  - Make the free-plan wording the same on every surface.
- Then: create profiles (LinkedIn page, Instagram or TikTok, Product Hunt, Capterra/G2/GetApp, AlternativeTo), fill `sameAs`, and deploy `fixes/01-organization-schema.jsonld`.

**12. New audience and comparison pages**
- Priority: Medium
- Effort: Medium–High
- Pages:
  - /food-truck-menu-pricing
  - /catering-pricing-calculator
  - /food-cost-percentage-by-restaurant-type (benchmarks)
  - /google-sheets-recipe-costing-template
  - /how-to-price-baked-goods
  - /compare/* alternatives with sources, after rebuilding the thin /compare page
- Also: give each food-cost page one clear target keyword to stop them competing with each other.

**13. Earn mentions in "best app" lists and directories**
- Priority: Medium
- Where: Off-Site
- Effort: High
- What: pitch "best food costing app" and "recipe costing software" list articles; submit to Capterra, GetApp, AlternativeTo and Product Hunt; post useful answers on baking and restaurant subreddits and Facebook groups.
- Early sign: the brand appears in the 6 AI-search test queries.

**14. Improve mobile responsiveness (performance)**
- Priority: Medium
- Where: Codebase
- Effort: Medium
- What: cut unused and legacy JS, and defer analytics and non-critical scripts on the calculator. The calculator's Total Blocking Time is 633 ms.
- Check: lab TBT under 200 ms. Add a PageSpeed API key to get real-user field data.

**14b. Monthly regex review (ongoing)**
- Priority: Medium
- Where: Search Console
- Effort: Low (30 minutes a month)
- Each month, re-run the 4 regexes from task 0 for the last 3 months.
  - A new question with 20+ impressions goes to the page that ranks for it as an H2 plus a 2-sentence answer.
  - A dish or topic with demand but no page becomes a new page.
- I can run this through the Search Console connection and hand you the list.

**15. Optional**
- `/llms.txt` (`fixes/03-llms.txt`)
- Unique OG images per pricing page
- Security headers
- Real sitemap lastmod dates

## 30-day recheck: 2027-01-03
1. **Search Console:** pricing-page CTR against the baseline in `raw/gsc-summary.md`.
   - Target: above 2% on the top 10 pages.
   - Overall clicks/day: 150 or more.
2. **New pages:** each has impressions.
3. **AI-search queries:** re-run these 6:
   - "best food cost calculator app"
   - "free recipe cost calculator"
   - "how to calculate food cost"
   - "recipe costing app for bakers"
   - "CostMyDish"
   - "CostMyDish app store reviews"
4. **Rich Results Test:** run it on the homepage and /pricing/brownies.
   - Target: one Organization entity with sameAs.
5. **Contact pages:** /contact and the legal pages have no `/cdn-cgi/l/email-protection` links.
6. **App analytics:** installs by `ct=` campaign tag from the pricing pages.
7. **Regex check:** re-run the task 0 regexes.
   - The answered questions should now show clicks, where before they had 0.
   - The guides from task 1b should be in the top 8.
