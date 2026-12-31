import { useSettings } from "../context/SettingsContext";

export default function useRefreshSeconds() {
  const { settings } = useSettings();
  const seconds = Number(settings.refreshInterval);
  return Number.isInteger(seconds) && seconds >= 5 && seconds <= 300 ? seconds : 30;
}
