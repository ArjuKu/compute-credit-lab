# Compute Credit Lab — plain-English code guide

This guide is updated alongside the prototype. It describes what the current code does,
not what a later production version might do.

## Project map

The repo is an npm workspace with two Next.js apps, one shared UI package and the Python
engine.

- `packages/ui/`: the shared design system. shadcn components in `src/components`,
  design tokens and self-hosted fonts in `src/styles/globals.css`, and the rules in
  `DESIGN.md`. Both apps import from `@ccl/ui/...`.
- `apps/lab/components/lab.tsx`: owns all lab state: the view (borrower or lender, kept in
  the URL hash), the scenarios, the selected scenario and the latest engine results. Each
  scenario has an invisible `Calculator` that calls `/api/calculate` 250 ms after its inputs
  stop changing, so scenarios calculate independently. Results stay visible while a new
  calculation runs.
- `apps/lab/components/app-sidebar.tsx`: views, the scenario list (select, add, remove),
  load example and the link to the write-up. Add scenario copies the selected scenario.
  Remove and load example take effect at once and offer undo in a toast.
- `apps/lab/components/inputs-panel.tsx`: the selected scenario's inputs, grouped as loan,
  GPUs and rental, running costs, default and recovery (lender view only) and year by year.
  Year-by-year fields fall back to the calculated value when left empty; other upfront
  costs are recorded at funding, separately from debt service.
- `apps/lab/components/summary.tsx`: the four key figures for the selected scenario and
  the summary table with one column per scenario. Rows with a `?` open their formula.
- `apps/lab/components/charts.tsx`: cash and payment, revenue and principal left, one tab
  at a time. Loaded after first paint because recharts is the heaviest dependency.
- `apps/lab/components/heatmap.tsx` and `schedule.tsx`: the borrower sensitivity grid and
  the annual schedule for the selected scenario.
- `apps/lab/lib/gpus.ts`: the GPU catalog behind the GPU model picker, grouped by maker
  and use. Picking a model sets the price per paid GPU-hour and price per GPU in one
  update; Custom keeps the current figures, and resale per GPU never changes. Static,
  checked 29 December 2026; the write-up's GPU market estimates table repeats it, so
  change both together.
- `apps/lab/lib/`: `types.ts` (API shapes), `defaults.ts` (the fictional H100 example),
  `api.ts` (browser requests to the engine), `model.ts`
  (scenario names and colors, metric and formula definitions) and `format.ts` (display
  formatting). Results display whole dollars, with cents in formula explanations and
  while editing. Display formatting never rounds values sent to the engine.
- `apps/writeup/app/page.tsx`: the methodology article. It's a server component exported as
  static HTML (`output: "export"`), so it ships no app JavaScript and needs no backend.
- `backend/main.py`: FastAPI endpoints. The lab uses `/api/health` and `/api/calculate`.
  `/api/ai/propose` is left over from an AI feature that was removed; nothing calls it.
- `backend/schemas.py`: validation limits and request/response shapes.
- `backend/services/calculator.py`: deterministic repayment, operating cash, collateral,
  cash-gap, lender recovery, and annualised return calculations.
- `backend/services/ai.py`: left over from the removed AI feature, behind the unused
  `/api/ai/propose` endpoint. The lab doesn't use it.
- `backend/tests/test_calculator.py`: tests for schedules, interest, default exposure,
  cash gaps, and the gross-cash formula.

## Example assumptions

The website starter scenario is fictional: 333 H100 80 GB PCIe GPUs, $30,000 purchase price
each, a $10 million loan, five years, and 10% annual interest. The initial cash estimate
uses 700 available hours per GPU per month, 60% paid utilisation, $2.89 per paid
GPU-hour, and operating costs of 18% of gross rental revenue. The 18% is an illustrative
assumption, not a market benchmark. A $10 million loan covers the $9.99 million fleet;
the unallocated proceeds shown in **Loan left after purchase** do not count as operating cash. The $2.89 rate is an editable public
asking-price reference, not achieved revenue. GPU purchase, running cost, and resale
amounts are illustrative, not verified private transactions.

The initial recovery example uses an editable wholesale resale estimate of $7,608.70 per
GPU, 8% sale costs, a two-year default point, and six months to recovery. No guarantees,
other collateral, fees, taxes, interest after default, or legal costs are modelled.
Change these inputs before interpreting any result.

## Calculation rules

1. **Purchase cost** = GPU count × purchase price per GPU. This is not automatically the
   loan amount.
2. **Gross-mode annual rental inflow** = GPU count × available hours/month × 12 × paid
   utilisation × realised rental price/GPU-hour.
3. **Operating cash** = rental inflow minus running costs. The selected cost unit is either
   a percentage of gross annual rental revenue or a fixed dollar amount per fleet per year.
   Negative cash is preserved. API requests without a cost unit retain the legacy
   per-GPU monthly cost convention.
