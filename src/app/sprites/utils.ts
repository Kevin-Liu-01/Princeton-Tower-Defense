export function darkenColor(color: string, amount: number): string {
  const hex = color?.replace("#", "") || "888888";
  const r = Math.max(0, Number.parseInt(hex.slice(0, 2), 16) - amount);
  const g = Math.max(0, Number.parseInt(hex.slice(2, 4), 16) - amount);
  const b = Math.max(0, Number.parseInt(hex.slice(4, 6), 16) - amount);
  return `#${r.toString(16).padStart(2, "0")}${g
    .toString(16)
    .padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}
export function lightenColor(color: string, amount: number): string {
  const hex = color?.replace("#", "") || "888888";
  const r = Math.min(255, Number.parseInt(hex.slice(0, 2), 16) + amount);
  const g = Math.min(255, Number.parseInt(hex.slice(2, 4), 16) + amount);
  const b = Math.min(255, Number.parseInt(hex.slice(4, 6), 16) + amount);
  return `#${r.toString(16).padStart(2, "0")}${g
    .toString(16)
    .padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}
