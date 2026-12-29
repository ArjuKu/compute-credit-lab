"use client";

import { useState } from "react";
import { Button } from "@ccl/ui/components/button";
import { cn } from "@ccl/ui/lib/utils";
import { compact, hourly, pct, usd } from "@/lib/format";
import { cashAt } from "@/lib/model";
import type { Deal } from "@/lib/types";
import type { Calculated } from "./summary";
import { ChoiceField } from "./number-field";

const UTILISATION_STEPS = [0.25, 0.375, 0.5, 0.625, 0.75];
const PRICE_STEPS = [0.5, 0.75, 1, 1.25, 1.5];

type Pick = { price: number; utilization: number; deal: Deal; year: number };

/** Cash after loan payment across rental price and utilisation, for one year of the selected scenario. */
export function Heatmap({ scenario, disabled, onApply }: { scenario: Calculated; disabled: boolean; onApply: (deal: Deal) => void }) {
  const { deal, result } = scenario;
  const [year, setYear] = useState(1);
  const [anchor, setAnchor] = useState<{ deal: Deal; price: number } | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const row = result.rows[Math.min(year, result.rows.length) - 1];
  const selected = pick && pick.deal === deal && pick.year === row.year ? pick : null;
  const override = deal.year_overrides.find((item) => item.year === row.year);
  const locked = override !== undefined && (override.gross_inflow !== undefined || override.running_costs !== undefined ||
    override.paid_utilization !== undefined || override.realized_price_per_gpu_hour !== undefined);
  const net = deal.cash_entry_mode === "net";
  // Always include the current utilisation, so the current inputs are a cell in the grid.
  const UTILISATION = [...new Set([...UTILISATION_STEPS, deal.paid_utilization])].sort((a, b) => a - b);

  // Keep the price axis stable after applying a cell, so the grid doesn't recentre under the cursor.
  const center = anchor && anchor.deal === deal ? anchor.price : deal.realized_price_per_gpu_hour;
  const prices = PRICE_STEPS.map((step) => Math.min(100_000, Number((center * step).toFixed(2))));
  const cell = (price: number, utilization: number) => cashAt(deal, price, utilization) - row.payment;
  const scale = Math.max(1, ...prices.flatMap((price) => UTILISATION.map((u) => Math.abs(cell(price, u)))));
  const current = row.cash_available - row.payment;
  const shown = selected ? cell(selected.price, selected.utilization) : current;

  if (net) {
    return <p className="text-sm text-muted-foreground">The heatmap needs rental revenue and costs. This scenario uses net cash inputs.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="num text-sm">
          {selected ? (
            <>
              <span className="text-muted-foreground">{hourly(selected.price)}/h at {pct(selected.utilization)}: </span>
              <span className={cn("font-medium", shown < 0 ? "text-negative" : "text-positive")}>{shown < 0 ? `${usd(-shown)} short` : `${usd(shown)} left`}</span>
            </>
          ) : <span className="text-muted-foreground">Pick a cell to preview it. The outlined cell is the current inputs</span>}
        </p>
        <ChoiceField label="Year" hideLabel className="w-28" value={String(row.year)}
          options={result.rows.map(({ year }) => ({ value: String(year), label: `Year ${year}` }))}
          onChange={(value) => { setYear(Number(value)); setPick(null); }} />
      </div>

      {locked ? (
        <p className="text-sm text-muted-foreground">Year {row.year} has its own revenue or cost figures. Reset it under year by year to use this grid.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="num w-full min-w-[30rem] table-fixed border-separate border-spacing-1 text-xs" aria-label={`Year ${row.year} cash after loan payment`}>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-[1] w-20 bg-background text-left font-normal text-muted-foreground">Utilisation</th>
                {prices.map((price, index) => <th key={index} scope="col" className="font-normal text-muted-foreground">{hourly(price)}/h</th>)}
              </tr>
            </thead>
            <tbody>
              {UTILISATION.map((utilization) => (
                <tr key={utilization}>
                  <th scope="row" className="sticky left-0 z-[1] bg-background text-left font-normal text-muted-foreground">{pct(utilization)}</th>
                  {prices.map((price, index) => {
                    const value = cell(price, utilization);
                    const strength = 8 + (Math.abs(value) / scale) * 30;
                    const base = Math.abs(price - deal.realized_price_per_gpu_hour) < 0.005 && utilization === deal.paid_utilization;
                    const isPicked = selected?.price === price && selected.utilization === utilization;
                    return (
                      <td key={index} className="p-0">
                        <button type="button" disabled={disabled} aria-pressed={isPicked}
                          aria-label={`${pct(utilization)} at ${hourly(price)} an hour: ${usd(Math.abs(value))} ${value < 0 ? "short" : "left"}${base ? ", current inputs" : ""}`}
                          onClick={() => setPick({ price, utilization, deal, year: row.year })}
                          className={cn(
                            "h-9 w-full rounded-md text-foreground transition-shadow hover:ring-1 hover:ring-foreground/30 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60",
                            base && "ring-2 ring-foreground/70 font-semibold",
                            isPicked && "ring-2 ring-foreground",
                          )}
                          style={{ background: `color-mix(in oklch, var(${value < 0 ? "--negative" : "--positive"}) ${strength}%, transparent)` }}>
                          {value < 0 ? "−" : "+"}{compact(Math.abs(value))}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && !locked && (
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={disabled} onClick={() => {
            const next = { ...deal, realized_price_per_gpu_hour: selected.price, paid_utilization: selected.utilization };
            setAnchor({ deal: next, price: center });
            onApply(next);
            setPick(null);
          }}>Use these inputs</Button>
          <Button size="sm" variant="ghost" onClick={() => setPick(null)}>Clear</Button>
        </div>
      )}
    </div>
  );
}
