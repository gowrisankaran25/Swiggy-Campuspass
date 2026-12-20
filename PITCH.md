# Swiggy CampusPass — Pitch & Demonstration Brief

**One line:** Great food. Student prices. A verified-student membership that makes every campus meal cheaper, smarter and social.

**Challenge:** Swiggy Food for Thought Challenge 2.0
**Live prototype:** https://gowrisankaran25.github.io/Swiggy-Campuspass/ (frontend on GitHub Pages, Flask API on Railway) · all-in-one mirror: https://campuspass-production-96623500.up.railway.app
**Prototype note:** Independent hackathon prototype. Not affiliated with or integrated with Swiggy's live services; ordering, payments, delivery, OTP and notifications are sandbox simulations.

---

## 1. The problem — "student prices" that aren't

Hostel and day-scholar students eat 20+ meals a month outside the mess on a tight monthly budget. Today:

- A "₹99 meal" becomes **₹150+** after delivery fee, surge, platform fee, packaging and GST.
- Restaurants **cannot verify** who is a real student, so student discounts are rare, inconsistent and fully partner-funded.
- Choosing what to eat inside a fixed budget and macro goal means juggling multiple apps — **decision fatigue** every single day.
- Group orders die in chat screenshots — **"who owes what?"** adds 25–40 minutes of coordination.
- Campus-adjacent kitchens have **idle off-peak capacity** and no direct channel to verified students.

## 2. Campus validation — what we know and what we will measure

The numbers on the landing page and in our materials are **working hypotheses from campus discovery conversations**, not finished research claims. They are framed as pilot targets and will be measured in a 4-week cohort study across 3 campuses.

| Hypothesis | How the pilot measures it |
|---|---|
| Monthly food spend ₹4,500–6,000 | Baseline survey + 4-week in-app order history |
| 25–40% of students order in groups weekly | Share of orders placed through group carts |
| Students will pay ₹49–99/month for a pass saving ≥ ₹300 | Pass conversion + actual vs. perceived savings |
| Partners will fund 8–15% discounts for volume | Discount funded per outlet, repeat-customer rate, retention |
| Explainable AI picks lift order completion | Planner → cart conversion, AOV vs. budget |

We are deliberately honest about this: the product is built, the pilot is designed, and the metrics are instrumented in the admin dashboard.

## 3. The solution — a student-first food membership

CampusPass layers five things onto campus food ordering:

1. **Verify once** — college email OTP or student ID unlocks verified student-only prices at every partner kitchen.
2. **CampusPass membership** — Lite ₹25/7 days, Plus ₹99/30 days, Pro ₹179/30 days, Semester Pro ₹449/120 days. Extra discount (5–15%), free-delivery thresholds and 1×/2×/3× points, stackable with student pricing and coupons.
3. **CampusAI meal planner** — set budget, diet, cuisine and goal (`value`, `high_protein`, `healthy`, `light`, `comfort`); get ranked dishes with match scores, plain-English reasons, macros, pass-adjusted price and a 7-day plan that stays inside budget.
4. **Group ordering that settles itself** — a shared cart for the hostel floor. Everyone adds picks, the bill splits automatically (group discount, proportional tax, split fees, owner-pass free delivery) and the owner places one combined order; each member gets their own order and pre-paid status.
5. **Rewards that reinforce good habits** — points on every order, challenge cards (budget lunch, veg day, group order, explore), tier progress, redeemable coupons and a referral loop.

Plus the two sides that make it a marketplace:

- **Partner workspace:** live order queue with status advancement, menu manager, availability, offers and revenue/repeat-customer analytics.
- **Admin command centre:** GMV, commission, subscription revenue, plan mix, campus demand, payment split, user/restaurant moderation, plan and campaign management, one-click demo reset.

## 4. Innovation — why this is more than a discount coupon

- **Explainable hybrid recommender (CampusAI v1.2):** a deterministic, dependency-free scoring engine combining budget fit, diet/cuisine/meal-type matching, goal scoring, macros, ratings, campus popularity and personal history. Every recommendation explains itself. No black box, no external AI keys.
- **Single source-of-truth savings engine:** every quote — cart, checkout, group split — is computed server-side in integer rupees with an itemised breakdown: student offer, pass discount, coupon, points, free delivery, GST, platform fee.
- **Automatic bill splitting:** group discounts (5–10% capped at ₹100), proportional taxes and equally split fees with individual member ledgers and pre-paid demo shares.
- **Rewards tied to behaviour:** passes multiply points (up to 3×), challenges nudge budget-friendly and group habits, tiers depend on lifetime points (not reduced by redemption) to avoid punishing redemption.
- **Partner-funded student pricing:** the partner funds the verified-student discount and sees exactly what it costs and what it returns.

## 5. Business model — three aligned revenue streams

| Stream | Mechanics | Who pays |
|---|---|---|
| **CampusPass subscriptions** | ₹25 / ₹99 / ₹179 / ₹449 tiers with rising extra-discount, free-delivery and points multipliers | Students (recurring) |
| **Order commission** | Platform commission on each order routed through CampusPass | Restaurants |
| **Partner promotions** | Sponsored deals and campus campaigns, tracked per restaurant and campaign | Restaurants / brands |

