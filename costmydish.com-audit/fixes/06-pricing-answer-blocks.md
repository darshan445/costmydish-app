# Answer blocks for /pricing/* pages

**Why:** these pages rank in positions 4–8 for "how much does X cost" and "cost to make X", but get 0.2–1% CTR. Searchers want the cost answer first. The pages open with "how to price X".

**Where:** directly under the H1, above the calculator. Keep everything that's on the page now. This block goes on top.

**Template (one component, all pages):**

```
<h2>How much does {dish} cost?</h2>
<p>{Dish} costs about {cost} per {unit} to make at home in ingredients (our example recipe below).
Bakeries and cafés typically charge {retail range} per {unit} [CHECK: cite a source].</p>
<p>If you sell it, charge at least {min price} to keep food cost at {target}%. <a href="#calculator">Cost your own recipe →</a></p>
```

Numbers marked as cost to make come from each page's own worked example. Retail ranges are **[CHECK]**: fill them in from a real, cited source, such as a few local bakery menus, a national average or a news article. If you can't source one, drop that sentence. Never publish a guess.

---

Pages are listed in order of Search Console impressions (16 months).

### 1. /pricing/brownies: 6,671 impr, 0.5% CTR
- **New title:** How Much Do Brownies Cost to Make? ($0.32 Each) + What to Charge
- **H2:** How much do brownies cost?
- **Answer:** Brownies cost about $0.32 each to make in ingredients (24 from one 9×13 pan, $7.59 per batch). Bakeries typically charge [CHECK] per brownie. If you sell them, charge at least $1.06 each to keep food cost at 30%.
- **Main queries:** "how much do brownies cost" (63), "how much does brownies cost" (61), "how much does it cost to make brownies" (34)

### 2. /pricing/sourdough-bread: 6,291 impr, 0.3% CTR (biggest single opportunity)
- **New title:** How Much Does Sourdough Bread Cost? ~$2.24 a Loaf to Make
- **H2:** How much does sourdough bread cost?
- **Answer:** A homemade sourdough loaf costs about $2.24 in ingredients, and flour is most of it. Bakeries typically charge [CHECK] per loaf. If you sell it, charge at least $7.47 to keep food cost at 30%. Your time and oven energy come on top.
- **Main queries:** "how much does sourdough bread cost" (**2,817**, 0 clicks), "how much is a loaf of sourdough bread" (83)
- **Also fix:** the FAQ says ingredients are "under 15%" of the price, but the page's own example uses 30%. Make them agree.

### 3. /pricing/sandwiches: 5,528 impr, 1.0% CTR
- **New title:** How Much Does a Sandwich Cost to Make? (~$2.26) + What to Charge
- **Answer:** A sandwich costs about $2.26 to make in ingredients (example recipe). Delis and cafés typically charge [CHECK]. If you sell them, charge at least $7.54 to keep food cost at 30%.

### 4. /pricing/apple-pie: 5,111 impr, 0.4% CTR
- **New title:** How Much Does Apple Pie Cost to Make? ($1.15 a Slice)
- **Answer:** Apple pie costs about $1.15 per slice to make in ingredients ([CHECK] per whole pie, using the page's slice count). Bakeries typically charge [CHECK] for a whole pie. If you sell it, charge at least $3.83 per slice at 30% food cost.
- **Main queries:** "how much does apple pie cost" (106), "...cost to make an apple pie" (55), "how much does a pie cost" (35)

### 5. /pricing/cupcakes: 4,840 impr, 0.4% CTR
- **New title:** How Much to Charge for Cupcakes (Dozen & Each) – $0.47 to Make
- **Answer:** A cupcake costs about $0.47 to make in ingredients, about $5.64 a dozen. Bakeries typically charge [CHECK] a dozen. Charge at least $1.56 each ($18.72 a dozen) to keep food cost at 30%.
- **Note:** searchers here ask "how much to charge for 12 cupcakes", so lead with the price per dozen.

### 6. /pricing/muffins: 4,615 impr, 0.4% CTR
- **Answer:** A muffin costs about $0.38 to make in ingredients. Cafés typically charge [CHECK]. Charge at least $1.27 at 30% food cost.

### 7. /pricing/pizza: 4,523 impr, 0.6% CTR
- **New title:** How Much Does It Cost to Make a Pizza? (~$4.29) + Pricing
- **Answer:** A homemade pizza costs about $4.29 in ingredients (example recipe, [CHECK] size). Pizzerias typically charge [CHECK]. Charge at least $14.30 at 30% food cost.
- **Main query:** "how much does it cost to make a pizza" (100, position 11.5)

### 8. /pricing/burgers: 4,078 impr, 0.9% CTR
- **Answer:** A burger costs about $2.66 to make in ingredients. Restaurants typically charge [CHECK]. Charge at least $8.88 at 30% food cost.

### 9. /pricing/tacos: 3,382 impr, 0.8% CTR
- **Answer:** A taco costs about $0.94 to make in ingredients. Food trucks and taquerias typically charge [CHECK] per taco. Charge at least $3.14 at 30% food cost.

### 10. /pricing/biryani: 2,888 impr, 1.3% CTR (**bug first**)
- **Fix:** the meta description says "INR2.72 … INR9.06" per plate, but the body uses $2.72 and $9.06. ₹2.72 a plate is impossible. Pick one currency, convert the example properly and make the meta match.
- **Answer (after the fix):** A plate of chicken biryani costs about {cost} to make in ingredients. Restaurants typically charge [CHECK]. Charge at least {min price} at 30% food cost.

### Next batch (same template)
macarons ($0.30 each, min $1.00), donuts ($0.52, min $1.75), latte ($0.89 a cup, min $4.43 at 20%), smoothies ($2.58, min $8.60), cake-pops ($0.53, min $1.78), cookies, cinnamon rolls, scones, banana bread.

---

## After publishing
1. In Search Console, open URL Inspection for each changed URL and click **Request indexing**.
2. Wait 3–4 weeks. Then compare each page's CTR with the numbers above. Success is pricing pages above 2% CTR.
3. If CTR rises but clicks stay low, the AI Overview is taking the clicks. Then put more weight on the seller angle and the calculator.
