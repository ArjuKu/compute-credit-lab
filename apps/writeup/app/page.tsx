import { ArrowUpRight, ChevronRight } from "lucide-react";
import { buttonVariants } from "@ccl/ui/lib/button-variants";
import { cn } from "@ccl/ui/lib/utils";
import { Toc } from "./toc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@ccl/ui/components/table";

const LAB_URL = process.env.NEXT_PUBLIC_LAB_URL || "http://localhost:3000";

const CONTENTS = [
  { group: "Start here", items: [["overview", "Overview"], ["how-to-use", "How to use the lab"]] },
  { group: "Methodology", items: [["earn", "Earn"], ["pay", "Pay"], ["recover", "Recover"], ["return", "Lender return"]] },
  { group: "Reference", items: [["starter-deal", "Starter deal"], ["gpu-prices", "GPU market estimates"], ["definitions", "Definitions"], ["limits", "What it leaves out"], ["sources", "Sources"]] },
] as const;

const STEPS = [
  ["Pick a view", "Borrower asks whether rental income covers each payment. Lender asks what a default would recover. Switch in the sidebar"],
  ["Edit the inputs", "The panel on the right holds every assumption for the selected scenario. Results recalculate as you type"],
  ["Read the key figures", "Four numbers answer the view’s question, each with one line of context. The chart and summary table follow"],
  ["Open a formula", "Click ? beside a figure to see how it was calculated, with your numbers filled in"],
  ["Compare scenarios", "Add scenario copies the selected one. Change its schedule or assumptions and every chart and table shows both"],
  ["Stress the rental", "In the borrower view, the price and utilisation grid shows cash left after each year’s payment. Pick a cell, then use its inputs"],
  ["Model a ramp-up", "Under year by year, replace any year’s revenue or costs with your own figure. Leave a cell empty to keep the calculated value"],
  ["Set the default", "In the lender view, choose the default year and timing, the resale price per GPU, sale costs and the recovery delay"],
];

const SCHEDULES = [
  ["Bullet", "All principal at maturity. Earlier years pay interest only"],
  ["Equal principal", "The same principal every year, so payments fall as the balance falls"],
  ["Partial and balloon", "Part of the principal spread evenly, the rest (60% by default) due at maturity"],
  ["Flat interest", "Equal principal, with interest on the original loan amount every year"],
  ["Fixed annual payment", "The same total payment every year, with interest on the opening principal"],
];

const STARTER = [
  ["Fleet", "333 NVIDIA H100 80 GB PCIe GPUs at $30,000 each, $9.99 million in total"],
  ["Loan", "$10 million over 5 years at 10% interest, bullet repayment"],
  ["Rental", "700 available hours per GPU a month, 60% paid utilisation, $2.89 per paid GPU-hour"],
  ["Running costs", "18% of rental revenue"],
  ["Collateral", "$7,608.70 resale per GPU, 8% sale costs"],
  ["Default", "Year 2, after that year’s payment, with 6 months to recover"],
];

// Same figures as apps/lab/lib/gpus.ts: keep the two in step. Checked against each source on 29 December 2026.
const RUNPOD = ["Runpod", "https://www.runpod.io/gpu-pricing"];
const DIGITALOCEAN = ["DigitalOcean", "https://www.digitalocean.com/pricing/gpu-droplets"];
const GPU_PRICES: { name: string; rent: string; rentSource: string[]; buy: string; buySource: string[] }[] = [
  { name: "NVIDIA B200 180 GB SXM", rent: "$8.99", rentSource: RUNPOD, buy: "$35,706", buySource: ["Chipstar", "https://chipstarai.com/products/nvidia-b200"] },
  { name: "NVIDIA H200 141 GB SXM", rent: "$5.29", rentSource: RUNPOD, buy: "$30,800", buySource: ["GPU World", "https://gpuworld.ai/intl/hardware-part/nvidia-h200-sxm"] },
  { name: "NVIDIA H100 80 GB SXM", rent: "$4.39", rentSource: RUNPOD, buy: "$26,500", buySource: ["MillionMiner", "https://millionminer.com/product/ai-hardware/nvidia-h100-sxm-80gb-ai-and-hpc-gpu"] },
  { name: "NVIDIA H100 80 GB PCIe", rent: "$2.89", rentSource: RUNPOD, buy: "$32,678.32", buySource: ["GPU World", "https://gpuworld.ai/intl/hardware-part/nvidia-h100-pcie-80gb"] },
  { name: "NVIDIA A100 80 GB SXM", rent: "$2.19", rentSource: RUNPOD, buy: "$19,750", buySource: ["GPU World", "https://gpuworld.ai/intl/hardware-part/nvidia-a100-80gb-sxm"] },
  { name: "NVIDIA L40S 48 GB PCIe", rent: "$1.09", rentSource: RUNPOD, buy: "$8,445.99", buySource: ["Chipstar", "https://chipstarai.com/products/nvidia-l40s-48gb"] },
  { name: "AMD Instinct MI300X 192 GB OAM", rent: "$2.59", rentSource: DIGITALOCEAN, buy: "$17,745", buySource: ["All Chip Supply", "https://www.allchipsupply.com/product/amd-instinct-mi300x-192gb"] },
  { name: "AMD Instinct MI325X 256 GB OAM", rent: "$3.80", rentSource: DIGITALOCEAN, buy: "$18,900", buySource: ["All Chip Supply", "https://www.allchipsupply.com/product/amd-instinct-mi325x-256gb"] },
];

