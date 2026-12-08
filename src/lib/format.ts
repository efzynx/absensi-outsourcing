const TZ = 'Asia/Jakarta';
const LOCALE = 'id-ID';

/** "8 Des 2026" */
export function formatDateShort(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00+07:00`);
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TZ,
  }).format(date);
}

/** Jam dari ISO timestamp → "07:52" (WIB). */
export function formatTime(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/** Detik berjalan dari server + offset, dalam WIB. */
export function jakartaClock(now: Date): { time: string; seconds: string; date: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';

  return {
    time: `${get('hour')}:${get('minute')}`,
    seconds: get('second'),
    date: new Intl.DateTimeFormat(LOCALE, {
      timeZone: TZ,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now),
  };
}

/** 485 → "8j 05m" */
export function formatDuration(minutes: number | null): string {
  if (minutes == null) return '—';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return `${hours}j ${String(rest).padStart(2, '0')}m`;
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function weekdayShort(isoDate: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: TZ, weekday: 'short' }).format(
    new Date(`${isoDate}T12:00:00+07:00`)
  );
}