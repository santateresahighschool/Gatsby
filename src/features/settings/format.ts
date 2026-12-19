// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { settingById, type Json } from "./registry.ts";

export const hourLabel = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? "AM" : "PM"}`;

// What a setting's current value reads as: "On", "25 h", "6:00 PM". Shared by the page, the toasts and the palette.
export function formatValue(id: string, value: Json): string {
  const e = settingById(id);
  if (!e) return String(value);
  const c = e.control;
  if (c.type === "toggle") return value === true ? "On" : "Off";
  if (c.type === "number") return c.before ? (Number(value) === 0 ? "At start" : `${value} ${c.unit} before`) : `${value} ${c.unit}`;
  if (c.type === "time") return hourLabel(Number(value));
  if (c.type === "select") return c.options.find((o) => o.value === value)?.label ?? String(value);
  return String(value);
}
