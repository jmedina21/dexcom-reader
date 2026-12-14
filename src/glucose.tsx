import {
  Action,
  ActionPanel,
  Icon,
  List,
  openExtensionPreferences,
  showToast,
  Toast,
} from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { clearSession, getReadings } from "./api/dexcom";
import { TREND_VALUE_MAPPING } from "./constants";
import { getRange, rangeColor } from "./glucose-display";

export default function GlucoseReadings() {
  const { data, isLoading, error, revalidate } = useCachedPromise(
    getReadings,
    [],
    {
      keepPreviousData: true,
      failureToastOptions: { title: "Couldn't load glucose readings" },
    },
  );
  const range = getRange();

  const actions = (
    <ActionPanel>
      <Action
        title="Refresh"
        icon={Icon.ArrowClockwise}
        shortcut={{ modifiers: ["cmd"], key: "r" }}
        onAction={async () => {
          revalidate();
          await showToast({ style: Toast.Style.Success, title: "Refreshing" });
        }}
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

  return (
    <List isLoading={isLoading}>
      {error && !data?.length ? (
        <List.EmptyView
          icon={Icon.Warning}
          title="Couldn't load glucose readings"
          description={error.message}
          actions={actions}
        />
      ) : (
        data?.map((reading) => (
          <List.Item
            key={reading.time}
            icon={{
              source: Icon.CircleFilled,
              tintColor: rangeColor(reading.value, range),
            }}
            title={`${reading.value} ${TREND_VALUE_MAPPING[reading.trend as keyof typeof TREND_VALUE_MAPPING] ?? ""}`}
            subtitle={new Date(reading.time).toLocaleString()}
            actions={actions}
          />
        ))
      )}
    </List>
  );
}
