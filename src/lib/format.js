export function getInitials(name) {
  if (!name || typeof name !== 'string') return 'C';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getLocalTimeZoneName() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time';
  } catch {
    return 'Local time';
  }
}

export function formatSessionDateTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}

export function formatShortDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function toLocalDateTimeInputs(isoString) {
  const date = isoString ? new Date(isoString) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const dateValue = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const timeValue = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return { dateValue, timeValue };
}

export function fromLocalDateTimeInputs(dateValue, timeValue) {
  if (!dateValue || !timeValue) return null;
  const local = new Date(`${dateValue}T${timeValue}`);
  if (Number.isNaN(local.getTime())) return null;
  return local.toISOString();
}

export function isUpcomingSession(session, now = Date.now()) {
  if (!session?.starts_at) return false;
  const startMs = new Date(session.starts_at).getTime();
  const durationMs = (Number(session.duration_minutes) || 60) * 60 * 1000;
  return startMs + durationMs >= now;
}

export function normalizeUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isValidHttpUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractInviteToken(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/join\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getSafeNextPath(nextParam, fallback = '/dashboard') {
  if (!nextParam || typeof nextParam !== 'string') return fallback;
  if (!nextParam.startsWith('/') || nextParam.startsWith('//')) return fallback;
  return nextParam;
}
