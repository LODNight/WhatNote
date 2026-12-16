import { shiftIsoDate } from '@whatnote/shared';

export const GCAL_STORAGE_KEY = 'whatnote_gcal_embed_url';

export type GcalViewMode = 'MONTH' | 'WEEK' | 'AGENDA';

/**
 * Accepts:
 * - Full <iframe src="https://calendar.google.com/calendar/embed?..."></iframe> snippet
 * - Direct https://calendar.google.com/calendar/embed?... URL
 * - Plain Calendar ID / email (e.g. user@gmail.com)
 * Returns a safe https://calendar.google.com/calendar/embed?... URL or null if invalid.
 */
export function normalizeGoogleCalendarEmbedUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let candidate = trimmed;

  // 1. Extract src="..." if user pasted full <iframe> HTML snippet
  if (candidate.toLowerCase().includes('<iframe')) {
    const match = candidate.match(/src\s*=\s*["']([^"']+)["']/i);
    if (!match) return null;
    candidate = match[1].replace(/&amp;/g, '&').trim();
  }

  // 2. Plain email / calendar ID (no protocol, contains @)
  if (!candidate.includes('://') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) {
    const url = new URL('https://calendar.google.com/calendar/embed');
    url.searchParams.set('src', candidate);
    url.searchParams.set('ctz', 'Asia/Ho_Chi_Minh');
    url.searchParams.set('showTitle', '0');
    url.searchParams.set('showPrint', '0');
    url.searchParams.set('showCalendars', '0');
    return url.toString();
  }

  // 3. Direct URL validation (strictly calendar.google.com over HTTPS)
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'calendar.google.com') {
      return null;
    }
    if (!parsed.pathname.startsWith('/calendar/embed')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function withGcalViewMode(embedUrl: string, mode: GcalViewMode): string {
  try {
    const url = new URL(embedUrl);
    url.searchParams.set('mode', mode);
    return url.toString();
  } catch {
    return embedUrl;
  }
}

export function buildGoogleCalendarEventUrl(task: {
  title: string;
  date: string;
  note?: string;
}): string {
  const startCompact = task.date.replace(/-/g, '');
  const endCompact = shiftIsoDate(task.date, 1).replace(/-/g, '');
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', task.title);
  url.searchParams.set('dates', `${startCompact}/${endCompact}`);
  if (task.note && task.note.trim()) {
    url.searchParams.set('details', task.note.trim());
  }
  return url.toString();
}

export function getSavedGcalEmbedUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(GCAL_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveGcalEmbedUrl(url: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(GCAL_STORAGE_KEY, url);
}

export function clearGcalEmbedUrl(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(GCAL_STORAGE_KEY);
}
