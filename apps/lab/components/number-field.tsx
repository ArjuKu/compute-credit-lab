"use client";

import { useId, useState } from "react";
import { Input } from "@ccl/ui/components/input";
import { Label } from "@ccl/ui/components/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@ccl/ui/components/select";
import { cn } from "@ccl/ui/lib/utils";

const plain = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, useGrouping: false });

/**
 * Formatted number input. Live mode calls onChange on every valid keystroke;
 * commit mode (onCommit) waits for blur or Enter and allows clearing to undefined.
 */
export function NumberField({
  label, value, onChange, onCommit, min = 0, max = 1e10, integer = false, display = "whole",
  prefix, suffix, placeholder, hideLabel, className,
}: {
  prefix?: string;
  label: string;
  value: number | undefined;
  onChange?: (value: number) => void;
  onCommit?: (value: number | undefined) => void;
  min?: number;
  max?: number;
  integer?: boolean;
  display?: "whole" | "decimal" | "cents";
  suffix?: string;
  placeholder?: string;
  hideLabel?: boolean;
  className?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const formatted = value === undefined ? "" : value.toLocaleString("en-US", {
    minimumFractionDigits: display === "cents" ? 2 : 0,
    maximumFractionDigits: display === "whole" ? 0 : 2,
  });
  const commit = () => {
    if (onCommit && draft !== null) {
      const raw = draft.replaceAll(",", "");
      const next = Number(raw);
      if (!raw) onCommit(undefined);
      else if (Number.isFinite(next) && next >= min && next <= max && next !== value) onCommit(next);
    }
    setDraft(null);
  };
  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-1.5", className)}>
      <Label htmlFor={id} className={cn("text-xs font-normal text-muted-foreground", hideLabel && "sr-only")}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          autoComplete="off"
          inputMode={integer ? "numeric" : "decimal"}
          className={cn("num h-8 bg-background text-sm", prefix && "pl-6", suffix && "pr-9")}
          value={draft ?? formatted}
          placeholder={placeholder}
          onFocus={(event) => {
            // Unformat for editing, then select it all so typing replaces the number.
            const input = event.currentTarget;
            setDraft(value === undefined ? "" : plain.format(value));
            requestAnimationFrame(() => { if (document.activeElement === input) input.select(); });
          }}
          onBlur={commit}
          onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
          onChange={(event) => {
            const text = event.target.value;
            const raw = text.replaceAll(",", "");
            if (!(integer ? /^\d*$/ : /^\d*(?:\.\d{0,2})?$/).test(raw)) return;
            const next = Number(raw);
            if (next > max) return;
            setDraft(text);
            if (!onCommit && raw && Number.isFinite(next) && next >= min) onChange?.(next);
          }}
        />
        {prefix && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">{prefix}</span>}
        {suffix && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}

/** Labelled shadcn select for short option lists. Options with a group render under group headings. */
export function ChoiceField<T extends string>({ label, value, options, onChange, hideLabel, className }: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; group?: string }[];
  onChange: (value: T) => void;
  hideLabel?: boolean;
  className?: string;
}) {
  const id = useId();
  const groups = [...new Set(options.map((option) => option.group))];
  const item = (option: (typeof options)[number]) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>;
  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-1.5", className)}>
      <Label htmlFor={id} className={cn("text-xs font-normal text-muted-foreground", hideLabel && "sr-only")}>{label}</Label>
      <Select value={value} onValueChange={(next) => onChange(next as T)}>
        <SelectTrigger id={id} size="sm" className="w-full min-w-0 bg-background text-sm"><SelectValue /></SelectTrigger>
        <SelectContent>
          {groups.length > 1 || groups[0] !== undefined
            ? groups.map((group, index) => (
              <SelectGroup key={group ?? "other"}>
                {index > 0 && <SelectSeparator />}
                {group && <SelectLabel>{group}</SelectLabel>}
                {options.filter((option) => option.group === group).map(item)}
              </SelectGroup>
            ))
            : options.map(item)}
        </SelectContent>
      </Select>
    </div>
  );
}