Rewards are a controlled cost: 5 points = ₹1, redemption is capped and multiples of 5, and points are only earned on completed orders.

**Why it works for everyone**
- Students: pay a small fee, save visibly more than the fee, get one place to plan and order.
- Partners: funded discount buys predictable off-peak volume and repeat students.
- Platform: recurring subscription revenue + commission + promotion spend, plus a verified student graph.

## 6. Measurable impact

**Instrumented today (live in admin/partner/student dashboards):** GMV, monthly orders, AOV, commission, subscription revenue, total platform revenue, savings distributed, active passes, repeat-customer rate, campus demand, plan mix, payment split.

**Pilot KPIs and targets (to be measured):**

| Metric | Pilot target |
|---|---|
| Verified students (first campus) | 200 in 2 weeks |
| Pass attach rate among active students | ≥ 25% |
| Month-2 pass renewal | ≥ 40% |
| Average savings per student per month | ≥ ₹300 |
| Group orders as share of orders | ≥ 15% |
| Partner re-sign after pilot | ≥ 70% |
| Planner → cart conversion | ≥ 20% |

## 7. Pilot strategy — 8 weeks, 3 campuses

- **Weeks 0–2 · Recruit:** Anna University / Guindy corridor. 6–10 partner kitchens within 2 km, 200 verified students via college email, 1 campus ambassador.
- **Weeks 1–4 · Run the 4-week cohort:** baseline survey, in-app behaviour, weekly partner feedback, A/B test pass price framing and free-delivery thresholds.
- **Weeks 3–4 · Iterate:** tune plans, discounts and AI goal weights using observed conversion; onboard 2–3 more kitchens.
- **Weeks 5–8 · Replicate:** VIT Vellore and SRM/Sathyabama with the same playbook; one admin per campus cluster; referral loop through campus ambassadors.

**Expansion gates:** pass renewal ≥ 40%, partner re-sign ≥ 70%, savings ≥ ₹300/student/month, group orders ≥ 15%.

## 8. Scalability — built to go from one campus to many

- **Multi-campus from day one:** colleges, campuses and cities are first-class fields on users, restaurants, orders and groups; admin demand views are per campus.
- **Stateless API:** JWT auth, blueprint-per-domain Flask architecture, service layer for pricing, AI, rewards and orders. Horizontally scalable behind any load balancer.
- **Database portability:** SQLite out of the box for demo and pilot; one `DATABASE_URL` switch to Postgres for production. No code changes.
- **Single-service deployment:** one container builds the React SPA and serves it from Flask via Gunicorn — deployed live on Railway. The frontend can also run on any CDN with the API hosted separately.
- **Low operating cost:** no model hosting or third-party AI dependency; explainable scoring runs in-process.

## 9. Suggested 5-slide pitch structure

1. **Hook & problem:** "The ₹99 student meal costs ₹150." Show the hidden-fee stack.
2. **Insight & solution:** students want verified, predictable savings; restaurants want verified campus demand. CampusPass = verify + pass + AI planner + group split + rewards.
3. **Live demo:** student checkout with stacked savings → AI Meals → Group Orders split → partner dashboard → admin overview. (See [DEMO_GUIDE.md](DEMO_GUIDE.md).)
4. **Business model & pilot:** three revenue streams, unit economics from the admin dashboard, 8-week / 3-campus pilot with explicit targets.
5. **Scale & ask:** multi-campus data model, portable stack, live deployment; ask for pilot partnership / mentorship / campus access.

## 10. Objection handling

| Question | Answer |
|---|---|
| "Is this integrated with Swiggy?" | No. It is an independent prototype built for the challenge; all integrations are clearly labelled as sandbox simulations. The architecture is designed so real order, payment and delivery APIs could replace the sandbox adapters. |
| "Are the validation numbers real?" | They are hypotheses from discovery conversations and are labelled as such; the pilot plan defines how each will be measured. |
| "Is the AI real AI?" | It is a transparent, explainable hybrid recommender (CampusAI v1.2) — deterministic scoring over menu, budget, macros and behaviour signals. No black box; it explains every pick. |
| "Why would students pay for a pass?" | Because the savings engine stacks pass discount + free delivery + 2–3× points on top of student pricing, and checkout shows total savings before payment. |
| "Why would restaurants fund discounts?" | Partner-funded 8–15% discounts buy verified, repeat campus demand during off-peak hours, with analytics proving repeat rate and offer spend. |
| "What stops abuse of student pricing?" | Verification gate (college email OTP or student ID review) enforced at the API level, with admin verification tools. |
| "Can it handle real scale?" | Stateless JWT API, service-layer logic, Postgres portability via `DATABASE_URL`, single-container deployment; the current SQLite setup is demo/pilot grade. |

---

### Artefacts

- **Code:** this repository (`backend/` Flask API, `frontend/` React app, `Dockerfile`).
- **Run locally:** [README.md](README.md#run-it-locally)
- **Demo walkthrough:** [DEMO_GUIDE.md](DEMO_GUIDE.md)
