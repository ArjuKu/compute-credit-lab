# Compute Credit Lab: handover

The state of the whole tool as of 29 December 2026, for an agent picking up the project. Read this file first, then `docs/code-guide/README.md` for file-level detail. Where the two disagree, trust this file and the code.

## 1. What it is

Compute Credit Lab models one loan secured by GPUs, from both sides:

- **Borrower view** (a neocloud renting out GPUs): does rental income cover each year's loan payment?
- **Lender view** (a private credit analyst): if the borrower defaults in a chosen year, what does selling the GPUs recover, and what is the lender's return?

It is a reasoning tool, not a credit decision or valuation. The starter deal is fictional apart from public rental and purchase prices.

| | Live | Code |
|---|---|---|
| Tool | https://compute-credit-lab-app.vercel.app | repo root (`apps/lab` + `backend`) |
| Write-up ("How the model works") | https://compute-credit-lab-about.vercel.app | `apps/writeup` |
| Repository | https://github.com/ArjuKu/compute-credit-lab (public) | |

It was briefly renamed Covenant on 29 December 2026 and then changed back the same day. Any covenant address left over is obsolete.

## 2. Repository map

npm workspaces. Local root: `C:\Users\ajjuk\Desktop\Projects\Compute Credit Lab`.

| Path | What it is |
|---|---|
| `backend/` | FastAPI engine (Python). `main.py` routes (`/api/health`, `/api/calculate`), `schemas.py` request and response models, `services/calculator.py` all the maths, `tests/test_calculator.py` pytest |
| `apps/lab/` | `@ccl/lab`, the interactive tool. Next.js 15.5, React 19, port 3000 |
| `apps/writeup/` | `@ccl/writeup`, the methodology page. Next.js static export (`out/`), port 3001 |
| `packages/ui/` | `@ccl/ui`, shared shadcn components, theme tokens (`src/styles/globals.css`), fonts and `DESIGN.md` |
| `vercel.json` | Vercel Services config for the tool project (see section 9) |
| `apps/lab/Dockerfile`, `backend/Dockerfile`, `docker-compose.yml` | Optional container setup. Not used by Vercel |
| `docs/` | This handover, the code guide, the GPU pricing plan, and the README screenshots |