4. **Net mode** uses the user's annual net GPU cash value directly and does not apply the
   rental formula. Optional year-specific overrides replace that year's base estimate.
5. **Bullet** repays principal at maturity. **Equal principal** repays equal principal
   instalments. **Partial + balloon** repays principal evenly before a final balloon
   (60% by default). **Flat interest** uses equal principal and charges interest on the
   original balance. **Fixed annual payment** uses the same total payment each year,
   with interest calculated on opening principal. At zero interest it reduces to equal
   principal. Other schedules charge interest on opening principal as well.
6. **Cash gap** = max(0, scheduled payment − GPU operating cash). The browser does not
   assume outside funding, reserves, or refinancing. A gap is a warning—not a conclusion that a
   borrower defaults. Annual DSCR shown here is GPU cash divided by scheduled payment.
7. **Default claim** uses remaining principal plus accrued scheduled-year interest only
   for a pre-payment default. After-payment default uses remaining principal after that
   year's scheduled payment. This is a simplified scenario convention.
8. **Net sale proceeds** = GPU count × resale/GPU × (1 − sale-cost percentage).
   **Recovery applied to the loan** is capped at the claim. Below the claim, the difference
   is uncovered; above it, the difference is surplus sale proceeds.
9. **Lender IRR** is an annualised bisection solution for the modeled upfront funding,
    scheduled payments received through the default date, and net recovery at default plus
    the assumed recovery time. It is illustrative and can be undefined for some cash-flow
    patterns. Fees, recoveries from other sources, and taxes are excluded.

The borrower sensitivity grid uses the selected scenario’s scheduled payment for
the selected year. Its cells use the same gross formula as the engine to preview a
price and paid-utilisation pair in the browser. **Use these inputs** updates only the
selected scenario’s base rental inputs, keeps its price range, and preserves
explicit annual overrides. A year with its own revenue or cost figures can't use the
grid until it's reset.
The grid uses ordinary table headers and keyboard-accessible buttons. Signed cash
values distinguish surplus from shortfall, and an outline marks the base rental inputs
when they match a cell. On small screens the grid scrolls with utilisation labels pinned.

The view links keep the current view in the URL hash (`#borrower`, `#lender`) so a
refresh returns to it. **Load example deal** resets every scenario to the starter deal,
with undo. The lender summary table lists default, claim, recovery and return for every
scenario side by side. Each chart shows every scenario at once; the scenario toggles
beside the chart tabs hide or show them. Scenario colors are display choices and never
go to the engine. Operating cash remains separate from the stacked principal and
interest in the payment bars. The revenue chart uses gross rental inflows including
annual overrides; scenarios entered as net cash don't display gross revenue.
Years past a scenario's loan term are left blank.
Blank annual fields show the calculated base figures; clearing a custom annual
value restores the base calculation for that year. Clearing Other upfront costs
sets it to zero after the field is committed. The first analysis request shows
placeholders, and later requests keep the last results visible while updating.

The write-up is a separate static site. It explains the formulas, repayment schedules,
starter deal, lender return and limitations, credits the three editorial images inline,
and lists its sources. It makes no API calls.

## Secrets

The lab needs no API keys. `backend/.env` may still hold a `GROQ_API_KEY` for the
unused AI endpoint: keep it in that ignored file or a server-side deployment variable,
never in a `NEXT_PUBLIC_` variable, and never commit, paste or log it. If a key was
exposed, revoke it and use a replacement.

## Tests and local running

Backend tests: from `backend/`, run `python -m pip install -r requirements.txt pytest`
and `python -m pytest -q`.

For Docker: start Docker Desktop, create a fresh ignored `backend/.env` from
`backend/.env.example`, add any replacement key locally, then from the project root run
`docker compose up --build`. The site is at `http://localhost:3000`; API health is at
`http://localhost:8000/api/health`. Docker is optional.

For non-Docker development, install Node.js and the backend requirements, then run
`npm install` once at the repo root. Run Uvicorn from `backend/`
(`python -m uvicorn main:app --reload --port 8000`), then `npm run dev:lab` (port 3000)
and `npm run dev:writeup` (port 3001) from the root. Copy each app's `.env.example` to
`.env.local` first; the lab needs `NEXT_PUBLIC_API_BASE=http://localhost:8000` for
browser-to-API requests.

On Windows, run commands from the correctly cased path (`C:\Users\...\Desktop\...`). A
lowercase `desktop` path makes webpack load some packages twice, which leaves the charts
blank in development. If that happens, reinstall from the correctly cased folder.

## Limitations

This prototype has one upfront-funded facility and annual periods. It is not a credit
decision, valuation, underwriting model, loan offer, or financial advice. There is no
authentication, persistence, account separation, lender/borrower permissions, document
upload, monthly amortisation, servicing, legal waterfall, or production security review.
