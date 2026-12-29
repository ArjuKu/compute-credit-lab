"use client";

import { ChevronRight, RotateCcw } from "lucide-react";
import { Button } from "@ccl/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@ccl/ui/components/collapsible";
import { ToggleGroup, ToggleGroupItem } from "@ccl/ui/components/toggle-group";
import { STRUCTURES } from "@/lib/defaults";
import { usd } from "@/lib/format";
import { findGpu, GPUS } from "@/lib/gpus";
import type { DealResult, Deal, Workspace } from "@/lib/types";
import { ChoiceField, NumberField } from "./number-field";

const SEGMENT = "h-7 flex-1 rounded-[5px] text-muted-foreground hover:bg-transparent data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs";


function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-3 border-t px-5 py-5 first:border-t-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** A read-only figure the engine worked out from the fields above it. */
function Derived({ label, value }: { label: string; value?: string }) {
  return (
    <p className="col-span-full flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
      {label}<span className="num font-medium text-foreground">{value ?? "–"}</span>
    </p>
  );
}

export function InputsPanel({ deal, update, mode, result }: {
  deal: Deal;
  update: (deal: Deal) => void;
  mode: Workspace;
  result?: DealResult;
}) {
  const set = <K extends keyof Deal>(key: K, value: Deal[K]) => update({ ...deal, [key]: value });
  const costUnit = deal.running_cost_unit ?? "annual_usd";

  return (
    <div className="grid grid-cols-1">
      <Section title="Loan">
        <div className="grid grid-cols-2 gap-3">
          <NumberField className="col-span-2" label="Amount" prefix="$" value={deal.loan_amount} min={0.01} onChange={(v) => set("loan_amount", v)} />
          <NumberField label="Interest" suffix="%" value={deal.annual_interest_rate * 100} max={100} display="decimal" onChange={(v) => set("annual_interest_rate", v / 100)} />
          <NumberField label="Term" suffix="yrs" value={deal.term_years} min={1} max={15} integer onChange={(v) => update({
            ...deal, term_years: v, default_year: Math.min(v, deal.default_year),
            year_overrides: deal.year_overrides.filter((row) => row.year <= v),
          })} />
          {deal.structure === "partial_balloon" && deal.term_years > 1 && (
            <NumberField label="Balloon" suffix="%" display="decimal" min={0.01} max={100}
              value={(deal.balloon_principal == null ? deal.balloon_principal_fraction : deal.balloon_principal / deal.loan_amount) * 100}
              onChange={(v) => update({ ...deal, balloon_principal: null, balloon_principal_fraction: v / 100 })} />
          )}
          <ChoiceField className="col-span-2" label="Repayment schedule" value={deal.structure} options={STRUCTURES}
            onChange={(value) => set("structure", value)} />
        </div>
      </Section>

      <Section title="GPUs and rental">
        <div className="grid grid-cols-2 gap-3">
          <ChoiceField className="col-span-2" label="GPU model" value={deal.gpu_model}
            options={[
              ...GPUS.map(({ name, group }) => ({ value: name, label: name, group })),
              // A saved model name that is no longer in the catalog stays selectable.
              ...(findGpu(deal.gpu_model) ? [] : [{ value: deal.gpu_model, label: deal.gpu_model, group: "Other" }]),
            ]}
            onChange={(name) => {
              // One update: the model and its market defaults. Custom or a model without data keeps the current figures.
              const gpu = findGpu(name);
              update({
                ...deal,
                gpu_model: name,
                realized_price_per_gpu_hour: gpu?.rental?.usd ?? deal.realized_price_per_gpu_hour,
                purchase_price_per_gpu: gpu?.purchase?.usd ?? deal.purchase_price_per_gpu,
              });
            }} />
          <NumberField label="GPU count" value={deal.gpu_count} min={1} max={1e7} integer onChange={(v) => set("gpu_count", v)} />
          <NumberField label="Price per GPU" prefix="$" value={deal.purchase_price_per_gpu} min={0.01} max={1e7} onChange={(v) => set("purchase_price_per_gpu", v)} />
          <NumberField label="Hours per GPU a month" value={deal.available_hours_per_month} max={744} display="decimal" onChange={(v) => set("available_hours_per_month", v)} />
          <NumberField label="Paid utilisation" suffix="%" value={deal.paid_utilization * 100} max={100} display="decimal" onChange={(v) => set("paid_utilization", v / 100)} />
          <NumberField className="col-span-2" label="Price per paid GPU-hour" prefix="$" value={deal.realized_price_per_gpu_hour} max={1e5} display="cents" onChange={(v) => set("realized_price_per_gpu_hour", v)} />
          <Derived label="Fleet cost" value={usd(deal.gpu_count * deal.purchase_price_per_gpu)} />
          {deal.cash_entry_mode !== "net" && <Derived label="Year 1 rental revenue" value={result?.rows[0] ? usd(result.rows[0].cash_inflow) : undefined} />}
        </div>
      </Section>

      <Section title="Running costs">
        <div className="grid gap-3">
          <ToggleGroup type="single" size="sm" value={costUnit} aria-label="Running costs unit" className="w-full rounded-md bg-muted p-0.5"
            onValueChange={(value) => {
              if (!value) return;
              const unit = value as Deal["running_cost_unit"];
              update({ ...deal, running_cost_unit: unit, running_cost_amount: unit === "percent" ? 18 : undefined });
            }}>
            <ToggleGroupItem value="percent" className={SEGMENT}>% of revenue</ToggleGroupItem>
            <ToggleGroupItem value="annual_usd" className={SEGMENT}>$ a year</ToggleGroupItem>
          </ToggleGroup>
          <NumberField key={costUnit} label={costUnit === "percent" ? "Share of revenue" : "Fleet cost a year"} suffix={costUnit === "percent" ? "%" : undefined} prefix={costUnit === "percent" ? undefined : "$"}
            value={deal.running_cost_amount} max={costUnit === "percent" ? 100 : 1e12} display={costUnit === "percent" ? "decimal" : "whole"}
            placeholder={costUnit === "annual_usd" ? "e.g. 900,000…" : undefined}
            onChange={(v) => set("running_cost_amount", v)} />
          <Derived label="Year 1 running costs" value={result?.rows[0] ? usd(result.rows[0].running_costs) : undefined} />
        </div>
      </Section>

      {mode === "lender" && (
        <Section title="Default and recovery">
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Default year" value={deal.default_year} min={1} max={deal.term_years} integer onChange={(v) => set("default_year", v)} />
            <ChoiceField label="Timing" value={String(deal.default_after_payment) as "true" | "false"}
              options={[{ value: "true", label: "After payment" }, { value: "false", label: "Before payment" }]}
              onChange={(value) => set("default_after_payment", value === "true")} />
            <NumberField label="Resale per GPU" prefix="$" value={deal.collateral_resale_per_gpu} max={1e7} onChange={(v) => set("collateral_resale_per_gpu", v)} />
            <NumberField label="Sale costs" suffix="%" value={deal.sale_cost_percent * 100} max={100} display="decimal" onChange={(v) => set("sale_cost_percent", v / 100)} />
            <NumberField label="Recovery delay" suffix="mo" value={deal.recovery_months} max={120} integer onChange={(v) => set("recovery_months", v)} />
          </div>
        </Section>
      )}

      <YearByYear deal={deal} update={update} result={result} />
    </div>
  );
}

