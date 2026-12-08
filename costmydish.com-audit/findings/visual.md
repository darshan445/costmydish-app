# Visual findings: costmydish.com (2026-12-04)
Screenshots: screenshots/{home,calc,pricing}_{desktop,mobile}.png (desktop 1920x1080, mobile 375x812). Touch-target sizes are estimated from screenshots (2x DPR), not DOM-measured.

## Home /
- Desktop: H1, "Download free" (primary) and "Try the calculator online" (secondary) all above the fold; live example card shows 30% / Rs107.94 / Rs96.50. The hero card is dominated by a large logo, so the example looks decorative.
- Mobile: H1 and both CTAs above the fold (Download free ~163x44 CSS px, Try online ~241x45). Good. Download CTA lacks App Store / Google Play badges, so the store destination is unclear.
## /recipe-cost-calculator
- Mobile: H1 plus the start of the calculator (cost per piece Rs5.64, suggested Rs18.79) are at the fold, which is good value delivery. The result bar overlaps the next input (z-order or sticky issue at the fold). The only app CTA is the header "Get the app"; there is no in-content app/sign-up CTA above the fold.
## /pricing/sourdough-bread
- Mobile: the cost answer (batch Rs67.25, per loaf Rs67.25, price at 30% food cost Rs224.17) is visible above the fold. Pass.
- The "Example batch cost" and "Cost per loaf" values are identical (Rs67.25), which looks redundant or confusing (a one-loaf batch).
- The Rs224.17 figure nearly touches its card edge.
- App CTA is header-only.

## Cross-page issues
1. HIGH: On mobile the header logo text "CostMyDish" overlaps the "Sign in" link on all pages (visible collision). Sign in is hard to tap and the header looks broken.
2. MED: No hamburger or nav on mobile. Desktop links (Free calculator, Features, How it works, Pricing, Support) are not accessible from the 375px header.
3. MED: Touch targets: header "Get the app" ~125x36 CSS px (passes WCAG 2.2 AA 24x24, below the 44-48 guideline). "Sign in" is a text link of about 24px height or less and is overlapped. Currency select ~207x35.
4. MED: App CTA prominence: only the home hero has a strong CTA. Calculator and pricing pages have only the small header button, with no contextual "Save this recipe in the app" CTA. This is the main conversion gap.
5. LOW: Grey hero subtext (#6b7280-ish on off-white) has marginal contrast, roughly 4.5:1 or less. Verify. Base text is large (fine).
6. No horizontal scroll was visible in the captures. Not DOM-verified.
