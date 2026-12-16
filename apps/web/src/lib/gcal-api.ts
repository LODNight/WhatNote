import { shiftIsoDate } from '@whatnote/shared';

export const GCAL_CLIENT_ID_KEY = 'whatnote_gcal_client_id';
const GCAL_TOKEN_KEY = 'whatnote_gcal_oauth_token';
const GCAL_HINT_KEY = 'whatnote_gcal_login_hint';
const GCAL_EVER_CONNECTED_KEY = 'whatnote_gcal_ever_connected';
export const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar';
const GCAL_API_BASE = 'https://www.googleapis.com/calendar/v3';

export interface GcalTokenState {
  accessToken: string;
  expiresAt: number;
}

export interface GcalCalendarItem {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
  accessRole?: string;
}

export interface GcalEventDateTime {
  date?: string;
  dateTime?: string;
  timeZone?: string;
}

export interface GcalEventItem {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  status?: string;
  start?: GcalEventDateTime;
  end?: GcalEventDateTime;
  // Client-side metadata attached when merging multiple calendars
  _calendarId?: string;
  _calendarName?: string;
  _calendarColor?: string;
  _accessRole?: string;
}

export interface GcalEventDraft {
  summary: string;
  date: string; // YYYY-MM-DD
  allDay: boolean;
  startTime?: string; // HH:MM
  endTime?: string; // HH:MM
  location?: string;
  description?: string;
}

