"use client";

import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@ccl/ui/components/chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@ccl/ui/components/tabs";
import { compact, usd } from "@/lib/format";
import { scenarioName, tint } from "@/lib/model";
import type { Calculated } from "./summary";

const DASHES = [undefined, "6 4", "2 3", "10 3 2 3"];

function axes(domain: [number, number | "auto"], groupOf?: (key: string) => string | undefined) {
  return [
    <CartesianGrid key="grid" vertical={false} />,
    <XAxis key="x" dataKey="year" tickFormatter={(year) => `Y${year}`} axisLine={false} tickLine={false} tickMargin={8} minTickGap={8} />,
    <YAxis key="y" width={56} domain={domain} tickFormatter={compact} axisLine={false} tickLine={false} />,
    <ChartTooltip key="tip" cursor={false} content={<ChartTooltipContent valueFormatter={usd} groupOf={groupOf} hideZero labelFormatter={(_, payload) => `Year ${payload?.[0]?.payload?.year ?? ""}`} />} />,
  ];
}

export function Charts({ scenarios }: { scenarios: Calculated[] }) {
  const [hidden, setHidden] = useState<number[]>([]);
  const shown = scenarios.filter(({ id }) => !hidden.includes(id));
  const visible = shown.length ? shown : scenarios.slice(0, 1);
  const gross = visible.filter(({ deal }) => deal.cash_entry_mode !== "net");
  const years = Math.max(...visible.map(({ result }) => result.rows.length));

  const data = Array.from({ length: years }, (_, index) => {
    const values: Record<string, number> = { year: index + 1 };
    for (const { id, deal, result } of visible) {
      const row = result.rows[index];
      if (!row) continue;
      values[`cash${id}`] = row.cash_available;
      values[`principal${id}`] = row.principal;
      values[`interest${id}`] = row.interest;
      values[`balance${id}`] = row.closing_balance;
      if (deal.cash_entry_mode !== "net") values[`revenue${id}`] = row.cash_inflow;
    }
    return values;
  });

  const groupOf = scenarios.length > 1 ? (key: string) => scenarioName(Number(key.replace(/\D/g, ""))) : undefined;
  const config: ChartConfig = Object.fromEntries(visible.flatMap(({ id, color }) => [
    [`cash${id}`, { label: "Operating cash", color }],
    [`principal${id}`, { label: "Principal due", color: tint(color, 0.6) }],
    [`interest${id}`, { label: "Interest due", color: tint(color, 0.35) }],
    [`revenue${id}`, { label: "Rental revenue", color }],
    [`balance${id}`, { label: "Principal left", color }],
  ]));
  const cashMin = Math.min(0, ...visible.flatMap(({ result }) => result.rows.map((row) => row.cash_available)));

  return (
    <Tabs defaultValue="cash" className="h-full gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList variant="line" className="max-w-full overflow-x-auto">
          <TabsTrigger value="cash">Cash and payment</TabsTrigger>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="balance">Principal left</TabsTrigger>
        </TabsList>
        {scenarios.length > 1 && (
          <div className="flex flex-wrap gap-1" role="group" aria-label="Scenarios in charts">
            {scenarios.map(({ id, color }) => {
              const on = visible.some((item) => item.id === id);
              return (
                <button key={id} type="button" aria-pressed={on}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-pressed:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() => {
                    if (on && visible.length === 1) return;
                    setHidden(on ? [...hidden, id] : hidden.filter((item) => item !== id));
                  }}>
                  <span aria-hidden="true" className="size-2 rounded-full" style={{ background: on ? color : "transparent", boxShadow: `inset 0 0 0 1.5px ${color}` }} />
                  {scenarioName(id)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <TabsContent value="cash" className="flex flex-col gap-3">
        <div className="relative min-h-64 flex-1"><ChartContainer config={config} className="absolute inset-0 aspect-auto h-full w-full">
          <BarChart data={data} accessibilityLayer margin={{ left: 0, right: 8, top: 8 }}>
            {axes([cashMin * 1.05, "auto"], groupOf)}
            <ReferenceLine y={0} stroke="var(--border)" />
            {visible.flatMap(({ id }) => [
              <Bar key={`cash${id}`} dataKey={`cash${id}`} stackId={`cash${id}`} fill={`var(--color-cash${id})`} radius={2} maxBarSize={36} isAnimationActive={false} />,
              <Bar key={`principal${id}`} dataKey={`principal${id}`} stackId={`pay${id}`} fill={`var(--color-principal${id})`} maxBarSize={36} isAnimationActive={false} />,
              <Bar key={`interest${id}`} dataKey={`interest${id}`} stackId={`pay${id}`} fill={`var(--color-interest${id})`} radius={[2, 2, 0, 0]} maxBarSize={36} isAnimationActive={false} />,
            ])}
          </BarChart>
        </ChartContainer></div>
        <Legend colors={visible.map(({ color }) => color)} />
      </TabsContent>

      <TabsContent value="revenue" className="flex flex-col">
        {gross.length > 0 ? (
          <div className="relative min-h-64 flex-1"><ChartContainer config={config} className="absolute inset-0 aspect-auto h-full w-full">
            <LineChart data={data} accessibilityLayer margin={{ left: 0, right: 8, top: 8 }}>
              {axes([0, "auto"], groupOf)}
              {gross.map(({ id, result }) => (
                <Line key={id} dataKey={`revenue${id}`} stroke={`var(--color-revenue${id})`} strokeWidth={2}
                  strokeDasharray={DASHES[id % DASHES.length]} dot={result.rows.length === 1} isAnimationActive={false} />
              ))}
            </LineChart>
          </ChartContainer></div>
        ) : <p className="py-16 text-center text-sm text-muted-foreground">Rental revenue isn’t available for net cash inputs</p>}
      </TabsContent>

      <TabsContent value="balance" className="flex flex-col">
        <div className="relative min-h-64 flex-1"><ChartContainer config={config} className="absolute inset-0 aspect-auto h-full w-full">
          <AreaChart data={data} accessibilityLayer margin={{ left: 0, right: 8, top: 8 }}>
            {axes([0, "auto"], groupOf)}
            {visible.map(({ id, result }) => (
              <Area key={id} dataKey={`balance${id}`} stroke={`var(--color-balance${id})`} fill={`var(--color-balance${id})`} fillOpacity={0.06}
                strokeWidth={2} strokeDasharray={DASHES[id % DASHES.length]} dot={result.rows.length === 1} isAnimationActive={false} />
            ))}
          </AreaChart>
        </ChartContainer></div>
      </TabsContent>
    </Tabs>
  );
}

/** One entry per series type, with a swatch for each visible scenario. */
function Legend({ colors }: { colors: string[] }) {
  const items: [string, number][] = [["Operating cash", 0], ["Interest due", 0.35], ["Principal due", 0.6]];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
      {items.map(([label, amount]) => (
        <li key={label} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="flex gap-0.5">
            {colors.map((color, index) => <span key={index} className="size-2.5 rounded-[3px]" style={{ background: tint(color, amount) }} />)}
          </span>
          {label}
        </li>
      ))}
    </ul>
  );
}