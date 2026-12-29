"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@ccl/ui/components/popover";

/** Small "how is this calculated" trigger. Click or tap to open, so it works on touch. */
export function Formula({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`How ${label.toLowerCase()} is calculated`}
        className="inline-grid size-4 shrink-0 place-items-center rounded-full font-mono text-[10px] leading-none text-muted-foreground ring-1 ring-border transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        ?
      </PopoverTrigger>
      <PopoverContent className="num w-auto max-w-80 p-3 font-mono text-xs leading-relaxed" collisionPadding={12}>
        {children}
      </PopoverContent>
    </Popover>
  );
}
