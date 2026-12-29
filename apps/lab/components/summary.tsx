"use client";

import { Card, CardContent } from "@ccl/ui/components/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@ccl/ui/components/table";
import { cn } from "@ccl/ui/lib/utils";
import { pct, usd } from "@/lib/format";
import { BORROWER_METRICS, LENDER_METRICS, scenarioName, structureLabel, type Metric, type Snapshot } from "@/lib/model";
import type { Workspace } from "@/lib/types";
import { Formula } from "./formula";

export type Calculated = Snapshot & { id: number; color: string };

function show(metric: Metric, snapshot: Snapshot) {
  const value = metric.value(snapshot);
  if (value === null) return "–";
  if (typeof value === "string") return value;
  return metric.format === "pct" ? pct(value) : usd(value);
}

/** The four numbers that answer the view's question for the selected scenario. */
type Figure = { label: string; value: string; note: string; tone?: "positive" | "negative" };

function figures({ deal, result }: Snapshot, mode: Workspace): Figure[] {
  const first = result.rows[0];
  const payment = first?.payment ?? 0;
  const cash = first?.cash_available ?? 0;
  const after = first ? cash - payment : 0;
  const claim = result.total_claim_at_default;
  const share = (part: number) => (claim > 0 ? `${pct(part / claim)} of the claim` : "No claim outstanding");
  if (mode === "borrower") {
    return [
      { label: "Year 1 payment", value: usd(payment), note: `${structureLabel(deal.structure)} schedule` },
      after < 0
        ? { label: "Year 1 shortfall", value: usd(-after), note: Math.abs(cash) < 0.5 ? "No operating cash this year" : cash > 0 ? `Cash covers ${pct(cash / payment)} of the payment` : "Operating cash is negative this year", tone: "negative" }
        : { label: "Year 1 cash after payment", value: usd(after), note: payment > 0 ? `Covers the payment ${(first.cash_available / payment).toFixed(1)}×` : "No payment due", tone: "positive" },
      { label: "Total interest", value: usd(result.scheduled_total_interest), note: `${pct(deal.annual_interest_rate)} a year over ${deal.term_years} years` },
      { label: "Final payment", value: usd(result.maturity_payment), note: `Due at the end of year ${deal.term_years}` },
    ];
  }
  const irr = result.lender_irr_annualized;
  return [
    { label: "Claim at default", value: usd(claim), note: `Default in year ${deal.default_year}, ${deal.default_after_payment ? "after" : "before"} payment` },
    { label: "Recovered", value: usd(result.net_recovery), note: share(result.net_recovery) },
    { label: "Uncovered claim", value: usd(result.unsecured_claim), note: share(result.unsecured_claim), tone: result.unsecured_claim > 0 ? "negative" : "positive" },
    { label: "Lender return", value: irr === null ? "–" : pct(irr), note: "Annualised, including recovery", tone: irr !== null && irr < 0 ? "negative" : undefined },
  ];
}

/** The four numbers that answer the view's question for the selected scenario. */
export function KeyFigures({ snapshot, mode }: { snapshot: Snapshot; mode: Workspace }) {
  return (
    <dl className="grid grid-cols-2 gap-3 @2xl/results:grid-cols-4">
      {figures(snapshot, mode).map(({ label, value, note, tone }) => (
        <Card key={label} className="gap-0 bg-muted/70 p-1">
          <CardContent className="grid flex-1 content-start gap-1 rounded-md border bg-background px-3.5 py-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className={cn("num font-heading text-lg font-semibold @md/results:text-2xl tracking-tight", tone === "negative" && "text-negative")}>{value}</dd>
          </CardContent>
          <dd className={cn("px-2.5 pt-1.5 pb-0.5 text-xs text-muted-foreground", tone === "positive" && "text-positive")}>{note}</dd>
        </Card>
      ))}
    </dl>
  );
}

/** Every metric for the view, one column per scenario. */
export function SummaryTable({ scenarios, mode }: { scenarios: Calculated[]; mode: Workspace }) {
  const metrics = mode === "borrower" ? BORROWER_METRICS : LENDER_METRICS;
  const comparing = scenarios.length > 1;
  return (
    <Table className="num">
      {comparing && (
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-1/3"><span className="sr-only">Metric</span></TableHead>
            {scenarios.map(({ id, color }) => (
              <TableHead key={id} className="text-right">
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />{scenarioName(id)}</span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
      )}
      <TableBody>
        {metrics.map((metric) => (
          <TableRow key={metric.label} className="hover:bg-transparent">
            <TableCell className="text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                {metric.label}
                {metric.formula && (
                  <Formula label={metric.label}>
                    <span className="grid gap-1.5">
                      {scenarios.map((snapshot) => (
                        <span key={snapshot.id}>{comparing && <strong className="font-medium">{scenarioName(snapshot.id)}: </strong>}{metric.formula!(snapshot)}</span>
                      ))}
                    </span>
                  </Formula>
                )}
              </span>
            </TableCell>
            {scenarios.map((snapshot) => (
              <TableCell key={snapshot.id} className={cn("text-right", metric.adverse?.(snapshot) && "text-negative")}>{show(metric, snapshot)}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
