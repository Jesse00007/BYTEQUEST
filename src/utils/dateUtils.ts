/**
 * Local calendar date utilities.
 *
 * Uses the user's device local timezone to construct YYYY-MM-DD keys so that
 * entries near midnight (e.g. UTC+02:00 / negative offsets) align with the
 * user's local calendar day rather than shifting to UTC date.
 *
 * Actual instant timestamps should continue to be stored as UTC ISO-8601 strings.
 */

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalDateKeyFromIso(isoOrDate: string | Date): string {
  if (isoOrDate instanceof Date) {
    return Number.isNaN(isoOrDate.getTime()) ? getLocalDateKey() : getLocalDateKey(isoOrDate);
  }
  const trimmed = (isoOrDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return getLocalDateKey();
  }
  return getLocalDateKey(parsed);
}

/**
 * Formats a YYYY-MM-DD key or ISO timestamp into a short human-readable local date.
 * Parses bare YYYY-MM-DD strings as local midnight (avoiding UTC midnight shift).
 */
export function formatLocalDateDisplay(
  dateStrOrIso: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
): string {
  const trimmed = (dateStrOrIso || '').trim();
  if (!trimmed) return '—';
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const dateObj = ymdMatch
    ? new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]))
    : new Date(trimmed);
  if (Number.isNaN(dateObj.getTime())) {
    return trimmed;
  }
  return dateObj.toLocaleDateString('en-US', options);
}
