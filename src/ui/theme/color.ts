const HEX = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

function rgb(hex: string): { r: number; g: number; b: number } | null {
  const match = HEX.exec(hex);
  if (!match) return null;
  return {
    r: parseInt(match[1] ?? '', 16),
    g: parseInt(match[2] ?? '', 16),
    b: parseInt(match[3] ?? '', 16),
  };
}

/** `#RRGGBB` + opacity (0..1) → `rgba(...)`. Anything that is not a 6-digit hex is returned unchanged. */
export function withAlpha(hex: string, alpha: number): string {
  const color = rgb(hex);
  if (!color) return hex;
  return `rgba(${color.r},${color.g},${color.b},${alpha})`;
}

/** Linear mix. `amount` 0 stays at `from`, 1 reaches `to`. Non-hex inputs return `from`. */
export function mixHex(from: string, to: string, amount: number): string {
  const a = rgb(from);
  const b = rgb(to);
  if (!a || !b) return from;
  const t = Math.min(1, Math.max(0, amount));
  const channel = (start: number, end: number) => Math.round(start + (end - start) * t).toString(16).padStart(2, '0');
  return `#${channel(a.r, b.r)}${channel(a.g, b.g)}${channel(a.b, b.b)}`;
}