function YearByYear({ deal, update, result }: { deal: Deal; update: (deal: Deal) => void; result?: DealResult }) {
  const net = deal.cash_entry_mode === "net";
  const edited = deal.year_overrides.length;
  const setYear = (year: number, field?: "net_cash" | "gross_inflow" | "running_costs", value?: number) => {
    const others = deal.year_overrides.filter((entry) => entry.year !== year);
    const row = { ...deal.year_overrides.find((entry) => entry.year === year), year };
    if (field) row[field] = value;
    const kept = Object.entries(row).some(([key, amount]) => key !== "year" && amount != null);
    update({ ...deal, year_overrides: field && kept ? [...others, row] : others });
  };

  return (
    <Collapsible defaultOpen={edited > 0} className="group/years grid gap-3 border-t px-5 py-4">
      <CollapsibleTrigger className="flex items-center gap-1.5 text-left text-sm font-semibold font-heading tracking-tight rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-150 group-data-[state=open]/years:rotate-90" />
        Year by year
        {edited > 0 && <span className="text-xs font-normal text-muted-foreground font-sans">{edited} edited</span>}
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-3">
        <p className="text-xs text-muted-foreground">Leave a cell empty to use the inputs above.</p>
        <NumberField label="Other upfront costs" prefix="$" value={deal.upfront_cost ?? 0}
          onCommit={(value) => update({ ...deal, upfront_cost: value ?? 0 })} />
        <div className="grid gap-2">
          <div className="grid grid-cols-[2.5rem_1fr_1fr_1.75rem] gap-2 text-xs text-muted-foreground">
            <span>Year</span><span>{net ? "Net cash" : "Revenue"}</span>{!net ? <span>Costs</span> : <span />}<span />
          </div>
          {Array.from({ length: deal.term_years }, (_, index) => {
            const year = index + 1;
            const own = deal.year_overrides.find((row) => row.year === year);
            const row = result?.rows[index];
            const revenueField = net ? "net_cash" : "gross_inflow";
            return (
              <div key={year} className="grid grid-cols-[2.5rem_1fr_1fr_1.75rem] items-center gap-2">
                <span className="num text-sm">{year}</span>
                <NumberField hideLabel label={`Year ${year} ${net ? "net cash" : "revenue"}`} value={own?.[revenueField]}
                  placeholder={row ? usd(net ? row.cash_available : row.cash_inflow) : undefined}
                  onCommit={(value) => setYear(year, revenueField, value)} />
                {!net ? <NumberField hideLabel label={`Year ${year} running costs`} value={own?.running_costs}
                  placeholder={row ? usd(row.running_costs) : undefined}
                  onCommit={(value) => setYear(year, "running_costs", value)} /> : <span />}
                {own ? (
                  <Button variant="ghost" size="icon" className="size-7" aria-label={`Reset year ${year}`} onClick={() => setYear(year)}>
                    <RotateCcw aria-hidden="true" className="size-3.5" />
                  </Button>
                ) : <span />}
              </div>
            );
          })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
