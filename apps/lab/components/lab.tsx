"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleAlert, SlidersHorizontal } from "lucide-react";
import { toast } from "@ccl/ui/components/sonner";
import { Badge } from "@ccl/ui/components/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@ccl/ui/components/breadcrumb";
import { Button } from "@ccl/ui/components/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@ccl/ui/components/card";
import { Separator } from "@ccl/ui/components/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@ccl/ui/components/sheet";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@ccl/ui/components/sidebar";
import { Skeleton } from "@ccl/ui/components/skeleton";
import { cn } from "@ccl/ui/lib/utils";
import { api } from "@/lib/api";
import { DEFAULT_DEAL } from "@/lib/defaults";
import { pct, usd } from "@/lib/format";
import { fundingGap, needsFleetCost, SCENARIO_COLORS, scenarioName, structureLabel, type Scenario, type Snapshot } from "@/lib/model";
import type { Deal, Workspace } from "@/lib/types";
import { AppSidebar } from "./app-sidebar";
import { ColorSelect } from "./color-select";
import { Heatmap } from "./heatmap";
import { InputsPanel } from "./inputs-panel";
import { Schedule } from "./schedule";
import { KeyFigures, SummaryTable, type Calculated } from "./summary";

// Recharts is the heaviest dependency; load it after the first paint.
const Charts = dynamic(() => import("./charts").then((module) => module.Charts), {
  ssr: false,
  loading: () => <Skeleton className="h-[19rem] w-full" />,
});

type Failure = { deal: Deal; message: string };

const initialScenarios = (): Scenario[] => [{ id: 0, deal: DEFAULT_DEAL, color: SCENARIO_COLORS[0] }];

