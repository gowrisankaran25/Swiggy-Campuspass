# Swiggy CampusPass

**Great food. Student prices.**

CampusPass is a student-first food membership prototype built for the **Swiggy Food for Thought Challenge 2.0**. It brings verified student pricing, a single membership pass, an explainable AI meal planner, group ordering with automatic bill splitting, and a rewards wallet into one full-stack product — with working student, restaurant partner and admin experiences.

> **Prototype disclaimer:** This is an independent hackathon prototype. It is **not affiliated with, endorsed by, or integrated with Swiggy's live services or APIs**. All ordering, delivery tracking, payments, OTP verification and notifications are simulated in a sandbox. No real payments are collected.

**Live demo:** **https://gowrisankaran25.github.io/Swiggy-Campuspass/** — React frontend on GitHub Pages (auto-deployed by GitHub Actions) calling the Flask API and built-in SPA host at **https://campuspass-production-96623500.up.railway.app** (single Railway service, auto-seeded SQLite database). Both URLs run the same app.

---

## Table of contents

1. [The problem](#the-problem)
2. [Campus validation](#campus-validation)
3. [The solution](#the-solution)
4. [What's inside the prototype](#whats-inside-the-prototype)
5. [Innovation](#innovation)
6. [Business model](#business-model)
7. [Measurable impact](#measurable-impact)
8. [Pilot strategy](#pilot-strategy)
9. [Scalability](#scalability)
10. [Tech stack & architecture](#tech-stack--architecture)
11. [Run it locally](#run-it-locally)
12. [Demo accounts & demo mode](#demo-accounts--demo-mode)
13. [Project structure](#project-structure)
14. [API overview](#api-overview)

---

## The problem

Hostel and day-scholar students eat 20+ meals a month outside the mess, usually on a monthly food budget of **₹4,500–6,000**. Yet the "student discount" they actually receive is thin, fragmented and hard to verify:

- **Hidden add-ons** — delivery fee, surge, platform fee, packaging and GST turn a "₹99 meal" into ₹150+ at checkout.
- **No trustworthy student pricing** — restaurants cannot verify who is genuinely a student, so discounts are rare, unpredictable or funded entirely by the outlet.
- **Decision fatigue on a tight budget** — students juggle five apps to find something that fits today's budget, diet and protein goal.
- **Group ordering is broken** — "who owes what?" over chat screenshots delays orders by 25–40 minutes and kills group enthusiasm.
- **Partners lack a campus channel** — campus-adjacent kitchens have idle off-peak capacity and no predictable way to reach verified students.

## Campus validation

The figures used on the landing page and in this document are **working hypotheses from campus discovery conversations**, framed as pilot targets. They are *not* presented as completed research. The pilot plan measures every one of them in a 4-week cohort study across 3 campuses:

| Hypothesis | Pilot target / how it is measured |
|---|---|
| Monthly food spend ₹4,500–6,000 | Baseline survey + 4-week in-app order history |
| 25–40% of students order in groups weekly | Share of orders placed through group carts |
| Students will pay ₹49–99/month for a pass that saves ≥ ₹300 | Pass conversion, perceived savings vs. actual savings |
| Partners will fund 8–15% student discounts for volume | Partner retention, repeat-customer rate, discount funded per outlet |
| AI recommendations lift order completion and budget adherence | Planner → cart conversion, average order value vs. budget |

## The solution

CampusPass is a membership layer for student food:

1. **Verify once** — college email OTP or student ID review unlocks a verified-student badge and student-only prices at every partner kitchen.
2. **Pick a CampusPass** — Lite, Plus, Pro or Semester Pro adds an extra discount, free delivery above a threshold, and up to 3× reward points on every order.
3. **Let CampusAI plan the meal** — tell it your budget, diet, cuisine and goal (value, high protein, healthy, light, comfort). It ranks every available dish across campus kitchens, explains *why* each pick fits, and drafts a 7-day meal plan within budget.
4. **Order solo or split with friends** — start a shared cart for your hostel floor; everyone adds their own picks, the bill splits automatically (group discounts, proportional taxes, split fees) and the owner places one combined order.
5. **Earn and redeem rewards** — points on every order, claimable daily/weekly challenges, tier progression, redeemable coupons and a referral loop.
6. **Partners and admins get real dashboards** — partners manage orders, menu, availability and offers; admins see GMV, commission, subscription revenue, plan mix, campus demand, payment split, users, restaurants, plans, campaigns and can reset the demo.

## What's inside the prototype

**Student experience (14 pages)**

- **Landing** — product story, live deals from the API, plan preview, savings calculator, group-order and AI previews, pilot model, FAQ.
- **Login / Register / Verify** — email + password auth, 1-click judge demo logins, college selection, OTP flow (demo OTP shown on screen), student ID review path.
- **Dashboard** — budget ring, spend/savings stats, 6-month trend chart, live order tracker, AI picks, top deals, favourite cuisines.
- **Explore** — search, category chips, filters (veg, rating, price, offers, sort), coupon strip, restaurant cards.
- **Restaurant Details** — hero, offers, menu by category, veg filter, search, item modal, cart drawer with conflict handling, live bill preview.
- **Cart & Checkout** — itemised quote from the pricing engine, coupon picker, points redemption, payment method (sandbox), address, order placement.
- **CampusPass** — current pass, usage & savings stats, Lite/Plus/Pro/Semester Pro plans, sandbox subscribe/renew, auto-renew, billing history.
- **AI Meals** — preference controls, ranked picks with match score & explanations, 7-day plan, nutrition/budget insights, add to cart.
- **Group Orders** — open groups, my groups, join by code, create group; detail view with live split breakdown, member items, demo-friends helper, owner checkout, settle/cancel.
- **Rewards** — points and tier progress, leaderboard, challenges (claim), rewards catalog (redeem → `CPR-XXXXXX` code), points history, referral link.
- **Orders** — status tabs, order cards, detail modal with live tracker, reorder, cancel, simulate delivery advance, rate order.
- **Profile** — personal info, college, monthly budget, diet preference, favourite cuisines, allergies, address; notification centre.
- **404** — friendly not-found page.

**Partner workspace**

- Overview KPIs, revenue trend, top items, live orders; **Orders** tab with status advancement (`placed → preparing → out_for_delivery → delivered`) and rejection; **Menu manager** with add/edit/delete, availability toggle, veg/price/protein/calories; **Offers** with create/toggle/delete.

**Admin workspace**

- Overview KPIs, GMV & revenue trend, plan mix doughnut, campus demand, top restaurants, payment split, recent orders & transactions; full **Orders, Transactions, Students, Restaurants, CampusPass plans, Campaigns** tabs with moderation/verification toggles and CRUD; **Reset demo data**.

**Demo mode**

- 1-click logins for each role, sandbox payment and fulfilment labels, demo OTP shown on screen, "Add demo friends" helper in group orders, admin reset to restore the pristine showcase state.

## Innovation

- **Explainable hybrid recommender (CampusAI v1.2)** — a dependency-free, deterministic scoring model that blends budget fit, diet/cuisine/meal-type matching, goal scoring (value, high protein, healthy, light, comfort), macros, ratings, campus popularity, personal history and small deterministic jitter. Every pick carries human-readable reasons and a match score. It is a transparent rule/scoring engine — **not** live ML training.
- **Stacked savings engine** — one pricing service computes student discount, pass discount, coupon/reward, points redemption, free delivery and taxes in integer rupees, with an itemised savings breakdown so students see exactly what they save.
- **Automatic group split** — shared cart with group discounts (5–10%), proportional tax shares and equally split delivery/platform fees, plus owner's pass free-delivery; settled as individual orders per member.
- **Rewards loop tied to behaviour** — passes multiply points (1×/2×/3×), challenges nudge budget-friendly, veg and group habits, and tiers are based on lifetime points (never reduced by redemption).
- **Partner-funded student pricing** — verified-student discounts are configured per restaurant and funded by the partner, with campaign-level coupon funding tracked in admin.

## Business model

| Revenue stream | How it works |
|---|---|
| **CampusPass subscriptions** | Lite ₹25/7 days · Plus ₹99/30 days (most popular) · Pro ₹179/30 days · Semester Pro ₹449/120 days. Extra discount 5–15%, free delivery thresholds, 1×/2×/3× points. |
| **Restaurant commission** | Commission on orders placed through the platform (prototype default in admin metrics). |
| **Partner promotions** | Sponsored deals and campus campaigns; admin shows offer funding per restaurant. |
| **Rewards liability control** | 5 points = ₹1; redemption capped at multiples of 5 points and by order value; tiers based on lifetime points. |

Unit economics in the admin dashboard are computed live from the sandbox database (e.g. monthly GMV, commission, subscription revenue, total platform revenue, AOV, savings distributed).

## Measurable impact

**For students**
- Lower effective cost per meal through stacked student-only savings.
- Budget adherence: monthly budget vs. spend, per-meal budget in AI planner, budget-fit recommendations.
- Time saved: one plan, one cart, one split — no screenshots.

**For partners**
- Predictable off-peak campus demand, higher repeat-customer rate, transparent discount spend, menu/offer controls in real time.

**For the platform**
- Recurring subscription revenue + commission + promotion funding, plus a verified student graph across campuses.

**Pilot KPIs (to be measured, not claimed):** monthly active verified students, pass attach rate, pass renewal rate, average savings per order, partner-funded discount %, group-order share of GMV, planner → cart conversion, 4-week retention, NPS.

## Pilot strategy

1. **Weeks 0–2 — Recruit:** 1 campus (e.g. Anna University / Guindy corridor), 6–10 partner kitchens within 2 km, 200 verified students via college email.
2. **Weeks 1–4 — Run the cohort:** 4-week study measuring baseline vs. actual spend, pass uptake, group ordering and partner repeat rate; weekly partner feedback loop.
3. **Weeks 3–4 — Iterate:** tune pass pricing and discount thresholds, expand offers, refine AI goals using observed conversion.
4. **Weeks 5–8 — Expand:** replicate the playbook across 2 more campuses (VIT Vellore, SRM/Sathyabama) with a campus ambassador per college and an admin per cluster.

Success gates to expand: pass renewals ≥ 40%, partner re-sign ≥ 70%, savings per student ≥ ₹300/month, group orders ≥ 15% of orders.

## Scalability

- **Multi-campus data model** — colleges, campuses and cities are first-class fields on users, restaurants, orders and groups; admin has campus demand views.
- **Stateless API** — JWT auth, service-layer pricing/AI/rewards engines, blueprint-per-domain Flask app; can be split or scaled horizontally. SQLite works out of the box; `DATABASE_URL` switches to Postgres without code changes.
- **Single-service deployment** — one container builds the React SPA and serves it from Flask via Gunicorn (see `Dockerfile`), deployable on Railway/Render/Fly with one click. Frontend can also be hosted on any static CDN by pointing `VITE_API_URL` or a reverse proxy at the API.
- **Edge-ready frontend** — Vite production build, bundled variable fonts, optimised images, responsive from 360 px mobile to desktop.

## Tech stack & architecture

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 6, Tailwind CSS 3, React Router 6, lucide-react, Chart.js / react-chartjs-2, axios |
| Backend | Python 3, Flask 3, Flask-SQLAlchemy, Flask-CORS, PyJWT, Gunicorn (production) |
| Database | SQLite (`backend/database/campuspass.db`), auto-created and auto-seeded on first run |
| Auth | JWT HS256 bearer tokens · roles `student`, `partner`, `admin` · student verification gate |
| Design | Swiggy-inspired orange (`#FC8019`), cream canvas, white cards, Plus Jakarta Sans + Fraunces variable fonts, desktop sidebar + mobile bottom navigation |

Request flow in production: browser → Flask (`/` serves the built SPA, `/api/*` serves JSON via blueprints → service layer → SQLAlchemy → SQLite). In development Vite on `:5173` proxies `/api` to Flask on `:5000`.

## Run it locally

**Prerequisites:** Node.js 18+ and Python 3.10+.

### 1. Backend (Flask API on http://127.0.0.1:5000)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

The database is created and seeded automatically on first run (delete `backend/database/campuspass.db` to re-seed from scratch).

### 2. Frontend (Vite dev server on http://127.0.0.1:5173)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. `vite.config.js` proxies `/api` to the Flask server.

### 3. Production build (optional, single service)

```powershell
cd frontend
npm run build
```

With `frontend/dist` present, Flask serves the built app at **http://127.0.0.1:5000** (API at `/api/*`). The included `Dockerfile` does this automatically for container hosts:

```bash
docker build -t swiggy-campuspass .
docker run -p 8080:8080 -e SECRET_KEY=change-me swiggy-campuspass
```

### 4. Deployment

| Target | What runs there | How it deploys |
|---|---|---|
| **Railway** (`campuspass` service) | Docker image: Flask API + built React SPA + auto-seeded SQLite | Connected to this GitHub repo (`main`); every push redeploys via the root `Dockerfile`. |
| **GitHub Pages** (`/Swiggy-Campuspass/`) | Static React build only, calling the Railway API | `.github/workflows/deploy-pages.yml` builds `frontend/` with `VITE_BASE_PATH=/Swiggy-Campuspass/` and `VITE_API_URL=https://campuspass-production-96623500.up.railway.app/api`, copies `index.html` → `404.html` for SPA deep links, and publishes `frontend/dist` with `actions/deploy-pages`. |

If the Railway API URL changes, update `VITE_API_URL` in `.github/workflows/deploy-pages.yml` and push.

### Environment variables (`backend/.env`, see `.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `SECRET_KEY` | demo value | JWT signing secret — set this in production |
| `JWT_HOURS` | `48` | Token lifetime |
| `PORT` | `5000` | Server port (Railway sets `8080` in the Docker image) |
| `FLASK_DEBUG` | `0` | Set `1` for Flask debug mode |
| `DATABASE_URL` | `sqlite:///backend/database/campuspass.db` | Any SQLAlchemy URL (e.g. Postgres) |
| `CORS_ORIGINS` | `*` | Allowed origins for `/api/*` |

## Demo accounts & demo mode

Password for all accounts: **`demo1234`**

| Role | Email | Who |
|---|---|---|
| Student | `aarav@campuspass.in` | Aarav Sharma · Anna University · verified · CampusPass Plus active · 520 points (Silver) · open group `ROLLZ5` |
| Partner | `partner@campuspass.in` | Rajesh Iyer · Madras Tiffin House (Guindy) |
| Admin | `admin@campuspass.in` | Riya Malhotra · CampusPass Ops |

The Login page has **1-click demo logins** for each role (`POST /api/auth/demo-login`). The admin dashboard has **Reset demo data** (`POST /api/admin/demo/reset`) to restore the showcase state at any time.

Seed data: 10 students, 8 partner kitchens, 56 menu items, 7 deals, 4 plans, 9 subscriptions, 70+ orders across months, 5 group orders (open and settled).

See **[DEMO_GUIDE.md](DEMO_GUIDE.md)** for a step-by-step judge walkthrough and **[PITCH.md](PITCH.md)** for the pitch narrative.

## Project structure

```
Swiggy CampusPass/
├─ backend/
│  ├─ app.py               # Flask app factory, JSON error handlers, SPA serving
│  ├─ extensions.py        # SQLAlchemy + CORS
│  ├─ constants.py         # shared constants
│  ├─ models/              # User, Restaurant, MenuItem, Deal, Plan, Subscription, Order, GroupOrder, Reward, ...
│  ├─ routes/              # auth, meta, restaurants, orders, subscriptions, ai, groups, rewards, dashboard, partner, admin
│  ├─ services/            # pricing, order_service, ai_engine, rewards, seed, auth helpers
│  ├─ database/            # campuspass.db (SQLite, auto-seeded)
│  ├─ requirements.txt
│  └─ .env.example
├─ frontend/
│  ├─ public/images/       # food & restaurant photography
│  ├─ src/
│  │  ├─ components/       # UI primitives, AppLayout, Navbar, CartDrawer, Charts, ...
│  │  ├─ context/          # Auth, Cart, Toast providers
│  │  ├─ hooks/            # useMeta
│  │  ├─ lib/utils.js      # formatters, status meta, helpers
│  │  ├─ pages/            # Landing, Login, Register, Verify, Dashboard, Explore, ...
│  │  ├─ services/api.js   # axios client with JWT interceptor
│  │  ├─ App.jsx           # routes + role guards
│  │  └─ main.jsx
│  ├─ tailwind.config.js   # brand palette, fonts, shadows, animations
│  └─ vite.config.js       # dev proxy
├─ Dockerfile              # single-service image (Node build → Python runtime)
├─ DEMO_GUIDE.md
├─ PITCH.md
└─ README.md
```

## API overview

All endpoints are JSON under `/api`. Authenticated routes expect `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Health & meta | `GET /api/health`, `GET /api/meta`, `GET /api/deals` |
| Auth | `POST /api/auth/register`, `/login`, `/demo-login`, `/verify`, `/resend-otp`; `GET /api/auth/me`; `PUT /api/auth/profile`; `GET /api/notifications`; `POST /api/notifications/read-all` |
| Restaurants | `GET /api/restaurants`, `GET /api/restaurants/<id>` |
| Orders | `POST /api/orders/quote`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/<id>`, status/advance, cancel, rate, reorder |
| CampusPass | `GET /api/subscriptions/plans`, `GET /api/subscriptions/me`, subscribe, toggle auto-renew, cancel |
| AI | `POST /api/ai/recommend` |
| Groups | `GET /api/groups`, `POST /api/groups`, `POST /api/groups/join`, `GET /api/groups/<id>`, item add/update/remove, `POST /api/groups/<id>/demo-friends`, `POST /api/groups/<id>/checkout`, `POST /api/groups/<id>/cancel` |
| Rewards | `GET /api/rewards`, `POST /api/rewards/claim`, `POST /api/rewards/redeem` |
| Dashboard | `GET /api/dashboard/student` |
| Partner | `GET /api/partner/dashboard`, order status, menu CRUD, offers CRUD |
| Admin | `GET /api/admin/overview`, users/restaurants/orders/transactions, plans CRUD, campaigns CRUD, `POST /api/admin/demo/reset` |

---

Built as a prototype for the **Swiggy Food for Thought Challenge 2.0**. Not integrated with Swiggy's live services. See [LICENSE](LICENSE).
