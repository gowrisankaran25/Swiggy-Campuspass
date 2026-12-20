# CampusPass — Demo Guide

A 5–8 minute walkthrough for judges, mentors and reviewers. Every screen is backed by the live Flask API and SQLite database; nothing is mocked in the UI.

- **Live demo (GitHub Pages):** https://gowrisankaran25.github.io/Swiggy-Campuspass/
- **Live demo (all-in-one on Railway):** https://campuspass-production-96623500.up.railway.app
- **Local demo:** `http://127.0.0.1:5173` (see [README.md](README.md#run-it-locally))
- **Demo password:** `demo1234` (or use the 1-click demo login buttons)

> Reminder: this is a prototype. Ordering, delivery, payments, OTP and notifications are sandbox simulations; no live Swiggy APIs are used and no money moves.

---

## Before you start

1. Open the **Login** page. Point out the **Judge Demo · 1-click logins** panel (Student, Restaurant partner, Admin) and the **Sandbox** labels.
2. If you have already explored and want a clean slate: log in as **Admin → Reset demo data** (top of the admin overview). This restores students, restaurants, orders, rewards and dashboards to the showcase state.

---

## Act 1 — The student story (≈3 minutes)

**Login:** click the **Student · Aarav Sharma** demo button (Anna University, verified, CampusPass Plus active, 520 points, Silver tier).

1. **Dashboard** — budget ring, "Spent this month" vs "Saved this month", 6-month spend/savings chart, live order tracker ("out for delivery"), reward points and totals. Everything is computed from the database.
2. **Explore** — search and filter campus kitchens (category chips, filters for veg, rating, price, offers, sort). Scroll the coupon strip (`CAMPUS50`, `TIFFIN20`, `BOWL15`, …). Open **Madras Tiffin House** (4.6 ★, 15% student discount).
3. **Restaurant Details** — browse the menu by category, toggle **Veg only**, open an item, add 1–2 items to the cart. Open the cart drawer and go to **Checkout**.
4. **Checkout** — the star of the show:
   - Show the itemised quote: subtotal → student offer → **Plus extra discount** → coupon (`TIFFIN20` or `CAMPUS50`) → **points redemption** slider (5 points = ₹1) → GST (5%) → delivery fee (free above ₹99 with Plus) → ₹4 platform fee.
   - Show **total savings** and **points you'll earn (2× with Plus)**.
   - Pick a payment method (sandbox), place the order. You land on **Orders** with the new order at the top.
5. **Orders** — filter by status, open the order, show the tracker, advance/simulate delivery, rate, or reorder.
6. **AI Meals** — set **Meal: Lunch**, budget ₹150, goal **High protein**, diet preference. Note the explainable picks: match score, reasons ("Fits your ₹150 budget", "22g protein", "10% student deal applied"), macros, pass price and estimated savings. Scroll to the **7-day plan** and insights.
7. **Group Orders** — open the seeded group **ROLLZ5** ("Block C Dinner Squad", Chennai Roll Co., owned by Aarav):
   - Show the shared cart, **live split breakdown** (group discount, proportional GST, split delivery/platform fee, per-member amount due, paid status).
   - Click **Add demo friends** to simulate two campus friends joining with pre-paid shares — the split recalculates instantly.
   - Either place the combined order (owner-only **Checkout group order**) or leave it open for the next demo.
   - Also show **Open groups** (join by code, e.g. `FEAST25`) and **Start a group order** (title, restaurant, max members, expiry).
8. **CampusPass** — Aarav is on **Plus** (16 of 30 days left). Show usage stats (savings, free deliveries, orders used), the four plans (Lite ₹25/7d, Plus ₹99/30d, Pro ₹179/30d, Semester Pro ₹449/120d), auto-renew toggle, and sandbox subscribe/renew on another plan.
9. **Rewards** — 520 points ≈ ₹104 off, Silver tier progress, **challenges** (daily `veg`, `budget_lunch`; weekly `orders`, `explore`, `group` — claim one and watch points update), **catalog** (redeem e.g. `meal50` for a `CPR-XXXXXX` coupon that then appears at checkout), points history, campus leaderboard, referral link.
10. **Profile** — update monthly budget, diet preference, favourite cuisines, allergies or address and save; the dashboard and AI planner use these values.

---

## Act 2 — The partner story (≈1.5 minutes)

**Login:** log out (avatar menu → Log out) → Login → **Restaurant partner · Madras Tiffin House**.

1. **Overview** — today's revenue and live orders, this month, repeat-customer rate, revenue trend chart, top items and recent orders. Point out the **Demo kitchen · sandbox fulfilment** labels.
2. **Orders** — accept/advance a live order through `placed → preparing → out_for_delivery → delivered` (the student's order tracker reflects it).
3. **Menu manager** — edit an item (price, category, availability, veg, protein, calories), toggle availability, or add a new dish with the image picker.
4. **Offers** — create a new student offer (e.g. 20% off up to ₹60, min order ₹149, funding), toggle it active/inactive, or remove one. The new offer appears on the student's Explore page and can be applied via its code at checkout if it has one.

---

## Act 3 — The admin story (≈1.5 minutes)

**Login:** log out → Login → **Admin · CampusPass Ops**.

1. **Overview** — GMV and platform revenue (commission + pass revenue), verified students, active CampusPass subscriptions, GMV/revenue trend chart, plan distribution doughnut, peak-hour orders, campus demand, top restaurants, payment split, recent orders and transactions.
2. **Orders / Transactions** — inspect all orders across campuses and the transaction ledger (payments, pass purchases, refunds).
3. **Students** — verify/unverify or activate/deactivate students.
4. **Restaurants** — approve/unapprove or activate/deactivate partner kitchens.
5. **CampusPass plans** — edit a plan's price, duration, discount, free-delivery threshold, reward multiplier or features, or create a new plan; changes are reflected on the student **CampusPass** page.
6. **Campaigns** — create or edit a deal (code, percent/flat, cap, min order, funding, active window); it appears on the student landing/Explore deals.
7. **Reset demo data** — restores the showcase state for the next judge.

---

## Optional cameo — Verification & new student signup

1. Log out → **Create a student account** → fill name, email, password, college, campus, phone, budget → register.
2. The app routes to **Verify**: enter the OTP shown on screen (demo OTP) or submit a student ID for review. Unverified students are gated to the verify page.
3. After verification, the student lands on the dashboard with a fresh account. Using an unverified account shows the verification gate; `POST /api/auth/resend-otp` re-issues the code.

---

## Key talking points while clicking

- **Savings are real and itemised** — every rupee is computed server-side in `backend/services/pricing.py`; the frontend only displays the quote.
- **One engine, many surfaces** — the same pricing engine powers solo checkout, cart preview and group split.
- **Explainable AI** — `backend/services/ai_engine.py` is deterministic and shows its reasons; no black box, no external API keys.
- **Role-based security** — JWT bearer tokens with `student`, `partner`, `admin` roles and a verification gate enforced on the API, not just the UI.
- **Demo mode** — 1-click logins, sandbox labels, demo OTP, simulated friends and one-click reset are deliberate judge affordances, clearly labelled as such.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| API calls fail locally | Make sure the backend is running on port 5000 and the Vite dev server is running on 5173. |
| Want a clean database locally | Delete `backend/database/campuspass.db` and restart Flask, or use Admin → Reset demo data. |
| Changes made during a demo look odd | Admin → Reset demo data (password `demo1234` if prompted to log in). |
