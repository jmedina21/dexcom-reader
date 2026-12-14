/** A reading as the Dexcom Share API returns it. */
export interface GlucoseData {
  WT: string;
  ST: string;
  DT: string;
  Value: number;
  Trend: string;
}

/** A parsed reading: mg/dL, Dexcom trend name, and time in ms since epoch. */
export interface GlucoseReading {
  value: number;
  trend: string;
  time: number;
}
