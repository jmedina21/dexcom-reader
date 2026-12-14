import axios from "axios";
import { LocalStorage, getPreferenceValues } from "@raycast/api";
import {
  dexcomApplicationId,
  dexcomAuthenticateURL,
  dexcomDataURL,
  dexcomLoginURL,
  usDexcomAuthenticateURL,
  usDexcomDataURL,
  usDexcomLoginURL,
} from "../constants";
import { GlucoseData, GlucoseReading } from "../types";

// Shared by the "Glucose Readings" command and the widget. It never shows UI
// (toasts, HUDs): widgets may only do that from inside an action, so callers
// decide how to surface errors.

const SESSION_KEY = "sessionId";

export async function clearSession(): Promise<void> {
  await LocalStorage.removeItem(SESSION_KEY);
}

async function login(prefs: Preferences): Promise<string> {
  const { accountName, password, isNorthAmerica } = prefs;
  const { data: accountId } = await axios.post<string>(
    isNorthAmerica ? usDexcomAuthenticateURL : dexcomAuthenticateURL,
    { accountName, password, applicationId: dexcomApplicationId },
  );
  const { data: sessionId } = await axios.post<string>(
    isNorthAmerica ? usDexcomLoginURL : dexcomLoginURL,
    { accountId, password, applicationId: dexcomApplicationId },
  );
  if (!sessionId) throw new Error("Dexcom did not return a session");
  await LocalStorage.setItem(SESSION_KEY, sessionId);
  return sessionId;
}

async function readLatest(
  prefs: Preferences,
  sessionId: string,
): Promise<GlucoseData[]> {
  const { data } = await axios.post<GlucoseData[]>(
    prefs.isNorthAmerica ? usDexcomDataURL : dexcomDataURL,
    { sessionId, minutes: 1440, maxCount: 288 },
  );
  return data;
}

function parseReading(data: GlucoseData): GlucoseReading {
  // Dexcom dates look like "Date(1718000000000-0400)"
  const time = parseInt(data.DT.match(/\d+/)?.[0] ?? "0", 10);
  return { value: data.Value, trend: data.Trend, time };
}

/**
 * The last 24 hours of readings, newest first. Reuses the stored session and
 * logs in again once if it has expired.
 */
export async function getReadings(): Promise<GlucoseReading[]> {
  const prefs = getPreferenceValues<Preferences>();
  const stored = await LocalStorage.getItem<string>(SESSION_KEY);

  let data: GlucoseData[];
  try {
    data = await readLatest(prefs, stored ?? (await login(prefs)));
  } catch (error) {
    // An expired session fails the read: log in once more and retry
    if (!stored) throw describe(error);
    try {
      data = await readLatest(prefs, await login(prefs));
    } catch (retryError) {
      throw describe(retryError);
    }
  }

  return data.map(parseReading).sort((a, b) => b.time - a.time);
}

function describe(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const code = (error.response?.data as { Code?: string } | undefined)?.Code;
    if (
      code === "AccountPasswordInvalid" ||
      code === "SSO_AuthenticatePasswordInvalid"
    ) {
      return new Error("Wrong Dexcom account name or password");
    }
    if (code === "SSO_AuthenticateMaxAttemptsExceeded") {
      return new Error("Too many login attempts, try again later");
    }
    return new Error(
      status ? `Dexcom request failed (${status})` : "Could not reach Dexcom",
    );
  }
  return error instanceof Error ? error : new Error(String(error));
}
