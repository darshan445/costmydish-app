# Technical SEO findings: costmydish.com

Technical score: 78/100. Crawl: 45 pages, 44x200, 1x404 (email-protection). No duplicate titles/descriptions/H1s, no orphans.

## T1 [High] Internal linking
- Finding: Pricing pages are a thin, uneven link graph: 5 /pricing/* pages (apple-pie, cake-pops, croissants, donuts, scones) have exactly 1 inlink (the hub); cold-brew/latte/lemonade/smoothies have 4; the rest 7-14. Related-links modules link only within small clusters. Pricing pages with GSC impressions but low CTR (apple-pie 5,111 impr, donuts 2,402) are the weakest linked.
- Evidence: crawl-summary.json least_linked_pages; GSC
- Fix: Add a 'related' module of 6-8 cross-cluster links to every pricing page; link pricing pages from relevant guides/calculators (cake-pricing-calculator -> cupcakes, cake-pops, cheesecake, etc.).
- Effort: S

## T2 [High] Internal linking
- Finding: Guides and calculators do not link to /pricing/* pages. /how-to-price-cakes has no links to any pricing page (only sitewide nav/footer). Pricing pages do link to calculators (food-cost-calculator x3, recipe-cost-calculator, cake/bakery/menu calculators, guides), so the flow is one-directional.
- Evidence: curl of /how-to-price-cakes and /pricing/apple-pie
- Fix: Add contextual in-body links from guides/calculators to the matching pricing pages with descriptive anchors.
- Effort: S

## T3 [High] Templating / thin-duplicate
- Finding: ~30 /pricing/* pages share an identical template: same schema stack (Article, FAQPage, MobileApplication, Organization, BreadcrumbList), 1,270-1,700 words, near-identical meta desc length (147-157) and outlink count (21/24/26 by cluster). Titles/descriptions are unique (0 duplicates), so no hard duplicate, but GSC shows 4,000-6,700 impressions at pos 5-7 with 0.2-1.0% CTR, which suggests snippets and answers are not winning clicks. Note the 'how much does X cost' queries (e.g. sourdough 2,817 impr, 0 clicks).
- Evidence: crawl-summary.json; gsc-summary.md
- Fix: Audit for templated filler vs unique data (regional prices, ingredient-level costs). Put the direct price answer in title/meta/first paragraph. Consider noindex or merging low-value ones (pasta, donuts) if unique value cannot be added.
- Effort: M

## T4 [Medium] Broken links
- Finding: /cdn-cgi/l/email-protection returns 404 and is linked from /contact, /privacy, /refund-policy, /terms. This is Cloudflare email obfuscation href that is not rewritten for the crawler; likely harmless to users with JS, but it counts as a broken internal link in audits.
- Evidence: crawl-summary.json broken_internal_links
- Fix: Disable Cloudflare Email Address Obfuscation or use a plain mailto: link / contact form.
- Effort: S

## T5 [Medium] Hreflang
- Finding: Homepage and pricing pages declare 6 hreflang tags (en-US, en-GB, en-CA, en-AU, en-IN, x-default), all pointing to the SAME URL. This is a self-referencing no-op: there are no regional variants. It adds no value and can be misread as misconfiguration. Not found on sitemap. Defer detailed validation to seo-hreflang.
- Evidence: homepage.html; curl /pricing/apple-pie
- Fix: Remove the hreflang block unless real regional pages exist (single lang='en').
- Effort: S

## T6 [Medium] Metadata
- Finding: Homepage title 74 chars (limit ~60) and description 189 chars (~160) will truncate. Many other meta descriptions also exceed 160 (e.g. food-cost-percentage 213, menu-pricing-calculator 195, recipe-cost-calculator 192, recipe-costing-template 195, 183-185 on others). Titles: recipe-costing-template 68, how-to-calculate-food-cost 66, recipe-costing 66, pricing 66, food-cost-calculator 65. Legal pages have short titles/descriptions (privacy 27/70).
- Evidence: page_checks.py; crawl-summary.json
- Fix: Tighten homepage title to <=60 and descriptions to <=155 with the primary keyword up front.
- Effort: S

## T7 [Medium] Security headers
- Finding: HSTS present (max-age 63072000) but no includeSubDomains/preload. CSP, X-Content-Type-Options, X-Frame-Options/frame-ancestors, Referrer-Policy absent. TLS 1.3, cert valid (86 days, Google Trust Services, covers apex+wildcard).
- Evidence: transport_check.py
- Fix: Add the security headers via next.config headers() or the Vercel/Cloudflare layer; add includeSubDomains after verifying subdomains.
- Effort: S

## T8 [Low] Redirects
- Finding: http://costmydish.com -> https://costmydish.com -> https://www.costmydish.com is 2 hops (308 then 308); http://www and https://apex are 1 hop to final. Only the apex http variant is a 2-hop chain; all are permanent 308 and resolve to 200. Both Cloudflare and Vercel in the path (cf-cache-status DYNAMIC, x-vercel-cache HIT). GSC shows apex / still had 829 clicks, 15,888 impr (pos 8.8) historically, so equity is consolidating.
- Evidence: curl -IL
- Fix: Optional: redirect http apex straight to https www in one hop. Keep 308s; monitor GSC for apex consolidation.
- Effort: S

## T9 [Low] Caching
- Finding: Pages return cache-control: public, max-age=0, must-revalidate (Vercel default, x-vercel-cache HIT), OK but no browser caching of HTML; Cloudflare reports DYNAMIC (HTML not cached at edge).
- Evidence: curl -I
- Fix: Consider s-maxage/ISR on static pricing pages and a Cloudflare cache rule.
- Effort: S

## T10 [Low] Thin/utility pages
- Finding: /compare (279 words), /login (8), /refund-policy (269) under 300 words. /login and account paths: robots disallows /dashboard, /confirm etc., but /login itself is indexable and in nav with 42 inlinks. /compare is a commercial page that deserves more content.
- Evidence: crawl-summary.json
- Fix: noindex /login (do not block in robots if using noindex). Expand /compare with real comparison content.
- Effort: S

## T11 [Low] Canonical / URLs
- Finding: Canonicals are self-referencing and absolute; homepage canonical/hreflang lack trailing slash (https://www.costmydish.com) while final URL is /, which is equivalent. Template .xlsx (/templates/recipe-costing-template.xlsx) is crawlable with 1 inlink and is in neither robots nor sitemap issues. Sitemap: 42 URLs, all 200, all lastmod identical (2026-11-05T04:57:56Z), so lastmod is not informative; no orphans (orphans_verified true).
- Evidence: crawl-summary.json; sitemap.xml
- Fix: Emit real per-page lastmod. Remove Host: directive from robots.txt (non-standard, ignored by Google).
- Effort: S

## T12 [Low] Robots/sitemap
- Finding: robots.txt valid: Allow /, disallows account paths, declares sitemap (200, valid urlset). No AI crawler rules. Also 'Disallow: /get' – verify it is not a deep link/app-store redirect path that is linked from pages.
- Evidence: robots.txt; sitemap-discovery.json
- Fix: Add explicit AI-crawler policy if desired; confirm /get purpose.
- Effort: S

## T13 [Info] JS rendering
- Finding: Next.js (Turbopack) with server-rendered HTML: homepage 112KB, 1,170 words and 4 JSON-LD blocks in raw HTML, 1 H1, no heading skips. No CSR dependency for content. Calculator interactivity is client-side (ok). Schema is valid JSON (0 invalid); FAQPage rich results are restricted for most sites since 2023, so low value. Mobile: viewport present, images have alt and dimensions.
- Evidence: page_checks.py; homepage.html
- Fix: None needed.
- Effort: -

## T14 [Info] CWV
- Finding: Lab data unavailable: PSI returned HTTP 429 (quota). No CrUX field data collected; CWV not assessed beyond source (3 images, all sized, first image not lazy, DOM 393 nodes, small).
- Evidence: lh_agentic.json
- Fix: Re-run PSI with API key.
- Effort: S

