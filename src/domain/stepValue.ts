/**
 * Next value of a − / + control. Moves onto the step grid first (7 → 10 with a step of 5), then
 * stays inside [min, max].
 */
export function stepValue(value: number, direction: 1 | -1, step: number, min: number, max: number): number {
  const next = direction === 1 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step;
  return Math.min(max, Math.max(min, next));
}

/** Minute of day (0–1439) from hours and minutes, wrapping past midnight. */
export function minuteOfDay(hours: number, minutes: number): number {
  const total = hours * 60 + minutes;
  return ((total % 1440) + 1440) % 1440;
}
