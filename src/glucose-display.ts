import { Color, getPreferenceValues } from "@raycast/api";
import { GlucoseReading } from "./types";

/** Plain arrows: they read better than emoji at widget sizes. */
export const TREND_ARROWS: Record<string, string> = {
  None: "",
  DoubleUp: "⇈",
  SingleUp: "↑",
  FortyFiveUp: "↗",
  Flat: "→",
  FortyFiveDown: "↘",
  SingleDown: "↓",
  DoubleDown: "⇊",
  NotComputable: "?",
  RateOutOfRange: "!",
};

/** Dexcom posts every 5 minutes; three missed readings means stale. */
export const STALE_AFTER_MS = 15 * 60 * 1000;

export function getRange(): { low: number; high: number } {
  const { lowThreshold, highThreshold } = getPreferenceValues<Preferences>();
  const low = Number(lowThreshold);
  const high = Number(highThreshold);
  return {
    low: Number.isFinite(low) && low > 0 ? low : 70,
    high: Number.isFinite(high) && high > 0 ? high : 180,
  };
}

export function rangeColor(value: number, range = getRange()): Color {
  if (value < range.low) return Color.Red;
  if (value > range.high) return Color.Orange;
  return Color.Green;
}

export function isStale(reading: GlucoseReading, now = Date.now()): boolean {
  return now - reading.time > STALE_AFTER_MS;
}

export function timeAgo(time: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - time) / 60000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m ago`;
}

export function formatReading(reading: GlucoseReading): string {
  const arrow = TREND_ARROWS[reading.trend] ?? "";
  return `${reading.value} ${arrow}`.trim();
}
