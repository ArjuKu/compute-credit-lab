# Covenant: handover

Written 29 December 2026 for an agent picking up the project. It covers what the tool is, how it is built and sequenced, the design rules, what changed in the latest rework, how it was tested, and the next task. Read this file first, then `docs/code-guide/README.md` for file-level detail.

> `docs/code-guide/README.md` covers formulas and behaviour in more depth. Where the two disagree, trust this file and the code.

## 1. What the tool is

Covenant, a compute credit lab, models one loan secured by GPUs, from both sides. It was called Compute Credit Lab until 29 December 2026; the local project folder and launcher scripts keep the old name:

- **Borrower view** (a neocloud renting out GPUs): does rental income cover each year's loan payment?
- **Lender view** (a private credit analyst): if the borrower defaults in a chosen year, what does selling the GPUs recover, and what is the lender's return?

It is a reasoning tool, not a credit decision or valuation. The starter deal is fictional apart from one public rental price.

## 2. Repository map

npm workspaces, repo root `C:\Users\ajjuk\Desktop\Projects\Compute Credit Lab`.

| Path | What it is |
|---|---|
| `backend/` | FastAPI engine (Python). `main.py` routes, `schemas.py` request and response models, `services/calculator.py` all the maths, `tests/test_calculator.py` pytest |
| `apps/lab/` | `@ccl/lab`, the interactive tool. Next.js 15.5, React 19, port 3000 |
| `apps/writeup/` | `@ccl/writeup`, the methodology page. Next.js static export (`out/`), port 3001 |
| `packages/ui/` | `@ccl/ui`, shared shadcn components, theme tokens (`src/styles/globals.css`), fonts and `DESIGN.md` |
| `Start Compute Credit Lab.ps1` | Local only, not in the GitHub repo. The user's launcher: starts the API on :8000 and the lab dev server on :3000, with logs in `%LOCALAPPDATA%\Temp\opencode\compute-credit-lab\` |
| `vercel.json`, `apps/lab/Dockerfile`, `docker-compose.yml` | Deployment |

### Run it locally