export function getDefaultClientId(): string {
  const fromStorage =
    typeof window !== 'undefined' ? localStorage.getItem(GCAL_CLIENT_ID_KEY)?.trim() : '';
  if (fromStorage) return fromStorage;
  const fromEnv = (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return fromEnv || '';
}

export function saveClientId(clientId: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = clientId.trim();
  if (trimmed) {
    localStorage.setItem(GCAL_CLIENT_ID_KEY, trimmed);
  } else {
    localStorage.removeItem(GCAL_CLIENT_ID_KEY);
  }
}

export function getSavedLoginHint(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(GCAL_HINT_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLoginHint(email: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = email.trim();
  if (trimmed) {
    localStorage.setItem(GCAL_HINT_KEY, trimmed);
  }
}

export function wasEverConnected(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(GCAL_EVER_CONNECTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function getStoredToken(): GcalTokenState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(GCAL_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GcalTokenState;
    if (!parsed.accessToken || typeof parsed.expiresAt !== 'number') return null;
    // Consider expired 30s early
    if (Date.now() >= parsed.expiresAt - 30_000) {
      localStorage.removeItem(GCAL_TOKEN_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveToken(accessToken: string, expiresInSec: number): GcalTokenState {
  const state: GcalTokenState = {
    accessToken,
    expiresAt: Date.now() + Math.max(60, expiresInSec) * 1000
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem(GCAL_TOKEN_KEY, JSON.stringify(state));
    localStorage.setItem(GCAL_EVER_CONNECTED_KEY, '1');
  }
  return state;
}

export function clearToken(forgetSession = false): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(GCAL_TOKEN_KEY);
  if (forgetSession) {
    localStorage.removeItem(GCAL_EVER_CONNECTED_KEY);
    localStorage.removeItem(GCAL_HINT_KEY);
  }
}

// --- Pure event formatting & payload builders ---

export function buildEventPayload(draft: GcalEventDraft): Record<string, unknown> {
  const summary = draft.summary.trim();
  if (!summary) {
    throw new Error('Tên sự kiện không được để trống.');
  }

  const payload: Record<string, unknown> = {
    summary,
    description: draft.description?.trim() || undefined,
    location: draft.location?.trim() || undefined
  };

  if (draft.allDay) {
    payload.start = { date: draft.date };
    payload.end = { date: shiftIsoDate(draft.date, 1) };
  } else {
    const startT = draft.startTime || '09:00';
    const endT = draft.endTime || '10:00';
    if (endT <= startT) {
      throw new Error('Giờ kết thúc phải sau giờ bắt đầu.');
    }
    payload.start = {
      dateTime: `${draft.date}T${startT}:00+07:00`,
      timeZone: 'Asia/Ho_Chi_Minh'
    };
    payload.end = {
      dateTime: `${draft.date}T${endT}:00+07:00`,
      timeZone: 'Asia/Ho_Chi_Minh'
    };
  }

  return payload;
}

export function getEventDateKey(ev: GcalEventItem): string {
  if (ev.start?.date) return ev.start.date.slice(0, 10);
  if (ev.start?.dateTime) return ev.start.dateTime.slice(0, 10);
  return '';
}

export function formatEventTimeRange(ev: GcalEventItem): string {
  if (ev.start?.date) return 'Cả ngày';
  if (ev.start?.dateTime) {
    const s = new Date(ev.start.dateTime);
    const e = ev.end?.dateTime ? new Date(ev.end.dateTime) : null;
    const fmt = (d: Date) =>
      `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return e ? `${fmt(s)} – ${fmt(e)}` : fmt(s);
  }
  return '';
}

// --- Google Identity Services loader & OAuth popup ---

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          hint?: string;
          callback: (resp: GisTokenResponse) => void;
          error_callback?: (err: { type?: string; message?: string }) => void;
        }) => { requestAccessToken: (opts?: { prompt?: string; hint?: string }) => void };
        revoke?: (token: string, done?: () => void) => void;
      };
    };
  };
}

let gisScriptPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Chỉ chạy trên trình duyệt.'));
  }
  const win = window as GisWindow;
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (!gisScriptPromise) {
    gisScriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisScriptPromise = null;
        reject(new Error('Không tải được Google Identity Services (kiểm tra kết nối mạng).'));
      };
      document.head.appendChild(script);
    });
  }
  return gisScriptPromise;
}

export async function requestGoogleCalendarAccess(
  clientId: string,
  prompt?: '' | 'consent' | 'select_account'
): Promise<GcalTokenState> {
  if (!clientId.trim()) {
    throw new Error('Chưa có Google OAuth Client ID.');
  }
  await loadGoogleIdentityScript();
  const oauth2 = (window as GisWindow).google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth SDK chưa sẵn sàng.');
  }

  const hint = getSavedLoginHint();
  const resolvedPrompt = prompt ?? (wasEverConnected() ? '' : 'consent');

  return new Promise<GcalTokenState>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: GCAL_SCOPE,
      hint: hint || undefined,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Người dùng đã hủy cấp quyền.'));
          return;
        }
        resolve(saveToken(resp.access_token, Number(resp.expires_in ?? 3600)));
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Cửa sổ đăng nhập Google bị đóng hoặc bị chặn.'));
      }
    });
    client.requestAccessToken({ prompt: resolvedPrompt, hint: hint || undefined });
  });
}

export function revokeGoogleAccess(token: string): void {
  clearToken(true);
  const oauth2 = (window as GisWindow).google?.accounts?.oauth2;
  if (oauth2?.revoke && token) {
    oauth2.revoke(token);
  }
}

// --- REST Calls to Google Calendar API v3 ---

async function gcalFetch<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${GCAL_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    }
  });

  if (res.status === 401) {
    clearToken();
    throw new Error('Phiên Google Calendar đã hết hạn. Vui lòng bấm "Kết nối lại".');
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Lỗi Google Calendar API (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function listCalendars(token: string): Promise<GcalCalendarItem[]> {
  const res = await gcalFetch<{ items?: GcalCalendarItem[] }>(token, '/users/me/calendarList');
  const sorted = (res.items ?? []).sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)));
  const primary = sorted.find((c) => c.primary && c.id.includes('@'));
  if (primary) {
    saveLoginHint(primary.id);
  }
  return sorted;
}

export async function listEvents(
  token: string,
  calendarId: string,
  timeMinIso: string,
  timeMaxIso: string,
  signal?: AbortSignal
): Promise<GcalEventItem[]> {
  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '100',
    timeMin: timeMinIso,
    timeMax: timeMaxIso
  });
  const encodedId = encodeURIComponent(calendarId);
  const res = await gcalFetch<{ items?: GcalEventItem[] }>(
    token,
    `/calendars/${encodedId}/events?${params.toString()}`,
    { signal }
  );
  return (res.items ?? []).filter((e) => e.status !== 'cancelled');
}

export async function listAllCalendarsEvents(
  token: string,
  calendars: GcalCalendarItem[],
  timeMinIso: string,
  timeMaxIso: string,
  signal?: AbortSignal
): Promise<GcalEventItem[]> {
  const targets =
    calendars.length > 0
      ? calendars
      : [{ id: 'primary', summary: 'Lịch chính', primary: true, backgroundColor: '#0B8043', accessRole: 'owner' }];

  const settled = await Promise.allSettled(
    targets.map(async (cal) => {
      const items = await listEvents(token, cal.id, timeMinIso, timeMaxIso, signal);
      return items.map((ev) => ({
        ...ev,
        _calendarId: cal.id,
        _calendarName: cal.summary,
        _calendarColor: cal.backgroundColor || '#0B8043',
        _accessRole: cal.accessRole || 'reader'
      }));
    })
  );

  const merged: GcalEventItem[] = [];
  for (const res of settled) {
    if (res.status === 'fulfilled') {
      merged.push(...res.value);
    }
  }

  return merged.sort((a, b) => {
    const ka = a.start?.dateTime || a.start?.date || '';
    const kb = b.start?.dateTime || b.start?.date || '';
    return ka.localeCompare(kb);
  });
}

export async function createEvent(
  token: string,
  calendarId: string,
  draft: GcalEventDraft
): Promise<GcalEventItem> {
  const encodedId = encodeURIComponent(calendarId);
  const payload = buildEventPayload(draft);
  return gcalFetch<GcalEventItem>(token, `/calendars/${encodedId}/events`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateEvent(
  token: string,
  calendarId: string,
  eventId: string,
  draft: GcalEventDraft
): Promise<GcalEventItem> {
  const encodedCal = encodeURIComponent(calendarId);
  const encodedEv = encodeURIComponent(eventId);
  const payload = buildEventPayload(draft);
  return gcalFetch<GcalEventItem>(token, `/calendars/${encodedCal}/events/${encodedEv}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function deleteEvent(
  token: string,
  calendarId: string,
  eventId: string
): Promise<void> {
  const encodedCal = encodeURIComponent(calendarId);
  const encodedEv = encodeURIComponent(eventId);
  await gcalFetch<void>(token, `/calendars/${encodedCal}/events/${encodedEv}`, {
    method: 'DELETE'
  });
}