Local only, never committed (listed in `.git/info/exclude`, not `.gitignore`): `Start Compute Credit Lab.ps1` and `.bat` (the user's launcher), `backend/.env`, `.claude/`, `opencode.jsonc`, `portfolio/`, and a PDF brief.

### Run it locally

- Everything at once (the user's machine only): run `Start Compute Credit Lab.ps1` (add `-NoBrowser` to skip opening a tab). It starts the API on :8000 and the lab on :3000. It recognises a running app by the API title `Compute Credit Lab API` and the page title `Compute Credit Lab`, so keep those in step if either changes.
- API only: `cd backend; python -m uvicorn main:app --port 8000`
- Lab only: `npm run dev:lab`. Dev output goes to `.next-dev` (`distDir`), so `next build` never breaks a running dev server.
- Write-up: `npm run build -w @ccl/writeup`, then serve `apps/writeup/out` on 3001 (for example `python -m http.server 3001 --directory apps/writeup/out`). Or `npm run dev:writeup`.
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
5. The header shows a status badge only when the numbers on screen aren't current: "Needs a fleet cost", "Engine error" with a Retry button (which clears the error and retries), or "Updating…". Nothing shows when all is well.
6. Rendering reads only from snapshots. The browser formats what the engine returns and never re-derives finance logic, with one exception: the heatmap recomputes cash for other price and utilisation pairs using the engine's own gross formula (`cashAt` in `lib/model.ts`).
7. Undo works through `sonner` toasts that restore the previous scenario list, after removing a scenario or loading the example deal.

### Screen layout (lab)

A shadcn `Sidebar` (`variant="inset"`, collapsible with Ctrl+B) sits beside a white inset main panel. The inset is `overflow-clip`, so focusing a field never scrolls the whole panel.

- **Sidebar** (`app-sidebar.tsx`): the name "Compute Credit Lab" (the user may add a logo later); views Borrower and Lender; scenario rows (color dot, full name, muted repayment label that truncates, remove ✕ on hover); "Add scenario"; footer links "Load example deal" and "How the model works" (`NEXT_PUBLIC_WRITEUP_URL`, new tab).
- **Header bar** (h-11): sidebar trigger, breadcrumb (view › scenario), status badge, and an "Inputs" button that opens a sheet below the xl breakpoint.
- **Results column** (scrolls on its own, max-w 1200, centred):
  - title and one-line description
  - `KeyFigures`: four figures per view
  - funding-gap notice: one framed card, shown when a scenario's loan doesn't cover its fleet and upfront costs. It lists each short scenario as "$X loan against $Y of fleet and upfront costs" with "$Z short" in red
  - "Over the term" charts beside "Summary" (side by side when wide and only one scenario is shown)
  - heatmap (borrower view only), price axis = current price × 0.5, 0.75, 1, 1.25, 1.5, so it adapts to any GPU
  - "Annual schedule" (years as columns, formulas behind "?")
- **Inputs inspector** (right, w-80, xl and up; a `Sheet` below that, header just "Inputs" plus Color): Loan, GPUs and rental (grouped GPU model picker), Running costs, Default and recovery (lender view only), and a "Year by year" collapsible for per-year revenue and cost overrides.

### Key files (lab)

| File | Role |
|---|---|
| `components/lab.tsx` | State, Calculator, shell, `Panel`, `FundingGap`, status badge |
| `components/inputs-panel.tsx` | Every input. `NumberField` runs in live mode (onChange per valid keystroke) or commit mode (blur or Enter, used for year overrides). The GPU picker fills rental rate and purchase price in one update |
| `components/number-field.tsx` | Formatted number input: selects all on focus, blocks values above max, reverts empty or invalid values on blur. Also `ChoiceField`, with optional option groups |
| `components/summary.tsx` | `KeyFigures` (labels, values, notes, tones) and `SummaryTable` |
| `components/charts.tsx` | Recharts in shadcn `ChartContainer`. Scenario colors, with tints for principal and interest |
| `components/heatmap.tsx` | Price × utilisation grid; current cell outlined; "Use these inputs" applies a cell |
| `components/schedule.tsx` | Transposed annual table with per-line formula popovers |
| `components/color-select.tsx` | Popover with 7 named swatches |
| `lib/gpus.ts` | The static GPU catalog (section 7) |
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
- `/api/ai/propose` and `backend/services/ai.py` still exist but nothing calls them. The user removed the AI feature: don't reconnect it, and no AI key is set on Vercel.
- `cash_reserve` and `external_cash_by_year` are supported by the engine, but the lab always sends `0` and `{}`. Net-cash entry mode (`cash_entry_mode: "net"`) exists in the engine with no UI toggle.

## 5. Design rules (the user's, all mandatory)

- shadcn components for everything. The theme lives in `packages/ui/src/styles/globals.css`; keep `packages/ui/DESIGN.md` in step.
- Light mode only. `@custom-variant dark` stops Tailwind's `dark:` styles from following the OS setting. Neutral, warm near-black accent.
- Fonts: DM Sans body, Manrope headings, DM Mono or `num` (tabular) for numbers. Self-hosted through Fontsource.
- Sentence case everywhere, no ALL CAPS. No trailing periods on headings, labels or notes. No "·" separators.
- Minimal copy. Say only what the number on screen doesn't already say.
- A warm grey shell (`--sidebar`) with a white inset main panel. Cards are framed: a grey `bg-muted/70 p-1` frame with a title in the grey and the content on a white `rounded-md border bg-background` inset. Use cards only where separation is needed.
- Dividers run edge to edge, never as floating lines. Radius is small (`--radius: 0.375rem`).
- Content gets a max width and is centred on big screens.
- Aim for the feel of a Linear or Vercel product: dense, calm and precise.
- Each action appears once. For example, the write-up has a single "Open the lab" button, solid black, in its top bar.
- Light on the browser and on Vercel compute: no extra client JS. The write-up is a static export whose only client JS is the "On this page" highlighter (`apps/writeup/app/toc.tsx`).
- Use the repo's `web-design-guidelines` and `writing-guidelines` skills (`.claude/skills/`, local only) for reviews.

## 6. The write-up

`apps/writeup/app/page.tsx` is a blog-style article:

- A slim top bar with a breadcrumb ("Compute Credit Lab › How the model works") and one black "Open the lab" button.
- A 48 rem article column with a sticky "On this page" rail on the right from lg up. There is no bottom call to action.
- Sections: Overview, How to use the lab, Earn, Pay, Recover, Lender return, Starter deal, GPU market estimates, Definitions, What it leaves out, Sources.
- Formulas, tables, steps and images sit in the same framed cards as the lab. Three credited images in `public/`.
- OG and Twitter metadata in `layout.tsx`, built from `NEXT_PUBLIC_WRITEUP_URL`, so the page previews well on X.

The lab links to it through `NEXT_PUBLIC_WRITEUP_URL`, and it links back through `NEXT_PUBLIC_LAB_URL`. Both are build-time values: change them on Vercel, then redeploy. See the `.env.example` file in each app.

## 7. GPU catalog

The GPU model picker is grouped (NVIDIA high-performance AI, NVIDIA lower-cost compute, AMD Instinct, Other) and covers eight models plus Custom. Picking one fills **Price per paid GPU-hour** and **Price per GPU** in one update to the selected scenario; both stay editable. Custom keeps the current figures. Resale per GPU stays at the starter deal's H100 figure ($7,608.70) for every model, by the user's choice.

| Model | Rental $/GPU-hour | Purchase $ |
|---|---|---|
| NVIDIA B200 180 GB SXM | 8.99 | 35,706 |
| NVIDIA H200 141 GB SXM | 5.29 | 30,800 |
| NVIDIA H100 80 GB SXM | 4.39 | 26,500 |
| NVIDIA H100 80 GB PCIe | 2.89 | 32,678.32 |
| NVIDIA A100 80 GB SXM | 2.19 | 19,750 |
| NVIDIA L40S 48 GB PCIe | 1.09 | 8,445.99 |
| AMD MI300X 192 GB OAM | 2.59 | 17,745 |
| AMD MI325X 256 GB OAM | 3.80 | 18,900 |

- Data lives in `apps/lab/lib/gpus.ts` (static, with source, URL and notes per figure). Rental: Runpod Secure Cloud (NVIDIA) and DigitalOcean (AMD), on-demand. Purchase: seller asking prices from Chipstar, GPU World, MillionMiner and All Chip Supply. The A100 and both AMD purchase figures are lower confidence; the MI325X listing has a 20-unit minimum.
- Every figure was checked against its live page on 29 December 2026.
- The write-up's "GPU market estimates" section (`GPU_PRICES` in `page.tsx`) repeats the figures with a source link per row. Change both files together.
- The first-load example and "Load example deal" keep the fictional $30,000 H100 and $2.89 rate.
- Not built, by the user's choice: an automatic refresh (at most weekly, if ever). It would need a scheduled job, storage for last-known-good values, and per-source checks of model variant and unit. Purchase pages are mostly not machine-readable, so those would stay manual. `docs/GPU-MARKET-PRICING-HANDOVER.md` holds the original plan.

## 8. How it was verified (29 December 2026)

- **Engine stress test:** 47 cases. 37 valid deals (borrower, analyst and hostile extremes such as a $10B loan, a one-cent loan, 0% and 100% rates, a 15-year term, worthless collateral) were checked against independent accounting identities. 10 invalid inputs were all refused with a 422, never a 500. Result: 46 of 47; the one flag is the documented lender-return timing approximation, not a bug.
- **Backend pytest:** 9 of 9.
- **Interactivity:** a 16-step headed Playwright run covering borrower, analyst and reviewer tasks: 16 of 16, every on-screen figure matching the engine.
- **GPU picker:** 17 of 17. Each model sends both defaults, other inputs are untouched, Custom and manual edits work, scenarios stay independent.
- **Four-scenario sanity check**, locally and then on the live site, 35 of 35 both times:
  - A: 256 B200s, $9M fixed annual payment
  - B: 450 H100 SXMs, $12M equal principal
  - C: 600 MI300Xs, $10M partial + balloon, $3.5M a year fixed running costs
  - D: 1,000 L40Ss, $8M flat interest
  - Catalog defaults applied, every schedule repaid the loan, every figure matched the engine, the funding-gap notice listed exactly A, C and D with the right gaps, and swapping a GPU changed only the model, rate and price.
- **Live links:** clicking from the tool to the write-up and back works on the deployed sites; `/api/health` returns ok.
- **Audit:** an independent review of 5 hand-calculated scenarios found no engine errors.
- No bugs were open at handover. The test scripts lived in a temporary scratchpad and are not in the repo; recreate them if needed. On the live site the engine answers in about a second, so tests need longer waits than locally.

## 9. Deployment

Two Vercel projects on the user's Hobby (free) account, team scope `arjun-kumar1`, both connected to `ArjuKu/compute-credit-lab`. Every push to `main` rebuilds both in 2–3 minutes. No custom domain: the user has no budget for one yet.

| Vercel project | Root directory | Addresses | Environment variables |
|---|---|---|---|
| `compute-credit-lab` (the tool) | repo root | compute-credit-lab-app.vercel.app | `NEXT_PUBLIC_WRITEUP_URL=https://compute-credit-lab-about.vercel.app` |
| `compute-credit-lab-about` (the write-up) | `apps/writeup` | compute-credit-lab-about.vercel.app | `NEXT_PUBLIC_LAB_URL=https://compute-credit-lab-app.vercel.app`, `NEXT_PUBLIC_WRITEUP_URL=https://compute-credit-lab-about.vercel.app` |

- The tool project uses Vercel **Services** (beta) through `vercel.json`: a `lab` service (`apps/lab/`, `framework: "nextjs"`) and a `backend` service (`backend/`, `framework: "fastapi"`, `entrypoint: "main:app"`). Rewrites send `/api/*` to the backend and everything else to the lab, keeping the `/api` prefix, which is why the FastAPI routes start with `/api`.
- Both frameworks must be named explicitly: each folder also has a Dockerfile, and without `framework` the build fails with `MULTIPLE_FRAMEWORKS_SERVICE`.
- `compute-credit-lab.vercel.app` belongs to someone else, hence `-app`.
- The Vercel CLI is installed on the user's machine and signed in. In Git Bash, `vercel api` calls need `MSYS_NO_PATHCONV=1`, or the `/v9/...` paths are rewritten into Windows file paths and the call fails.
- GitHub: `gh` is at `C:\Program Files\GitHub CLI\gh.exe`, signed in as ArjuKu. Commits use the repo-local identity `ArjuKu <63955069+ArjuKu@users.noreply.github.com>`. The repo's homepage link points to the tool.

## 10. Guardrails

- Don't change `backend/services/calculator.py`, `schemas.py` or the API contract without the user's explicit approval.
- `backend/.env` is local-only. Never commit it. Never put the Groq key in the frontend or in any `NEXT_PUBLIC_` variable, and never print it.
- Keep the user's email and personal details out of commits and outside services.
- Use the capital-D `Desktop` path. Lowercase `desktop` makes webpack load duplicate modules on Windows.
- PowerShell 5.1: no `&&`, and .NET `[IO.File]` calls ignore `Set-Location`, so use absolute paths. Write files as UTF-8 without a BOM.
- Leave the user's dev server on :3000 running; they watch changes live. Stop only processes you started.
- Ask before large multi-agent work. The user watches their usage.

## 11. Open ideas (not started)

- A custom domain (for example the tool at the root and the write-up on an `about.` subdomain), when the user has budget.
- A weekly GPU price refresh (section 7).
- A coverage covenant threshold, such as flagging years where cash covers less than a chosen multiple of the payment.
