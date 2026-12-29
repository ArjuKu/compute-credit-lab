# Compute Credit Lab handover: Daily GPU market prices

**Goal:** Selecting a GPU in the existing **GPU model** dropdown fills in the latest verified USD estimates for **Price per paid GPU-hour** and **Price per GPU**. Both remain editable. Credit Lab is a financing tool, not a rental marketplace.

**Read first:** [`HANDOVER.md`](HANDOVER.md), then [`code-guide/README.md`](code-guide/README.md). Follow the current `apps/lab`, `apps/writeup`, and `packages/ui` workspace layout, not earlier versions of the frontend.

## 1. User experience

In **Inputs → GPUs and rental**, the user selects a GPU, and the two existing fields fill in:

- **Price per paid GPU-hour:** USD rental revenue assumed for one paid GPU-hour.
- **Price per GPU:** USD acquisition cost assumed for one GPU card or module.

Users can edit either field. **Custom** remains available for manual assumptions. No extra apply button, provider picker, currency selector, quote table, badges, or timestamps in the lab. Put source links and pricing caveats in the write-up.

Apply both defaults in one update to the selected scenario. Keep GPU count, utilisation, hours, running costs, annual overrides, acquisition extras, financing terms, and recovery assumptions as entered. **Resale per GPU stays a separate editable lender assumption.** A daily refresh updates defaults available on the next model selection; it does not rewrite open scenarios or undo manual edits.

Keep **Load example deal** reproducible. Its fictional H100 purchase and resale assumptions are intentional. Apply market defaults on catalog model selection, not on loading the example.

## 2. Launch catalog: Eight models plus Custom

| Dropdown group | Models |
|---|---|
| NVIDIA — High-performance AI | B200 180 GB SXM, H200 141 GB SXM, H100 80 GB SXM, H100 80 GB PCIe |
| NVIDIA — Lower-cost data-center compute | A100 80 GB SXM, L40S 48 GB PCIe |
| AMD Instinct | MI300X 192 GB OAM, MI325X 256 GB OAM |
| Custom | Manual assumptions |

