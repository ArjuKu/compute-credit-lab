# Compute Credit Lab design system

Shared by `apps/lab` and `apps/writeup`. Components are shadcn/ui (new-york style, Radix primitives) living in `src/components`; tokens live in `src/styles/globals.css`. Import from `@ccl/ui/components/*`, `@ccl/ui/lib/*` and `@ccl/ui/globals.css`.

## Principles

- Light mode only, warm neutral greys: a grey shell (sidebar), a white inset main panel, grey card frames holding white insets
- Neutral black is the accent. Green and red appear only to mean surplus and shortfall
- Cards only where they separate content. Rules run edge to edge; no inset dividers
- Copy is short, direct and in sentence case. No all-caps labels, no trailing periods on headings or labels, no "·" separators
- Numbers are tabular everywhere (`num` utility) so columns line up

## Type

| Role | Family | Use |
| --- | --- | --- |
| Body and UI | DM Sans | 14px base in the lab, 16px in the article |
| Headings and big figures | Manrope | `font-heading`, semibold, tight tracking |
| Formulas | DM Mono | `font-mono`, 12–13px |

Fonts are self-hosted from Fontsource packages, so builds never fetch from Google.

Scale used in practice: `text-xs` (labels, captions), `text-sm` (UI text, tables), `text-base` (section headings in the lab), `text-2xl` (key figures, article h2), `text-4xl`/`text-5xl` (article h1).

## Color tokens

| Token | Purpose |
| --- | --- |
| `background`, `foreground` | Canvas and ink |
| `muted`, `muted-foreground` | Quiet fills (formula blocks, proposals) and secondary text; 4.5:1 or better on white |
| `border`, `input`, `ring` | Hairlines, field borders, focus rings |
| `primary` | Near-black buttons and active states |
| `positive`, `negative` | Surplus and shortfall only |
| `chart-1` to `chart-5` | Scenario series. A is ink; the rest are muted hues. Hex copies live in `apps/lab/lib/model.ts` for the color picker |
| `sidebar-*` | Sidebar surface |

Radius is `0.375rem` (6px): fields and buttons 4 to 6px, cards 6px, the main panel 10px. Tailwind `dark:` styles are disabled (`@custom-variant dark`) so OS dark mode never leaks in.

## Layout patterns

- **Lab shell**: inset sidebar (views, scenarios, actions) and a white main panel with a fixed header. Inside it, results (centred, max 1200px) and a 20rem inputs inspector scroll independently. Below `xl` the inputs open in a sheet. Active sidebar items are white pills
- **Panels**: a grey frame with the title (and optional note) on the frame and content on a white inset. Cards in one row share a height and their content fills it
- **Key figures**: framed cards, label and value on the white inset, one line of context in the grey footer
- **Tables**: shadcn table, right-aligned numbers, muted metric names
- **Help text**: a small `?` popover beside a label holds the formula, instead of extra paragraphs

## Interaction rules

- Every control has a visible `focus-visible` ring
- Destructive actions (remove scenario, load example) act at once and offer undo in a toast
- Loading text ends with `…`; placeholders show an example and end with `…`
- Motion is minimal and turns off under `prefers-reduced-motion`
- Heavy code (charts) loads after first paint

## Adding components

From `packages/ui`, run `npx shadcn@latest add <name>`. Check the result afterwards:

- Imports of `cn` must read `@ccl/ui/lib/utils` (the CLI has rewritten it to a package called `cn` before)
- Replace any `transition-all` with the specific properties
- Change Title Case accessible labels to sentence case
