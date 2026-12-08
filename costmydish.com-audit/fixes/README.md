# Fix kit: costmydish.com

| File | What it does | Where it goes | Ready to paste? |
|---|---|---|---|
| 01-organization-schema.jsonld | Organization and WebSite schema linked by @id. Replaces the 3 copies of Organization on each page. | Every page, `<head>` | After the `sameAs` URLs are filled in |
| 02-software-schema.jsonld | MobileApplication and WebApplication schema | Homepage and calculators | Yes, after a quick review |
| 03-llms.txt | Optional llms.txt | /llms.txt | Yes |
| 03-robots.txt | robots.txt with an added Content-Signal line (a draft standard) | /robots.txt | Optional |
| 04-titles-and-descriptions.csv | 20 title and description rewrites | Page metadata | 2 rows contain TO CONFIRM |
| 05-copy-and-offsite.md | Homepage "best for" block and store/profile edits | Homepage, App Store, Play | Has TO CONFIRM items |
| 06-pricing-answer-blocks.md | Answer blocks for the top pricing pages | /pricing/*, under the H1 | Retail ranges marked [CHECK] |

## TO CONFIRM before publishing
- Retail price ranges for each dish. Each needs a cited source; otherwise leave the retail sentence out.
- `sameAs` URLs for the social and directory profiles once they exist.
- Named author or reviewer for the guides.
- The correct current subscription prices, so the site and both stores match.
- The biryani example: which currency it uses and the converted values.

## Verify after deploying
- Rich Results Test: https://search.google.com/test/rich-results
- URL Inspection in Search Console: request indexing for each changed page.
- `curl -s https://www.costmydish.com/contact | grep -c email-protection` should print 0.
