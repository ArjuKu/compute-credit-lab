"use client";

import { Check } from "lucide-react";
import { Button } from "@ccl/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@ccl/ui/components/popover";
import { SCENARIO_COLORS } from "@/lib/model";

const NAMES = ["Black", "Blue", "Orange", "Purple", "Teal", "Pink", "Green"];

/** Chart color for a scenario, from a short preset palette. */
export function ColorSelect({ value, scenario, onChange }: { value: string; scenario: string; onChange: (color: string) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs text-muted-foreground" aria-label={`${scenario} chart color`}>
          <span aria-hidden="true" className="size-3 rounded-full" style={{ background: value }} />Color
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-2">
        <div role="group" aria-label={`${scenario} chart color`} className="flex gap-1.5">
          {SCENARIO_COLORS.map((color, index) => (
            <button key={color} type="button" aria-pressed={color === value} aria-label={NAMES[index] ?? color}
              onClick={() => onChange(color)}
              className="flex size-6 items-center justify-center rounded-full text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              style={{ background: color }}>
              {color === value && <Check aria-hidden="true" className="size-3.5" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