Store the manufacturer, family, memory, and form factor for each model. Categories help users navigate and do not affect calculations. [Neocloud Rankings](https://neocloudrankings.com/neocloud-gpu-count/) supports the fleet shortlist, but mixes advertised and deployed hardware and does not rank paid rental hours. B300, GB200, and GeForce are outside this first release. Keep one GPU model per scenario; compare fleets using separate scenarios.

## 3. Starting prices and sources

**USD only. Reviewed 29 December 2026.** Rental defaults are published on-demand rates, not observed fleet earnings or guaranteed capacity. Purchase estimates are seller asking prices, not completed sales. Preserve both the date the seller cites and the date the source was checked, where available.

| GPU | Rental default per GPU-hour | Purchase estimate per GPU |
|---|---:|---|
| NVIDIA B200 180 GB SXM | **$8.99** — Runpod | **$35,706** — [Chipstar](https://chipstarai.com/products/nvidia-b200), listed new and in stock |
| NVIDIA H200 141 GB SXM | **$5.29** — Runpod | **$30,800** — [GPU World](https://gpuworld.ai/intl/hardware-part/nvidia-h200-sxm), one module, quote required. [MillionMiner](https://millionminer.com/product/ai-hardware/nvidia-h200-sxm-141gb-ai-and-hpc-gpu) listed $36,500 including shipping, customs, and taxes |
| NVIDIA H100 80 GB SXM | **$4.39** — Runpod | **$26,500** — [MillionMiner](https://millionminer.com/product/ai-hardware/nvidia-h100-sxm-80gb-ai-and-hpc-gpu), listed new, shipping and taxes included |
| NVIDIA H100 80 GB PCIe | **$2.89** — Runpod | **$32,678.32** — [GPU World](https://gpuworld.ai/intl/hardware-part/nvidia-h100-pcie-80gb), one card, quote required |
| NVIDIA A100 80 GB SXM | **$2.19** — Runpod | **$19,750** — [GPU World](https://gpuworld.ai/intl/hardware-part/nvidia-a100-80gb-sxm), bare module without heatsink; condition confirmed by quote. Lower-confidence estimate |
| NVIDIA L40S 48 GB PCIe | **$1.09** — Runpod | **$8,445.99** — [Chipstar](https://chipstarai.com/products/nvidia-l40s-48gb), listed new and in stock. [Saitech](https://esaitech.com/search?q=L40S) showed $9,350 for a single card |
| AMD Instinct MI300X 192 GB OAM | **$2.59** — DigitalOcean | **$17,745** — [All Chip Supply](https://www.allchipsupply.com/product/amd-instinct-mi300x-192gb), seller price dated **8 October 2026** |
| AMD Instinct MI325X 256 GB OAM | **$3.80** — DigitalOcean | **$18,900 per module** — [All Chip Supply](https://www.allchipsupply.com/product/amd-instinct-mi325x-256gb), seller price dated **8 October 2026**, **20-unit minimum**. An editable fleet-cost estimate, not a single-unit checkout price |

### Rental source policy

- Use [Runpod Secure Cloud Pods](https://www.runpod.io/gpu-pricing) for the six NVIDIA defaults. The public page exposes structured product offers. Use the [GPU type reference](https://docs.runpod.io/references/gpu-types) to confirm exact mappings. Do not substitute Runpod's serverless or cluster pricing.
- Use [DigitalOcean GPU Droplets](https://www.digitalocean.com/pricing/gpu-droplets) for AMD. Both figures were verified in the **on-demand** section, available as 1- or 8-GPU configurations. Do not pick up the reserved rates on the same page.
- Check other reputable sources for plausibility. They are not inputs to an average or automatic replacements for a missing primary price.

| NVIDIA GPU | Independent rental cross-checks from the research |
|---|---|
| H100 PCIe | [Lambda](https://lambda.com/pricing) $3.79 at 1×; [Vast](https://docs.vast.ai/api-reference/search/search-offers) one-GPU listing $2.5333 compute-only in Nova Scotia, offer `66488213`, observed at 07:47 UTC |
| H100 SXM | Lambda $4.89 at 1×; [Verda](https://api.verda.com/v1/instance-types?currency=usd) $5.675 |
| H200 SXM | Verda $7.976 for exact SXM. A cheaper Vast listing said only `H200`; its form factor was not verified |
| B200 | Lambda $7.99 at 1×; Verda $9.029 |
| A100 SXM 80 GB | Verda $1.984 at 1×; Lambda $3.19 at 8×. Lambda's one-GPU A100 SXM listing was **40 GB** |
| L40S | Verda $1.430; [DigitalOcean](https://docs.digitalocean.com/products/droplets/details/pricing/) $1.57 |

Describe the feature in the write-up as **market estimates checked daily**, not live capacity, executed trades, or guaranteed earnings. One-GPU prices do not guarantee any fleet quantity at that rate. Purchase listings may differ in condition, warranties, taxes, shipping, and minimum order. AMD ROCm compatibility is useful context for the write-up, not a calculator feature.

## 4. Daily refresh and integration

Keep the market catalog **outside the FastAPI calculation contract**. Use a small server-side catalog and daily refresh job. The lab should read the validated snapshot; it should not call each provider directly. Provider outages must not block manual use or `/api/calculate`.

- **Exact variants:** Use stable internal IDs and explicit source mappings. H100 PCIe is not SXM. A100 40 GB is not 80 GB. H200 NVL is not H200 SXM. Reject an ambiguous source match.
- **Correct units:** If a provider says **$5 per GPU-hour**, use $5. If it says **$40/hour for an eight-GPU node**, divide by eight. Never divide an already-normalised figure. Use USD only. Keep on-demand, spot, and reserved rates separate; do not replace a single-GPU purchase estimate with a full server price. Keep full precision through calculation.
- **Last known good:** Refresh rental and purchase independently, by model. If the supplier is unreachable, has no exact match, or returns invalid data, keep that model's last valid price for that field. Never substitute another GPU's figure or write zero. If there has never been a valid value, leave that field for manual entry and do not present the previous GPU's price as a market estimate.
- **Durable snapshot:** Seed with the reviewed values above and persist successful updates outside process memory so they survive deployments. Publish only validated updates. A successful fetch of an unchanged October supplier listing does not make the underlying price December evidence.
- **Internal evidence:** Record the exact provider SKU or part number, source URL, original price and unit, USD value used, check time, seller evidence date if available, and relevant caveats such as condition, GPU count, minimum order, or fees. Do not send this metadata to the calculation API. Keep any provider credentials server-side.

**Integration points:**

- `apps/lab/components/inputs-panel.tsx`: the existing selector currently changes only `gpu_model`. For a catalog selection, update `gpu_model`, `realized_price_per_gpu_hour`, and `purchase_price_per_gpu` together.
- `apps/lab/components/lab.tsx`: reuse the existing per-scenario update, debounce, and result snapshot path. A late catalog response must not update a different model or scenario, or overwrite a price the user has since typed.
- `vercel.json`: `/api/(.*)` currently rewrites to FastAPI. If you add a lab catalog endpoint, use a separate path or route it explicitly without disturbing the calculation endpoint.
- `apps/writeup/app/page.tsx`: add the applicable pricing sources and caveats when updating the write-up. Keep the write-up static.

**Design:** Follow `packages/ui/DESIGN.md` and `docs/HANDOVER.md`. Keep the light-only shadcn inputs inspector, sentence case, shared components, and compact spacing. Use grouped options in the existing picker. No new dashboard, market page, or AI integration.

## 5. Engine guarantees and acceptance checks

**Do not edit `backend/services/calculator.py`, `backend/schemas.py`, or the `/api/calculate` contract.** The existing engine already handles these two inputs.

- **Rental rate** changes gross revenue, operating cash, coverage, and shortfalls. Percentage running costs follow revenue; fixed costs stay fixed. Annual overrides keep their precedence. The sensitivity matrix uses the new base rental rate through its current path.
- **Acquisition price** changes fleet purchase cost and the funding gap. It does not resize the loan or change the repayment schedule.
- **Neither price automatically changes** the modeled default date, collateral resale, claim, recovery, or lender return. A shortfall does not trigger modeled default.

Verify before shipping:

1. All eight options fill the correct USD inputs for the selected scenario only. Custom and manual edits work.
2. Refresh updates the defaults for the next selection. An open scenario stays unchanged. Failed, malformed, or late responses preserve the correct values.
3. Tests cover A100 40 GB vs. 80 GB, H200 NVL vs. SXM, reserved vs. on-demand, non-USD prices, and a node total vs. a per-GPU rate.
4. Model selection preserves the example preset, GPU count, year overrides, resale, and loan terms. Check the borrower and lender displays against the engine response, including the funding gap.
5. Run the current backend tests and frontend typecheck, lint, and build checks.

**Verified calculation fixture:** At 333 GPUs × 700 hours/month × 12 × 60% paid utilisation, changing only the rental rate from **$2.89 to $2.39** lowers annual gross revenue by **$839,160** and annual operating cash by **$688,111.20** at 18% running costs. Existing annual overrides, scheduled payments, claim, recovery, and lender IRR stayed unchanged in the read-only engine check.

**Definition of done:** One familiar dropdown, two editable USD defaults, a daily refresh with a last-known-good fallback, and the same engine.
