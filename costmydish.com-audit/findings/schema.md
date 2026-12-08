# Schema audit - costmydish.com (8 pages sampled, static fetch; 200 OK)
Sampled: /, /recipe-cost-calculator, /food-cost-calculator, /how-to-calculate-food-cost, /pricing/brownies, /pricing, /how-to-price-cakes, /recipe-costing-template. All JSON-LD blocks parse as valid JSON.

## Detected
- Site-wide (all pages): Organization (separate block), WebSite (with inline publisher Organization), MobileApplication + Offer (price 0 USD, App Store + Play URLs).
- BreadcrumbList: all except home.
- FAQPage: home (8 Q), calculators, guides, brownies (3-4 Q each). Absent on /pricing.
- WebApplication + Offer + isPartOf: /recipe-cost-calculator, /food-cost-calculator.
- Article: guides, /pricing/brownies, /recipe-costing-template (author Organization, datePublished/dateModified 2026-10-28, image og-image.png, publisher).
- CollectionPage with hasPart Articles: /pricing.

## Issues
1. Medium: Organization declared 3 times per page (standalone, WebSite.publisher, Article.publisher) with no @id, so entities are not linked. Consolidate with @id graph (fixes/01).
2. Medium: Organization.sameAs is an empty array. Remove it, or fill with real profiles (TO CONFIRM; no social links found on homepage).
3. Medium: Organization.logo is a bare URL string; use ImageObject. Also add the logo to confirm min size (not checked).
4. Low: Site-wide MobileApplication is emitted on every page, including guides; a site-wide app entity is fine but the entity should be referenced by @id. Emit full block on home only (fixes/02).
5. Low: WebApplication names are page titles ("Recipe cost calculator - cost per serving in 2 minutes"); use a clean product name. Duplicate Offer is fine. Two app entities (MobileApplication, WebApplication) share the name/product; link via @id.
6. Info: FAQPage on 7 of 8 pages. Google retired FAQ rich results on all sites 2026-05-07: no SERP benefit, AI/GEO benefit unconfirmed. Keep optional; do not add more. Markup is valid.
7. Info: Article dateModified equals datePublished on all pages (2026-10-28); update when content changes. Article author is Organization; a named Person author would add E-E-A-T (TO CONFIRM).
8. Info: Article image is the generic og-image.png on every page; page-specific images preferred.
9. Info: Mixed type arrays reported by the parser (e.g. ImageObject) are nested types, not errors.
10. Info: /pricing CollectionPage has no FAQ; fine.

## Opportunities
- WebApplication on /recipe-costing-template? It is a download template, not an app: skip. Consider no schema beyond Article.
- Add aggregateRating to apps only if real store ratings are verified (TO CONFIRM). Not observed on site.
- Do NOT add HowTo (deprecated). Do not add SpecialAnnouncement.
- Optionally add `screenshot`, `softwareVersion`, `featureList` to the app (TO CONFIRM; not observed).

## TO CONFIRM (omitted from fixes)
- Social/sameAs profile URLs; foundingDate; address/contactPoint beyond email; store ratings/review counts; Person author names; app screenshots/version; Organization alternate legal name.

## Implementation
- fixes/01-organization-schema.jsonld: replace the standalone Organization, WebSite, and inline publishers; reference `{"@id":"https://www.costmydish.com/#organization"}` in Article publisher.
- fixes/02-software-schema.jsonld: MobileApplication (home/site-wide) plus WebApplication (calculator page). Put the WebApplication on its page only; adjust url/name per calculator (/food-cost-calculator).