function Source({ source: [name, href] }: { source: string[] }) {
  return <a href={href} target="_blank" rel="noreferrer" className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">{name}</a>;
}

const DEFINITIONS = [
  ["Coverage", "Operating cash divided by the year’s payment. Above 1× means the fleet’s cash covers the payment"],
  ["Shortfall", "A year where operating cash is below the payment. The lab shows it but doesn’t treat it as a default"],
  ["Claim at default", "After payment: the principal left. Before payment: the opening principal plus the full year’s interest"],
  ["Recovery delay", "Months between default and the sale proceeds arriving. No interest accrues during the delay"],
  ["Default after the final payment", "Nothing is owed, so there’s no claim and nothing to recover"],
];

/** A grey frame with a title, holding content on a white inset: the same card the lab uses. */
function Frame({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("my-6 rounded-lg border bg-muted/70 p-1", className)}>
      {title && <p className="px-3 pt-1.5 pb-2 text-xs font-medium text-muted-foreground">{title}</p>}
      <div className="overflow-hidden rounded-md border bg-background">{children}</div>
    </div>
  );
}

function Formula({ title, children }: { title: string; children: string }) {
  return (
    <Frame title={title}>
      <pre className="num overflow-x-auto px-4 py-3 font-mono text-[13px] leading-6 whitespace-pre-wrap">{children}</pre>
    </Frame>
  );
}

