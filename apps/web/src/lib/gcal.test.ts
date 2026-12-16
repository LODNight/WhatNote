import { describe, expect, it } from 'vitest';
import {
  buildGoogleCalendarEventUrl,
  normalizeGoogleCalendarEmbedUrl,
  withGcalViewMode
} from './gcal';

describe('Google Calendar embed & deep-link helpers', () => {
  it('extracts and validates URL from full iframe snippet', () => {
    const snippet =
      '<iframe src="https://calendar.google.com/calendar/embed?src=demo%40gmail.com&amp;ctz=Asia%2FHo_Chi_Minh" style="border: 0" width="800" height="600"></iframe>';
    const result = normalizeGoogleCalendarEmbedUrl(snippet);
    expect(result).toBe(
      'https://calendar.google.com/calendar/embed?src=demo%40gmail.com&ctz=Asia%2FHo_Chi_Minh'
    );
  });

  it('builds embed URL from plain Gmail / Calendar ID', () => {
    const result = normalizeGoogleCalendarEmbedUrl('teacher@gmail.com');
    expect(result).toContain('https://calendar.google.com/calendar/embed?');
    expect(result).toContain('src=teacher%40gmail.com');
    expect(result).toContain('ctz=Asia%2FHo_Chi_Minh');
  });

  it('rejects non-Google or non-embed URLs', () => {
    expect(normalizeGoogleCalendarEmbedUrl('https://evil.example.com/calendar/embed')).toBeNull();
    expect(normalizeGoogleCalendarEmbedUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeGoogleCalendarEmbedUrl('http://calendar.google.com/calendar/embed')).toBeNull();
  });

  it('switches view mode cleanly', () => {
    const base = 'https://calendar.google.com/calendar/embed?src=demo%40gmail.com';
    expect(withGcalViewMode(base, 'WEEK')).toContain('mode=WEEK');
    expect(withGcalViewMode(base, 'AGENDA')).toContain('mode=AGENDA');
  });

  it('builds all-day Google Calendar template deep link for a task', () => {
    const link = buildGoogleCalendarEventUrl({
      title: 'Dạy lớp JSA18',
      date: '2026-12-16',
      note: 'Chuẩn bị slide'
    });
    expect(link).toContain('https://calendar.google.com/calendar/render?');
    expect(link).toContain('action=TEMPLATE');
    expect(link).toContain('dates=20261216%2F20261217');
    expect(link).toContain('text=D%E1%BA%A1y+l%E1%BB%9Bp+JSA18');
  });
});