/** Debounced engine call for one scenario. Renders nothing. */
function Calculator({ scenario, current, attempt, onResult, onFailure }: {
  scenario: Scenario; current: boolean; attempt: number;
  onResult: (id: number, snapshot: Snapshot) => void;
  onFailure: (id: number, failure: Failure) => void;
}) {
  const { id, deal } = scenario;
  useEffect(() => {
    if (current || needsFleetCost(deal)) return;
    let active = true;
    const timer = setTimeout(() => {
      api.calculate({ ...deal, cash_reserve: 0, external_cash_by_year: {} })
        .then((result) => { if (active) onResult(id, { deal, result }); })
        .catch((error: unknown) => {
          if (active) onFailure(id, { deal, message: error instanceof Error ? error.message : "The engine didn’t respond" });
        });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [id, deal, current, attempt, onResult, onFailure]);
  return null;
}

/** A copy of the record without one scenario's entry; the same object when there is none. */
function without<T>(record: Record<number, T>, id: number): Record<number, T> {
  if (!(id in record)) return record;
  const next = { ...record };
  delete next[id];
  return next;
}

/** One framed notice listing every scenario whose loan falls short of the purchase. */
function FundingGap({ items, named }: { items: Calculated[]; named: boolean }) {
  if (!items.length) return null;
  return (
    <div role="alert" className="rounded-lg border bg-muted/70 p-1">
      <p className="flex items-center gap-2 px-3 pt-1.5 pb-2 text-sm font-medium">
        <CircleAlert aria-hidden="true" className="size-4 text-negative" />
        The loan doesn’t cover the purchase
      </p>
      <ul className="divide-y rounded-md border bg-background">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3 text-sm">
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
              {named && (
                <span className="flex shrink-0 items-center gap-2 self-center font-medium">
                  <span aria-hidden="true" className="size-2 rounded-full" style={{ background: item.color }} />
                  {scenarioName(item.id)}
                </span>
              )}
              <span className="num text-muted-foreground">
                {usd(item.deal.loan_amount)} loan against {usd(item.result.purchase_cost + (item.deal.upfront_cost ?? 0))} of fleet and upfront costs
              </span>
            </span>
            <span className="num shrink-0 font-medium text-negative">{usd(-fundingGap(item))} short</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Lab() {
  const [mode, setMode] = useState<Workspace>("borrower");
  const [scenarios, setScenarios] = useState<Scenario[]>(initialScenarios);
  const [selectedId, setSelectedId] = useState(0);
  const [snapshots, setSnapshots] = useState<Record<number, Snapshot>>({});
  const [failures, setFailures] = useState<Record<number, Failure>>({});
  const [attempt, setAttempt] = useState(0);
  const nextId = useRef(1);

  useEffect(() => {
    const sync = () => setMode(window.location.hash === "#lender" ? "lender" : "borrower");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const onResult = useCallback((id: number, snapshot: Snapshot) => {
    setSnapshots((previous) => ({ ...previous, [id]: snapshot }));
    // A fresh result clears any earlier failure for this scenario, including after Retry.
    setFailures((previous) => without(previous, id));
  }, []);
  const onFailure = useCallback((id: number, failure: Failure) => {
    setFailures((previous) => ({ ...previous, [id]: failure }));
  }, []);

  const selected = scenarios.find(({ id }) => id === selectedId) ?? scenarios[0];
  const updateDeal = (id: number, deal: Deal) =>
    setScenarios((previous) => previous.map((item) => (item.id === id ? { ...item, deal } : item)));
  const setColor = (id: number, color: string) =>
    setScenarios((previous) => previous.map((item) => (item.id === id ? { ...item, color } : item)));

  const restore = (previous: Scenario[], previousSelected: number) => () => {
    setScenarios(previous);
    setSelectedId(previousSelected);
  };

  const addScenario = () => {
    const id = nextId.current++;
    setScenarios((previous) => [...previous, { id, deal: { ...selected.deal }, color: SCENARIO_COLORS[id % SCENARIO_COLORS.length] }]);
    setSelectedId(id);
  };
  const removeScenario = (id: number) => {
    const before = scenarios;
    setScenarios(before.filter((item) => item.id !== id));
    if (selectedId === id) setSelectedId(0);
    toast(`${scenarioName(id)} removed`, { action: { label: "Undo", onClick: restore(before, selectedId) } });
  };
  const loadExample = () => {
    const before = scenarios;
    setScenarios(initialScenarios());
    setSelectedId(0);
    toast("Example deal loaded", { action: { label: "Undo", onClick: restore(before, selectedId) } });
  };

  const calculated: Calculated[] = scenarios.flatMap(({ id, color }) => (snapshots[id] ? [{ id, color, ...snapshots[id] }] : []));
  const selectedSnapshot = calculated.find(({ id }) => id === selected.id);
  const pending = (scenario: Scenario) => snapshots[scenario.id]?.deal !== scenario.deal;
  const selectedFailure = failures[selected.id]?.deal === selected.deal ? failures[selected.id] : undefined;
  const comparing = calculated.length > 1;
  const { deal } = selected;

  // Only say something when the numbers on screen aren't current.
  const status = needsFleetCost(deal) ? <Badge variant="outline">Needs a fleet cost</Badge>
    : selectedFailure ? <Badge variant="negative" className="max-w-64 truncate" title={selectedFailure.message}>Engine error</Badge>
    : pending(selected) ? <Badge variant="secondary">Updating…</Badge>
    : null;

  const panel = (
    <>
      <div data-panel-head className="flex h-11 shrink-0 items-center justify-between gap-2 border-b pr-3 pl-5">
        <h2 className="text-sm font-semibold">Inputs</h2>
        <ColorSelect value={selected.color} scenario={scenarioName(selected.id)} onChange={(color) => setColor(selected.id, color)} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <InputsPanel deal={deal} mode={mode} result={selectedSnapshot?.result} update={(next) => updateDeal(selected.id, next)} />
      </div>
    </>
  );

  return (
    <SidebarProvider>
      {scenarios.map((scenario) => (
        <Calculator key={scenario.id} scenario={scenario} current={!pending(scenario)} attempt={attempt}
          onResult={onResult} onFailure={onFailure} />
      ))}
      <AppSidebar mode={mode} scenarios={scenarios} selectedId={selected.id} onSelect={setSelectedId}
        onAdd={addScenario} onRemove={removeScenario} onLoadExample={loadExample} />

      {/* App shell: a fixed header, then results and inputs scrolling independently, like an inspector. */}
      <SidebarInset className="h-svh min-w-0 overflow-clip md:h-[calc(100svh-1rem)] md:border">
        <header className="shrink-0 border-b">
          <div className="flex h-11 w-full items-center gap-2 px-3 md:px-4">
            <SidebarTrigger className="-ml-1 size-7" />
            <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap">
                <BreadcrumbItem>{mode === "borrower" ? "Borrower view" : "Lender view"}</BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{scenarioName(selected.id)}</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <div role="status" className="ml-auto flex items-center gap-2">
              {status}
              {selectedFailure && <Button size="sm" variant="outline" onClick={() => {
                setFailures((previous) => without(previous, selected.id));
                setAttempt((value) => value + 1);
              }}>Retry</Button>}
            </div>
            <Sheet>
              <SheetTrigger asChild>
                <Button size="sm" variant="outline" className="xl:hidden"><SlidersHorizontal aria-hidden="true" />Inputs</Button>
              </SheetTrigger>
              <SheetContent className="w-full gap-0 sm:max-w-sm [&_[data-panel-head]]:pr-12">
                <SheetHeader className="sr-only">
                  <SheetTitle>Inputs</SheetTitle>
                  <SheetDescription>Edit {scenarioName(selected.id)}</SheetDescription>
                </SheetHeader>
                {panel}
              </SheetContent>
            </Sheet>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
        <div id="main" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto outline-none">
          <div className="@container/results mx-auto grid w-full max-w-[1200px] min-w-0 grid-cols-1 gap-4 px-4 pt-6 pb-16 md:px-6">
            <div className="grid gap-1 pb-1">
              <h1 className="flex items-center gap-2 text-lg font-semibold">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ background: selected.color }} />
                {scenarioName(selected.id)}
              </h1>
              <p className="num text-sm text-muted-foreground">
                {usd(deal.loan_amount)} at {pct(deal.annual_interest_rate)} over {deal.term_years} years, {structureLabel(deal.structure).toLowerCase()} repayment, {deal.gpu_count.toLocaleString("en-US")} GPUs
              </p>
            </div>

            {selectedSnapshot ? <KeyFigures snapshot={selectedSnapshot} mode={mode} /> : <FiguresSkeleton />}

            <FundingGap items={calculated.filter((item) => fundingGap(item) < 0)} named={comparing} />

            {calculated.length > 0 && (
              <>
                <div className={cn("grid min-w-0 grid-cols-1 gap-4", !comparing && "@3xl/results:grid-cols-[minmax(0,1fr)_24rem]")}>
                  <Panel title="Over the term"><Charts scenarios={calculated} /></Panel>
                  <Panel title="Summary" flush
                    footer={mode === "lender" ? "Recovery assumes earlier payments were made. A shortfall alone doesn’t trigger default" : undefined}>
                    <SummaryTable scenarios={calculated} mode={mode} />
                  </Panel>
                </div>
                {mode === "borrower" && selectedSnapshot && (
                  <Panel title="Rental price and utilisation" note="Cash left after the year’s loan payment">
                    <Heatmap scenario={selectedSnapshot} disabled={pending(selected)} onApply={(next) => updateDeal(selected.id, next)} />
                  </Panel>
                )}
                {selectedSnapshot && (
                  <Panel title="Annual schedule" note="Pick a year to see its formulas under ?" flush>
                    <Schedule scenario={selectedSnapshot} />
                  </Panel>
                )}
              </>
            )}
          </div>
        </div>

        <aside aria-label="Inputs" className="hidden w-80 shrink-0 flex-col border-l bg-background xl:flex">
          {panel}
        </aside>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** A titled card. flush lets tables run to the card's edges. */
function Panel({ title, note, footer, action, flush, className, children }: {
  title: string; note?: string; footer?: string; action?: React.ReactNode; flush?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <Card className={cn("min-w-0 gap-0 bg-muted/70 p-1", className)}>
      <CardHeader className="gap-1 px-3 py-2.5">
        <CardTitle><h2>{title}</h2></CardTitle>
        {note && <CardDescription>{note}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className={cn("flex min-w-0 flex-1 flex-col overflow-hidden rounded-md border bg-background", flush ? "px-0 [&>[data-slot=table-container]]:flex-1 [&_table]:h-full [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4" : "p-4")}>{children}</CardContent>
      {footer && <p className="px-3 pt-2 pb-1 text-xs text-muted-foreground">{footer}</p>}
    </Card>
  );
}

function FiguresSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 @2xl/results:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-[6.5rem] rounded-lg" />)}
    </div>
  );
}
