# Compute Credit Lab

**Can a fleet of GPUs pay off the loan that bought them?**

Compute Credit Lab models one GPU-backed loan from both sides of the table. Borrowers see whether rental income covers each year's payment. Lenders see what selling the GPUs would recover if payments stop. Change an assumption and every number recalculates.

**Try it at [compute-credit-lab-app.vercel.app](https://compute-credit-lab-app.vercel.app)** and read how it works at [compute-credit-lab-about.vercel.app](https://compute-credit-lab-about.vercel.app).

![Borrower view comparing two scenarios](docs/screenshots/borrower.png)

## Who it's for

| If you are | You can use it to |
|---|---|
| **A neocloud or GPU operator** raising debt | Size a loan against rental income, test how much a price drop or a slow ramp-up hurts, and pick the repayment schedule your cash flow can carry |
| **A private credit analyst or lender** | See the claim at default, what the GPU collateral recovers and the return you'd actually earn, for any default year and timing |
| **An investor or reviewer** | Compare GPU generations as both earners and collateral, for example a B200 fleet against an H100 or MI300X fleet on the same terms |
| **Learning infrastructure finance** | Open any figure to see its formula with your numbers filled in |

## What it does

- **Two views of one deal.** Borrower and lender read the same inputs, so a change on one side shows up on the other.
- **Side-by-side scenarios.** Copy a scenario, change its GPU, schedule or assumptions, and every chart and table compares them.
- **GPU market defaults.** Pick from eight data-center GPUs (NVIDIA B200, H200, H100, A100 and L40S, AMD MI300X and MI325X) to fill in a sourced rental rate and purchase price. Both stay editable.
- **Five repayment schedules.** Bullet, equal principal, partial and balloon, flat interest and fixed annual payment.
- **Stress testing.** A price and utilisation grid shows cash left after each year's payment, and any year's revenue or costs can be overridden to model a ramp-up or a downturn.
- **Recovery analysis.** Default before or after a payment in any year, with resale value, sale costs and a recovery delay.
- **Formulas on demand.** Every key number explains how it was calculated.

| Lender view | GPU picker |
|---|---|
| ![Lender view with claim, recovery and return](docs/screenshots/lender.png) | ![GPU model picker grouped by maker](docs/screenshots/gpu-picker.png) |

## How the model works

The model has three parts:

```text
Earn     rental revenue  = GPUs × hours a month × 12 × paid utilisation × price per GPU-hour
         operating cash  = rental revenue − running costs

Pay      payment         = principal due + opening principal × interest rate
         coverage        = operating cash ÷ payment

Recover  net proceeds    = GPUs × resale per GPU × (1 − sale costs)
         recovered       = the smaller of net proceeds and the claim at default
```

The full methodology, definitions, sources and limitations are in the write-up, a separate page linked from the lab as **How the model works**.

![The methodology write-up](docs/screenshots/writeup.jpg)

### GPU market estimates

Rental rates are published on-demand prices. Purchase prices are seller asking prices for one GPU. All figures were checked against their sources on 29 December 2026.

| GPU | Rental per GPU-hour | Purchase per GPU |
|---|---:|---:|
| NVIDIA B200 180 GB SXM | $8.99 | $35,706 |
| NVIDIA H200 141 GB SXM | $5.29 | $30,800 |
| NVIDIA H100 80 GB SXM | $4.39 | $26,500 |
| NVIDIA H100 80 GB PCIe | $2.89 | $32,678.32 |
| NVIDIA A100 80 GB SXM | $2.19 | $19,750 |
| NVIDIA L40S 48 GB PCIe | $1.09 | $8,445.99 |
| AMD Instinct MI300X 192 GB OAM | $2.59 | $17,745 |
| AMD Instinct MI325X 256 GB OAM | $3.80 | $18,900 |

Sources and caveats are listed in the write-up and in [`apps/lab/lib/gpus.ts`](apps/lab/lib/gpus.ts).

## How it's built

One repository, two websites and a calculation engine.

```text
apps/lab        The tool. Next.js 15 and React 19, shadcn/ui, Recharts
     │
     └── POST /api/calculate ──▶  backend    Python and FastAPI. Every number comes from here
                                             and is validated before it's calculated
apps/writeup    The methodology page. A static Next.js export with no backend
packages/ui     Shared design system: shadcn components, theme tokens and fonts
```

The browser never does the finance. It sends the deal to the engine, waits 250 ms after the last keystroke, and formats what comes back.

| Path | What's inside |
|---|---|
| [`apps/lab/`](apps/lab/) | Borrower and lender views, scenarios, inputs, charts, heatmap and schedule |
| [`apps/writeup/`](apps/writeup/) | Methodology, how to use the lab, GPU market estimates and sources |
| [`packages/ui/`](packages/ui/) | Components and design rules, see [`DESIGN.md`](packages/ui/DESIGN.md) |
| [`backend/`](backend/) | Loan, cash flow, recovery and return calculations, with tests |
| [`docs/`](docs/) | [Code guide](docs/code-guide/README.md) and [handover notes](docs/HANDOVER.md) |

## Run it locally

You need Node.js 22+ and Python 3.12+.

```bash
# Engine
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000

# Tool (new terminal, from the repo root)
npm install
cp apps/lab/.env.example apps/lab/.env.local
npm run dev:lab        # http://localhost:3000

# Write-up (optional)
cp apps/writeup/.env.example apps/writeup/.env.local
npm run dev:writeup    # http://localhost:3001
```

Checks: `npm run typecheck`, `npm run lint`, `npm run build`, and `python -m pytest -q` from `backend/`. Docker users can run `docker compose up --build` instead.

## Deploy

The repository deploys as two Vercel projects:

| Project | Root directory | Settings |
|---|---|---|
| Tool ([compute-credit-lab-app.vercel.app](https://compute-credit-lab-app.vercel.app)) | repo root | Uses [`vercel.json`](vercel.json) to serve the lab and route `/api/*` to the engine. Set `NEXT_PUBLIC_WRITEUP_URL` to the write-up's address |
| Write-up ([compute-credit-lab-about.vercel.app](https://compute-credit-lab-about.vercel.app)) | `apps/writeup` | Static export, no server compute. Set `NEXT_PUBLIC_LAB_URL` and `NEXT_PUBLIC_WRITEUP_URL` |

Visitors land on the tool, and **How the model works** opens the write-up.

## Testing

- **Engine:** 47 stress cases checked against independent accounting identities. They cover all five schedules, extreme loans, rates and terms, worthless collateral and invalid inputs.
- **Browser:** end-to-end runs as a borrower, an analyst and a reviewer. Every figure on screen is compared with the engine's response.
- **Backend unit tests** live in [`backend/tests/`](backend/tests/).

## Limits

One upfront loan in annual periods. No fees, taxes, guarantees, other collateral or interest after default. The starter deal is fictional apart from public prices, and market figures are estimates, not executed trades. Compute Credit Lab is a way to reason about a deal, not a credit decision, valuation or financial advice.
