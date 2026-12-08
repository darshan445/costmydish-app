# Agentic readiness: www.costmydish.com (checked 2026-12-04)

## Lighthouse Agentic Browsing
Not measurable: PSI HTTP 429 (daily quota, no API key) for mobile and desktop. Configure a Google API key (/seo google setup) and rerun. No fraction reported.

## Agent-UX heuristic (separate from Lighthouse; status complete)
- Home: 100 (34 named links, 0 unnamed interactive, 707 a11y nodes)
- /food-cost-calculator: 100 (9 buttons, 101 interactive nodes, 0 unlabeled inputs)
- /recipe-cost-calculator: 100 (11 buttons, 117 interactive nodes, 0 unlabeled)
- Note: 28 and 36 inputs lack aria attributes but all have labels; no div-onclick widgets. Calculators are real semantic controls. Heuristic only, not a task-completion test.

## Findings
- P0 pass: server-rendered (1285 words without JS), robots.txt 200, 404s are real 404s.
- P1 info: No Content-Signal in robots.txt (draft, CC0 Cloudflare policy; Google does not act on it; checked 2026-09-23). Draft: fixes/03-robots.txt.
- P1 info: no /llms.txt (404). Community spec; adds a counted Lighthouse pass. Draft: fixes/03-llms.txt (review wording).
- P2 opportunity: no WebMCP (W3C CG draft, not a standard). The calculators use no <form> elements, so declarative annotation is not applicable; imperative registerTool would be needed.
- P3 opportunity: no Markdown delivery (HTML only, no Vary: Accept), no ai-catalog.json (draft), no api-catalog/OAuth/A2A/UCP: all not applicable, nothing to publish.
- Minor: robots.txt uses nonstandard "Host:" line (ignored by most crawlers, harmless).

## Access policy (robots.txt, single * group, Allow: /)
- Training (GPTBot etc.): allowed via *
- Search (OAI-SearchBot etc.): allowed via *
- User-triggered (Claude-User honours robots; ChatGPT-User may not apply; Perplexity-User/Google-Agent generally ignore): not blocked
Blocked paths: /confirm, /dashboard, /forgot-password, /reset-password, /update-password, /delete-account, /get.
Decide whether training=allowed is intended; if not, add named groups.

## Standards notes (vendor-matrix checked 2026-09-23)
WebMCP, Content-Signal, ai-catalog.json: drafts/proposals. llms.txt: community proposal.
