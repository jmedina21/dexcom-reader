import {
  Action,
  ActionPanel,
  Color,
  getPreferenceValues,
  Icon,
  launchCommand,
  LaunchType,
  openCommandPreferences,
  openExtensionPreferences,
  Widget,
} from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { clearSession, getReadings } from "../api/dexcom";
import {
  formatReading,
  getRange,
  isStale,
  rangeColor,
  timeAgo,
} from "../glucose-display";

const HOUR_MS = 60 * 60 * 1000;

export default function GlucoseWidget() {
  // Raycast refreshes this every 5 minutes in the background (manifest
  // interval) and keeps the last complete card on disk between runs.
  const { data, isLoading, error, revalidate } = useCachedPromise(
    getReadings,
    [],
    { keepPreviousData: true },
  );

  const actions = (
    <ActionPanel>
      <Action
        title="Open Glucose Readings"
        icon={Icon.List}
        onAction={() =>
          launchCommand({ name: "glucose", type: LaunchType.UserInitiated })
        }
      />
      <Action
        title="Refresh"
        icon={Icon.ArrowClockwise}
        onAction={() => revalidate()}
      />
      <Action
        title="Change Chart Range"
        icon={Icon.Clock}
        onAction={() => openCommandPreferences()}
      />
      <Action
        title="Update Credentials"
        icon={Icon.Key}
        onAction={async () => {
          await clearSession();
          await openExtensionPreferences();
        }}
      />
    </ActionPanel>
  );

  const latest = data?.[0];
  const now = Date.now();
  const range = getRange();
  const { chartHours } =
    getPreferenceValues<Preferences.Widgets.GlucoseWidget>();
  const start = now - (Number(chartHours) || 24) * HOUR_MS;

  return (
    <Widget.Charts isLoading={isLoading} actions={actions}>
      {latest ? (
        <Widget.Charts.Item
          id="glucose"
          title={formatReading(latest)}
          color={
            isStale(latest, now)
              ? Color.SecondaryText
              : rangeColor(latest.value, range)
          }
          accessories={[
            {
              text: {
                value: timeAgo(latest.time, now),
                color: isStale(latest, now) ? Color.Orange : undefined,
              },
              tooltip: isStale(latest, now)
                ? "No new reading in over 15 minutes"
                : new Date(latest.time).toLocaleTimeString(),
            },
          ]}
          points={data
            .filter((reading) => reading.time >= start)
            .reverse()
            .map((reading) => ({ time: reading.time, value: reading.value }))}
          start={start}
          end={now}
          min={40}
          referenceLine={range.high}
          actions={actions}
        />
      ) : (
        <Widget.EmptyState
          title={error ? "Couldn't load readings" : "No readings yet"}
          subtitle={
            error ? error.message : "No glucose readings in the last 24 hours"
          }
        />
      )}
    </Widget.Charts>
  );
}