function Figure({ src, width, height, alt, credit, href, eager }: { src: string; width: number; height: number; alt: string; credit: string; href: string; eager?: boolean }) {
  return (
    <figure className="my-6 rounded-lg border bg-muted/70 p-1">
      {/* Plain img: the page is a static export, so next/image would only add client JS. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={width} height={height} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" className="aspect-[2/1] h-auto w-full rounded-md border bg-muted object-cover" />
      <figcaption className="px-3 pt-2 pb-1 text-xs text-muted-foreground">
        <a href={href} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{credit}</a>
      </figcaption>
    </figure>
  );
}

function Rows({ rows, head }: { rows: string[][]; head?: [string, string] }) {
  return (
    <Table className="text-sm">
      {head && (
        <TableHeader>
          <TableRow className="hover:bg-transparent"><TableHead className="pl-4">{head[0]}</TableHead><TableHead className="pr-4">{head[1]}</TableHead></TableRow>
        </TableHeader>
      )}
      <TableBody>
        {rows.map(([name, detail]) => (
          <TableRow key={name} className="hover:bg-transparent">
            <TableCell className="w-44 pl-4 align-top font-medium whitespace-normal">{name}</TableCell>
            <TableCell className="num pr-4 whitespace-normal text-muted-foreground">{detail}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="mt-12 mb-3 scroll-mt-16 text-xl font-semibold first:mt-0">{children}</h2>;
}

export default function Article() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex h-11 max-w-6xl items-center justify-between gap-3 px-5">
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <li className="font-heading font-semibold text-foreground" translate="no">Compute Credit Lab</li>
              <li aria-hidden="true" className="hidden sm:block"><ChevronRight className="size-3.5" /></li>
              <li aria-current="page" className="hidden sm:block">How the model works</li>
            </ol>
          </nav>
          <a href={LAB_URL} className={buttonVariants({ size: "sm" })}>Open the lab<ArrowUpRight aria-hidden="true" /></a>
        </div>
      </header>

      {/* Article on the left, an "On this page" rail on the right from lg up. */}
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-5 lg:grid-cols-[minmax(0,48rem)_13rem] lg:justify-between">
        <main id="main" className="prose-article min-w-0 pt-10 pb-24">
          <p className="text-sm text-muted-foreground">Methodology, December 2026</p>
          <h1 className="mt-2 text-3xl leading-tight font-semibold md:text-4xl">How Compute Credit Lab models a GPU-backed loan</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            One loan secured by GPUs, seen from both sides. The borrower view tests whether rental income covers each year’s payment. The lender view tests what selling the GPUs would recover if payments stop.
          </p>

          <Figure eager src="/about-gpu.webp" width={1920} height={1080} alt="A hand holding a graphics card against a green background" credit="Image: Analytics India Magazine, “GPU is the new $$$$”" href="https://analyticsindiamag.com/ai-features/gpu-is-the-new-currency" />

          <H2 id="overview">Overview</H2>
          <p>Both views read the same deal inputs, so a change made for the borrower shows up for the lender too. Every number comes from a Python engine that recalculates the deal after each change. The browser only formats what the engine returns.</p>
          <p className="mt-4">The model has three parts: what the fleet earns, what the loan asks for each year, and what the GPUs bring back if the borrower stops paying.</p>

          <H2 id="how-to-use">How to use the lab</H2>
          <Frame>
            <ol className="grid gap-px bg-border sm:grid-cols-2">
              {STEPS.map(([title, detail], index) => (
                <li key={title} className="grid grid-cols-[1.5rem_1fr] content-start gap-x-2 bg-background px-4 py-3">
                  <span className="num pt-px text-sm text-muted-foreground">{index + 1}</span>
                  <span className="grid content-start gap-0.5">
                    <span className="text-sm font-medium">{title}</span>
                    <span className="text-sm text-muted-foreground">{detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Frame>
          <p>Load example deal, at the bottom of the sidebar, resets every scenario to the starter deal. Removing a scenario or loading the example can be undone from the message that appears.</p>

          <H2 id="earn">Earn: operating cash from rental</H2>
          <p>Rental revenue comes from the hours the fleet is available and the share of those hours a customer pays for.</p>
          <Formula title="Rental revenue and operating cash">{"rental revenue = GPUs × hours a month × 12 × paid utilisation × price per paid GPU-hour\noperating cash = rental revenue − running costs"}</Formula>
          <p>Running costs are either a share of rental revenue (18% in the starter deal) or a fixed fleet cost a year. Negative operating cash stays negative. Replacing a single year’s revenue or costs is how a ramp-up or a price drop is modelled.</p>

          <H2 id="pay">Pay: the loan schedule</H2>
          <p>Each year’s payment is the principal due plus interest. Interest is charged on the principal outstanding at the start of the year, except under flat interest.</p>
          <Formula title="Payment and coverage">{"payment = principal due + opening principal × interest rate\ncoverage = operating cash ÷ payment\ncash after payment = operating cash − payment"}</Formula>
          <Frame title="Repayment schedules">
            <Rows rows={SCHEDULES} head={["Schedule", "How principal is repaid"]} />
          </Frame>
          <p>When operating cash falls below a year’s payment, the lab shows the shortfall. It doesn’t treat a shortfall as a default, and it doesn’t assume cash reserves, outside funding or refinancing.</p>

          <Figure src="/about-money.jpg" width={735} height={413} alt="A dollar bill fed through a press that prints binary code" credit="Image: posted to Pinterest by Markus Hoffmann" href="https://www.pinterest.com/pin/629378116722969649/" />

          <H2 id="recover">Recover: what the GPUs bring back</H2>
          <p>The lender view picks a default year and whether the default happens before or after that year’s payment. The claim and the collateral are then compared directly.</p>
          <Formula title="Recovery">{"net sale proceeds = GPUs × resale price per GPU × (1 − sale costs)\nrecovered = the smaller of net sale proceeds and the claim\nuncovered claim = claim − recovered"}</Formula>
          <p>If the proceeds exceed the claim, the difference is shown as proceeds above the claim.</p>

          <H2 id="return">Lender return</H2>
          <p>The annualised return treats the loan as cash flows: the money lent at the start, the payments received before default, and the recovery after the delay.</p>
          <p className="mt-4">Periods are annual. When the recovery lands between two year-ends, the engine splits it across them in proportion to the delay, which reads higher than discounting to the exact date. On the starter deal the gap is about 0.4 points (−32.43% against −32.80%). It grows with early defaults, deep losses and part-year delays: a year 1 default before any payment, with a 6-month delay, shows −59.54% against −62.12%. With no delay, or a delay of whole years, the two agree. For some cash flow patterns the return has no defined value, and the lab shows a dash.</p>

          <Figure src="/about-monitoring.webp" width={750} height={422} alt="A server tower with monitoring overlays" credit="Image: SitePoint, “Adaptive server monitoring vs static thresholds”" href="https://www.sitepoint.com/adaptive-server-monitoring-vs-static-thresholds/" />

          <H2 id="starter-deal">The starter deal</H2>
          <p>The lab opens with a fictional deal. Every value is editable.</p>
          <Frame title="Starter deal">
            <Rows rows={STARTER} />
          </Frame>
          <p>The $2.89 rate is a public on-demand asking price, not achieved revenue. The purchase price, running cost share and resale value are placeholders, not verified transactions. Replace them with evidence from a real deal before reading anything into the results.</p>

          <H2 id="gpu-prices">GPU market estimates</H2>
          <p>Picking a GPU model in the lab fills in its rental price and purchase price. Both stay editable, and Custom keeps your own figures.</p>
          <Frame title="Checked 29 December 2026">
            <Table className="text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">GPU</TableHead>
                  <TableHead className="text-right">Rental per GPU-hour</TableHead>
                  <TableHead className="pr-4 text-right">Purchase per GPU</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {GPU_PRICES.map(({ name, rent, rentSource, buy, buySource }) => (
                  <TableRow key={name} className="hover:bg-transparent">
                    <TableCell className="pl-4 font-medium whitespace-normal">{name}</TableCell>
                    <TableCell className="num text-right"><span className="grid">{rent}<Source source={rentSource} /></span></TableCell>
                    <TableCell className="num pr-4 text-right"><span className="grid">{buy}<Source source={buySource} /></span></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Frame>
          <p>Rental prices are published on-demand rates, not what a fleet actually earns or reserved pricing. Purchase prices are seller asking prices for one GPU, not completed sales. The A100 and both AMD prices are lower confidence: the A100 is a bare module, and the AMD prices were last checked by the seller on 8 October 2026, with a 20-unit minimum for the MI325X. Resale per GPU doesn’t change with the model. It stays at the starter deal’s H100 figure, because no reliable resale prices are published.</p>

          <H2 id="definitions">Definitions</H2>
          <Frame>
            <Rows rows={DEFINITIONS} />
          </Frame>

          <H2 id="limits">What the model leaves out</H2>
          <p>The lab models one upfront loan in annual periods. It excludes:</p>
          <ul className="mt-3 grid list-disc gap-1.5 pl-5">
            <li>Guarantees and collateral other than the GPUs</li>
            <li>Fees, taxes and legal costs</li>
            <li>Interest that accrues after default</li>
            <li>Monthly periods, servicing and legal waterfalls</li>
          </ul>
          <p className="mt-4">It’s a way to reason about a deal, not a credit decision, valuation, underwriting model, loan offer or financial advice.</p>

          <H2 id="sources">Sources</H2>
          <Frame>
            <ul className="divide-y text-sm">
              <li className="grid gap-0.5 px-4 py-3">
                <a className="font-medium underline-offset-2 hover:underline" href="https://www.runpod.io/gpu-models/h100" target="_blank" rel="noreferrer">Runpod H100 GPU model page</a>
                <span className="text-muted-foreground">Public on-demand listing behind the $2.89 per GPU-hour starter rate</span>
              </li>
              <li className="grid gap-0.5 px-4 py-3">
                <a className="font-medium underline-offset-2 hover:underline" href="https://www.sec.gov/Archives/edgar/data/1769628/000176962826000496/ex101ca.htm" target="_blank" rel="noreferrer">CoreWeave credit agreement filed with the SEC</a>
                <span className="text-muted-foreground">Context for a real GPU-backed facility. The lab doesn’t replicate its terms</span>
              </li>
            </ul>
          </Frame>
        </main>

        <aside className="hidden lg:block">
          <div className="sticky top-11 grid max-h-[calc(100svh-2.75rem)] gap-6 overflow-y-auto pt-10 pb-10">
            <Toc groups={CONTENTS} />
          </div>
        </aside>
      </div>
    </>
  );
}
