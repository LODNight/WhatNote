import { describe, expect, it } from 'vitest';
import { buildEventPayload, formatEventTimeRange, getEventDateKey } from './gcal-api';

describe('Google Calendar API payload & formatting helpers', () => {
  it('builds all-day event payload with next-day exclusive end date', () => {
    const payload = buildEventPayload({
      summary: 'Thi cuối khóa JSA18',
      date: '2026-12-20',
      allDay: true,
      location: 'Phòng 302'
    });
    expect(payload.summary).toBe('Thi cuối khóa JSA18');
    expect(payload.start).toEqual({ date: '2026-12-20' });
    expect(payload.end).toEqual({ date: '2026-12-21' });
    expect(payload.location).toBe('Phòng 302');
  });

  it('builds timed event payload in Asia/Ho_Chi_Minh timezone and rejects invalid range', () => {
    const payload = buildEventPayload({
      summary: 'Dạy lớp JSA18',
      date: '2026-12-16',
      allDay: false,
      startTime: '18:30',
      endTime: '20:30'
    });
    expect(payload.start).toEqual({
      dateTime: '2026-12-16T18:30:00+07:00',
      timeZone: 'Asia/Ho_Chi_Minh'
    });
    expect(payload.end).toEqual({
      dateTime: '2026-12-16T20:30:00+07:00',
      timeZone: 'Asia/Ho_Chi_Minh'
    });

    expect(() =>
      buildEventPayload({
        summary: 'Sai giờ',
        date: '2026-12-16',
        allDay: false,
        startTime: '15:00',
        endTime: '14:00'
      })
    ).toThrow();
  });

  it('extracts date key and formats time range cleanly', () => {
    expect(
      getEventDateKey({ id: '1', start: { date: '2026-12-16' }, end: { date: '2026-12-17' } })
    ).toBe('2026-12-16');
    expect(
      formatEventTimeRange({ id: '1', start: { date: '2026-12-16' } })
    ).toBe('Cả ngày');
    expect(
      formatEventTimeRange({
        id: '2',
        start: { dateTime: '2026-12-16T08:30:00+07:00' },
        end: { dateTime: '2026-12-16T10:00:00+07:00' }
      })
    ).toBe('08:30 – 10:00');
  });
});
