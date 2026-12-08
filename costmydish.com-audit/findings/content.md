# Content quality: costmydish.com (2026-12-04)

Score 68/100. E-E-A-T 52 (Experience 55, Expertise 45, Authoritativeness 35, Trust 70). AI citation readiness 66.

## Deterministic checks
- content_quality.py on 6 sampled pages: overall 76-94, zero filler, zero AI-phrase hits. Lowest: /recipe-cost-calculator (density 0.34).
- metadata_template.py: 44 pages, templated 0%, site_risk low, no shared CTA. Caveat: all /pricing/* descriptions share one sentence frame (unique numbers).

## Findings
See content.json (C1-C8). Top: pricing pages answer the seller question while queries are buyer/maker; no author/About/sources; templated pricing skeleton; no visible dates on price-sensitive figures; four overlapping food-cost guides.

## Fact contradictions
1. /pricing/biryani meta says INR2.72/INR9.06; body says $2.72/$9.06.
2. /pricing/sourdough-bread FAQ "ingredients under 15%" vs page's own 30% example.
3. /compare competitor prices/claims unsourced (TO CONFIRM).
4. Food cost % ranges unsourced (TO CONFIRM).

## Fix kit
/home/cipl1668/.config/Claude/scratch-workspaces/f55eb08e-f9e3-4963-83fb-c806f7b91b24/a6e55f13-79c5-4631-a048-8623c999cc7d/scratch-2026-12-04-dd3ef4/costmydish.com-audit/fixes/04-titles-and-descriptions.csv (20 rows, columns url,current_title,new_title,current_desc,new_desc,reason). Descriptions only use figures from each page's own worked example; no market prices invented.