- Everything at once (the user's machine only): run `Start Compute Credit Lab.ps1` (add `-NoBrowser` to skip opening a tab).
- API only: `cd backend; python -m uvicorn main:app --port 8000`
- Lab only: `npm run dev:lab`
- Write-up: `npm run build -w @ccl/writeup`, then serve `apps/writeup/out` on 3001 (for example `python -m http.server 3001 --directory apps/writeup/out`). Or use `npm run dev:writeup`.
- Checks: `npm run typecheck`, `npm run lint`, `npm run build`, and `python -m pytest backend/tests`.

## 3. How the tool is sequenced

1. Lab state lives in `apps/lab/components/lab.tsx`:
   - a list of scenarios (`{ id, deal, color }`)
   - the selected scenario id
   - the view (`#borrower` or `#lender` in the URL hash)
   - `snapshots` (the last engine result per scenario)
   - `failures` (the last engine error per scenario)
2. Each scenario has an invisible `Calculator` component. When a scenario's `deal` changes, it waits 250 ms (debounce), then POSTs the deal to `/api/calculate` through `lib/api.ts`. A newer edit cancels the pending call.
3. The engine validates the deal (`schemas.py`; impossible inputs return 422) and returns a `DealResult`: per-year rows plus recovery and return figures.
4. `onResult` stores `{ deal, result }` as that scenario's snapshot and clears any stored failure. A snapshot is current when its `deal` is the same object as the scenario's `deal`.
5. The status area in the header shows a badge only when the numbers on screen aren't current: "Needs a fleet cost", "Engine error" with a Retry button, or "Updating…". Nothing shows when all is well.
6. Rendering reads only from snapshots. The browser formats what the engine returns and never re-derives finance logic, with one exception: the heatmap recomputes cash for other price and utilisation pairs using the engine's own gross formula (`cashAt` in `lib/model.ts`).
7. Undo works through `sonner` toasts that restore the previous scenario list. This covers removing a scenario and loading the example deal.

### Screen layout (lab)

A shadcn `Sidebar` (`variant="inset"`, collapsible with Ctrl+B) sits beside a white inset main panel.

- **Sidebar** (`app-sidebar.tsx`): the name "Covenant" (the user will add a logo); views Borrower and Lender; scenario rows (color dot, name, muted repayment label, remove ✕ on hover); "Add scenario"; footer links "Load example deal" and "How the model works" (`NEXT_PUBLIC_WRITEUP_URL`, opens in a new tab).
- **Header bar** (h-11): sidebar trigger, breadcrumb (view › scenario), status area, and an "Inputs" button that opens a sheet below the xl breakpoint.
- **Results column** (scrolls on its own, max-w 1200, centred):
  - title and description line
  - `KeyFigures`: four figures per view
  - funding-gap notice
  - "Over the term" charts beside "Summary" (side by side when the container is wide and only one scenario is shown)
  - heatmap (borrower view only)
  - "Annual schedule" (years as columns, formulas behind "?")
- **Inputs inspector** (right, w-80, xl and up; a `Sheet` below that): Loan, GPUs and rental, Running costs, Default and recovery (lender view only), and a "Year by year" collapsible for per-year revenue and cost overrides.

### Key files (lab)

| File | Role |
|---|---|
| `components/lab.tsx` | State, Calculator, shell, `Panel`, `FundingGap` notice, status badge |
| `components/inputs-panel.tsx` | Every input. `NumberField` runs in live mode (onChange per valid keystroke) or commit mode (blur or Enter, used for year overrides) |
| `components/number-field.tsx` | Formatted number input: selects all on focus, blocks values above max, reverts empty or invalid values on blur. Also `ChoiceField` |
| `components/summary.tsx` | `KeyFigures` (labels, values, notes, tones) and `SummaryTable` |
| `components/charts.tsx` | Recharts in shadcn `ChartContainer`. Scenario colors, with tints for principal and interest |
| `components/heatmap.tsx` | Price × utilisation grid; the current inputs cell is outlined; "Use these inputs" applies a cell |
| `components/schedule.tsx` | Transposed annual table with per-line formula popovers |
| `components/color-select.tsx` | Popover with 7 named swatches |
| `lib/model.ts` | Scenario colors, `structureLabel`, `fundingGap`, `cashAt`, schedule columns and formulas, metric definitions |
| `lib/defaults.ts` | `DEFAULT_DEAL` (the starter deal) and `STRUCTURES` |
| `lib/format.ts` | Display formatting only: usd, cents, hourly, compact, pct |
| `lib/types.ts` | `Deal`, `DealResult`, `YearResult` |

## 4. Engine contract (do not change the engine)

`POST /api/calculate` takes a `DealInput` and returns a `DealResult`. Field limits are in `backend/schemas.py`.

- **Revenue:** GPUs × hours a month × 12 × paid utilisation × price per paid GPU-hour.
- **Operating cash:** revenue − running costs. Running costs are a % of revenue or a fixed $ a year. Any year's revenue or costs can be overridden.
- **Payment:** principal due + interest. Interest is on the opening principal, except flat interest, which charges it on the original loan.
- **Schedules:** bullet, straight_line (shown as "Equal principal"), partial_balloon (default 60% at maturity, the rest spread over the earlier years), flat_interest, fixed_payment.
- **Claim at default:** after payment, the principal left; before payment, opening principal + that year's interest. Default after the final payment means a claim of 0.
- **Recovery:** min(net sale proceeds, claim). Net sale proceeds = GPUs × resale per GPU × (1 − sale costs). No interest accrues during the recovery delay.
- **Lender return** (IRR): cash flows are the money lent, the payments received, and the recovery. A recovery that lands mid-year is split across the two year-ends on either side. That reads higher than exact-date IRR: about 0.4 points on the starter deal, and about 2.6 points for a year 1 default before payment with a 6-month delay. The write-up says so.
- `/api/ai/propose` and `backend/services/ai.py` still exist in the backend, but the frontend no longer uses them. The user removed the AI feature: don't reconnect it.
- `cash_reserve` and `external_cash_by_year` are supported by the engine, but the lab always sends `0` and `{}`. Net-cash entry mode (`cash_entry_mode: "net"`) exists in the engine with no UI toggle.

## 5. Design rules (the user's, all mandatory)

- shadcn components for everything. The theme lives in `packages/ui/src/styles/globals.css`; keep `packages/ui/DESIGN.md` in step.
- Light mode only. `@custom-variant dark` stops Tailwind's `dark:` styles from following the OS setting. Neutral, warm near-black accent.
- Fonts: DM Sans body, Manrope headings, DM Mono or `num` (tabular) for numbers. Self-hosted through Fontsource.
- Sentence case everywhere, no ALL CAPS. No trailing periods on headings, labels or notes. No "·" separators.
- Minimal copy. Say only what the number on screen doesn't already say.
- The theme: a warm grey shell (`--sidebar`) with a white inset main panel. Cards are framed, meaning a grey `bg-muted/70 p-1` frame with a title in the grey and the content on a white `rounded-md border bg-background` inset. Use cards only where separation is needed.
- Dividers run edge to edge, never as floating lines. Radius is small (`--radius: 0.375rem`).
- Content gets a max width and is centred on big screens.
- Aim for the feel of a Linear or Vercel product: dense, calm and precise.
- Each action appears once. For example, the write-up has a single "Open the lab" button, solid black, in its top bar.
- Light on the browser: no extra client JS. The write-up is a static export whose only client JS is the "On this page" highlighter (`apps/writeup/app/toc.tsx`).
- Use the repo's `web-design-guidelines` and `writing-guidelines` skills (`.claude/skills/`) for reviews.

## 6. The write-up

`apps/writeup/app/page.tsx` is a blog-style article:
- A slim top bar with a breadcrumb and a black "Open the lab" button.
- An article column of 48 rem, with a sticky "On this page" rail on the right from lg up.
- Sections: Overview, How to use the lab, Earn, Pay, Recover, Lender return, Starter deal, Definitions, What it leaves out, Sources.
- Formulas, tables, steps and images sit in the same framed cards as the lab.
- Three credited images in `public/`.
- OG and Twitter metadata in `layout.tsx`, using `NEXT_PUBLIC_WRITEUP_URL`, so the page is shareable on X.

The lab links to it via `NEXT_PUBLIC_WRITEUP_URL`, and it links back via `NEXT_PUBLIC_LAB_URL`. See the `.env.example` file in each app.

## 7. What changed in the latest rework

Frontend only. The engine is unchanged.

- Split into two apps (lab and write-up) plus a shared UI package, each deployed as its own Vercel project.
- Rebuilt the lab shell:
  - inset sidebar and slim breadcrumb bar
  - independent scrolling for results and inputs
  - docked inputs inspector, which becomes a sheet on smaller screens
  - framed cards and a warm theme
  - max width
- Removed the AI composer and its UI entirely, along with the "Up to date" badge and the sidebar badges.
- New pieces:
  - the key-figures cards
  - grouped chart tooltips with a scenario heading
  - a simple color picker
  - the transposed schedule with formula popovers
  - the heatmap's outlined current cell and "Use these inputs"
  - Undo toasts
  - select-all number fields
  - the redesigned funding-gap notice (one framed card listing each short scenario as loan against cost, with the gap in red)
- Fixes from testing:
  - Retry now clears "Engine error"
  - at $0 operating cash the shortfall note says "No operating cash this year"
  - sidebar scenario names are never truncated
  - the inputs sheet's close button no longer covers the color button
  - the heatmap's base cell uses a price tolerance
  - net-mode schedule labels and formulas
- The lab's dev server writes to `.next-dev` (`distDir`), so `next build` (`.next`) never breaks a running dev server.

## 8. How it was verified (29 December 2026)

- **Engine stress test:** 47 cases.
  - 37 valid deals: a neocloud borrower, a credit analyst and hostile extremes ($10B loan, one-cent loan, 0% and 100% rates, 15-year term, worthless collateral and so on).
  - Every response was checked against independent accounting identities. All 37 passed to the cent.
  - 10 invalid inputs were all refused with a 422; none returned a 500.
- **Interactivity:** a 16-step headed Playwright run covering the borrower, analyst and reviewer tasks listed in section 3. It passed 16 of 16. Every on-screen figure matched the engine's response.
- **Audit:** an independent Opus review of 5 hand-calculated scenarios found no engine errors.
- **Builds:** typecheck, lint, and both production builds pass.
- **Final sanity check, after the GPU catalog** (29 December 2026, all in a visible browser):
  - Four scenarios on four GPUs:
    - A: 256 B200s, $9M fixed annual payment
    - B: 450 H100 SXMs, $12M equal principal
    - C: 600 MI300Xs, $10M partial + balloon, with $3.5M a year fixed running costs
    - D: 1,000 L40Ss, $8M flat interest
  - In every scenario, revenue and fleet cost used the catalog defaults, each schedule repaid the full loan, and every borrower and lender figure on screen matched the engine.
  - The funding-gap notice listed exactly the three short scenarios with the correct gaps.
  - The four-way comparison had no sideways scroll. Applying a heatmap cell kept the GPU model and purchase price.
  - Swapping a scenario's GPU changed only the model, rental rate and purchase price.
  - The GPU picker test passed 17 of 17: each of the 8 models sends both defaults, other inputs and loan results are untouched, Custom and manual edits work, scenarios stay independent, and the example deal still loads $30,000 and $2.89.
  - The 16-step feature test passed 16 of 16. Backend pytest passed 9 of 9.
  - The 47-case engine stress suite gave 46 of 47. The one flag is the documented lender-return timing approximation, not a bug.
  - No console errors, apart from the deliberate outage in step 13, and no refused requests. No bugs were open at handover.
- The test scripts (`engine.py`, `ui.mjs`) are in the previous session's temporary scratchpad and may be gone. Recreate them if needed. Don't treat them as part of the repo.

## 9. Guardrails

- Don't change `backend/services/calculator.py` or the API contract without the user's explicit approval.
- `backend/.env` is local-only. Never commit it. Never put the Groq key in the frontend or in any `NEXT_PUBLIC_` variable, and never print it.
- Use the capital-D `Desktop` path. Lowercase `desktop` makes webpack load duplicate modules on Windows.
- PowerShell 5.1: no `&&`, and .NET `[IO.File]` calls ignore `Set-Location`, so use absolute paths. Write files as UTF-8 without a BOM.
- Leave the user's dev server on :3000 running; they watch changes live. Stop only processes you started.
- Ask before running large multi-agent work. The user watches their usage.

## 10. GPU catalog (done 29 December 2026)

The GPU model picker in Inputs is grouped (NVIDIA high-performance AI, NVIDIA lower-cost compute, AMD Instinct, Other) and covers eight models plus Custom. Picking one fills **Price per paid GPU-hour** and **Price per GPU** in a single update to the selected scenario; both stay editable. Custom keeps the current figures. Nothing else changes: resale per GPU stays at the starter deal's H100 figure, and the engine and its contract are untouched.

- Data: `apps/lab/lib/gpus.ts`, static, with source, URL and notes per figure. Every figure was checked against its live page on 29 December 2026. Rental: Runpod Secure Cloud and DigitalOcean on-demand. Purchase: seller asking prices; the A100 and both AMD figures are lower confidence.
- The write-up's "GPU market estimates" section (`apps/writeup/app/page.tsx`, `GPU_PRICES`) repeats the figures with source links. Change both files together.
- The first-load example and Load example deal keep the fictional $30,000 H100 and $2.89 rate.
- Not built yet, by the user's choice: an automatic refresh (at most weekly). It would need a scheduled job, durable storage for last-known-good values, and per-source checks of model variant and unit. Purchase pages are mostly not machine-readable, so they would stay manual.
