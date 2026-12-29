"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@ccl/ui/components/table";
import { cn } from "@ccl/ui/lib/utils";
import { usd } from "@/lib/format";
import { SCHEDULE_COLUMNS, scheduleFormulas } from "@/lib/model";
import { Formula } from "./formula";
import type { Calculated } from "./summary";

/**
 * Year-by-year schedule laid out like a financial statement: line items down the side, years across.
 * Pick a year in the header to see its formulas under each line item's ?.
 */
export function Schedule({ scenario }: { scenario: Calculated }) {
  const { deal, result } = scenario;
  const [year, setYear] = useState(1);
  const row = result.rows[Math.min(year, result.rows.length) - 1];
  const notes = scheduleFormulas(deal, row);
  const lines = deal.cash_entry_mode === "net"
    // In net mode the engine uses net cash only for years with an entry; other years stay gross.
    ? [{ ...SCHEDULE_COLUMNS[0], label: "Revenue or net cash entered" }, ...SCHEDULE_COLUMNS.slice(1)]
    : SCHEDULE_COLUMNS;

  return (
    <Table className="num">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="sticky left-0 z-[1] min-w-44 bg-background"><span className="sr-only">Line item</span></TableHead>
          {result.rows.map((item) => {
            const active = item.year === row.year;
            return (
              <TableHead key={item.year} className="p-0 text-right">
                <button type="button" aria-pressed={active} onClick={() => setYear(item.year)}
                  className={cn("h-full w-full border-b-2 px-2 text-right focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
                  Year {item.year}
                </button>
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {lines.map((line, index) => (
          <TableRow key={line.key} className="hover:bg-transparent">
            <TableCell className="sticky left-0 z-[1] bg-background text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                {line.label}
                <Formula label={line.label}>
                  <span className="mb-1 block font-sans text-muted-foreground">Year {row.year}</span>
                  {notes[index]}
                </Formula>
              </span>
            </TableCell>
            {result.rows.map((item) => {
              const value = line.value(item);
              return (
                <TableCell key={item.year} className={cn("text-right", value < 0 && "text-negative", item.year === row.year && "bg-muted/50")}>
                  {usd(value)}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
