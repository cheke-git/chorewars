export interface TimezoneOption {
  value: string;
  label: string;
}

export const COMMON_TIMEZONES: readonly TimezoneOption[] = [
  { value: 'America/New_York', label: 'Eastern (New York)' },
  { value: 'America/Chicago', label: 'Central (Chicago)' },
  { value: 'America/Denver', label: 'Mountain (Denver)' },
  { value: 'America/Los_Angeles', label: 'Pacific (Los Angeles)' },
  { value: 'America/Phoenix', label: 'Arizona (Phoenix)' },
  { value: 'America/Anchorage', label: 'Alaska' },
  { value: 'Pacific/Honolulu', label: 'Hawaii' },
  { value: 'America/Mexico_City', label: 'Mexico City' },
  { value: 'America/Bogota', label: 'Bogota / Lima' },
  { value: 'America/Santiago', label: 'Santiago' },
  { value: 'America/Argentina/Buenos_Aires', label: 'Buenos Aires' },
  { value: 'America/Sao_Paulo', label: 'Sao Paulo' },
  { value: 'Europe/London', label: 'London (UK)' },
  { value: 'Europe/Madrid', label: 'Madrid / Paris' },
  { value: 'Australia/Sydney', label: 'Sydney' },
];

export function detectDeviceTimezone(): string {
  try {
    const tz =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : null;
    return tz && tz.trim().length > 0 ? tz : 'America/New_York';
  } catch {
    return 'America/New_York';
  }
}

export function getTimezoneOptions(currentTz?: string | null): TimezoneOption[] {
  const list = [...COMMON_TIMEZONES];
  const clean = currentTz?.trim();
  if (clean && !list.some((item) => item.value === clean)) {
    list.unshift({ value: clean, label: `${clean.replace(/_/g, ' ')} (Detected)` });
  }
  return list;
}

export function formatTimezoneLabel(tz: string): string {
  const match = COMMON_TIMEZONES.find((item) => item.value === tz);
  return match ? `${match.label} (${tz})` : tz.replace(/_/g, ' ');
}
