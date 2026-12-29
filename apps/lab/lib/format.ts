// Display formatting only. Values passed to the engine are never rounded.
const usdFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const centsFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const hourlyFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });
const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

const safe = (format: (value: number) => string) => (value: number) => Number.isFinite(value) ? format(value) : "–";

export const usd = safe((value) => usdFormat.format(value));
export const cents = safe((value) => centsFormat.format(value));
export const hourly = safe((value) => hourlyFormat.format(value));
export const compact = safe((value) => compactFormat.format(value));
export const num = safe((value) => numberFormat.format(value));
export const pct = safe((value) => `${numberFormat.format(value * 100)}%`);
