import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GcalApiError,
  buildEventPayload,
  formatEventTimeRange,
  getEventDateKey,
  taskIdToGcalEventId,
  taskToEventPayload,
  updateTaskEvent,
  upsertTaskEvent
} from './gcal-api';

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

describe('Task -> Google Calendar 1-way sync helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generates valid deterministic base32hex IDs for UUID, uppercase UUID, and non-UUID inputs', () => {
    const base32hexRegex = /^[a-v0-9]{5,1024}$/;
    const uuid = '550e8400-e29b-41d4-a716-446655440010';
    const upperUuid = uuid.toUpperCase();
    const nanoidLike = 'V1StGXR8_Z5jdHi6B-myT';

    const id1 = taskIdToGcalEventId(uuid);
    const id2 = taskIdToGcalEventId(upperUuid);
    const id3 = taskIdToGcalEventId(nanoidLike);

    expect(id1).toBe(id2);
    expect(id1).toMatch(base32hexRegex);
    expect(id3).toMatch(base32hexRegex);
    expect(id1).not.toBe(id3);
  });

  it('builds taskToEventPayload for timed, all-day, near-midnight, and patch mode transitions', () => {
    const baseTask = {
      id: '550e8400-e29b-41d4-a716-446655440010',
      title: 'Họp nhóm',
      date: '2026-12-18',
      note: 'Chuẩn bị slide'
    };

    // Timed create: uses explicit timeZone without hardcoded +07:00 offset
    const timedCreate = taskToEventPayload(
      { ...baseTask, startTime: '09:00', endTime: '10:30' },
      'create',
      'Asia/Ho_Chi_Minh'
    );
    expect(timedCreate.id).toBe(taskIdToGcalEventId(baseTask.id));
    expect(timedCreate.start).toEqual({
      dateTime: '2026-12-18T09:00:00',
      timeZone: 'Asia/Ho_Chi_Minh'
    });
    expect(timedCreate.end).toEqual({
      dateTime: '2026-12-18T10:30:00',
      timeZone: 'Asia/Ho_Chi_Minh'
    });

    // Near-midnight without endTime: clamps to 23:59 same day
    const midnightCreate = taskToEventPayload(
      { ...baseTask, startTime: '23:30', endTime: null },
      'create',
      'Asia/Ho_Chi_Minh'
    );
    expect(midnightCreate.end).toEqual({
      dateTime: '2026-12-18T23:59:00',
      timeZone: 'Asia/Ho_Chi_Minh'
    });

    // All-day create: exclusive end.date = next day
    const allDayCreate = taskToEventPayload(
      { ...baseTask, startTime: null, endTime: null },
      'create',
      'Asia/Ho_Chi_Minh'
    );
    expect(allDayCreate.start).toEqual({ date: '2026-12-18' });
    expect(allDayCreate.end).toEqual({ date: '2026-12-19' });

    // Patch switching timed -> all-day: clears dateTime and timeZone explicitly
    const patchToAllDay = taskToEventPayload(
      { ...baseTask, startTime: null, endTime: null },
      'patch',
      'Asia/Ho_Chi_Minh'
    );
    expect(patchToAllDay.id).toBeUndefined();
    expect(patchToAllDay.start).toEqual({
      date: '2026-12-18',
      dateTime: null,
      timeZone: null
    });
    expect(patchToAllDay.end).toEqual({
      date: '2026-12-19',
      dateTime: null,
      timeZone: null
    });

    // Patch switching all-day -> timed: clears date explicitly
    const patchToTimed = taskToEventPayload(
      { ...baseTask, startTime: '14:00', endTime: '15:00' },
      'patch',
      'Asia/Ho_Chi_Minh'
    );
    expect(patchToTimed.start).toEqual({
      date: null,
      dateTime: '2026-12-18T14:00:00',
      timeZone: 'Asia/Ho_Chi_Minh'
    });
    expect(patchToTimed.end).toEqual({
      date: null,
      dateTime: '2026-12-18T15:00:00',
      timeZone: 'Asia/Ho_Chi_Minh'
    });
  });

  it('resurrects a cancelled/conflicting event on 409 by PATCHing with status=confirmed', async () => {
    const task = {
      id: '550e8400-e29b-41d4-a716-446655440010',
      title: 'Khôi phục từ JSON',
      date: '2026-12-18',
      startTime: '10:00',
      endTime: '11:00',
      note: ''
    };
    const expectedId = taskIdToGcalEventId(task.id);

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'The requested identifier already exists.' } }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: expectedId,
            summary: task.title,
            status: 'confirmed',
            start: { dateTime: '2026-12-18T10:00:00+07:00' },
            end: { dateTime: '2026-12-18T11:00:00+07:00' }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const result = await upsertTaskEvent('fake-token', 'primary', task, 'Asia/Ho_Chi_Minh');
    expect(result.id).toBe(expectedId);
    expect(result.status).toBe('confirmed');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const secondCallInit = fetchMock.mock.calls[1][1] as RequestInit;
    expect(secondCallInit.method).toBe('PATCH');
    expect(JSON.parse(String(secondCallInit.body)).status).toBe('confirmed');
  });

  it('throws GcalApiError(404/410) on missing or cancelled remote events so caller can unlink', async () => {
    const task = {
      id: '550e8400-e29b-41d4-a716-446655440011',
      title: 'Việc từ backup khác tài khoản',
      date: '2026-12-18'
    };

    // Case 1: 404 Not Found (restored JSON on another Google account)
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'Not Found' } }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    await expect(updateTaskEvent('fake-token', 'primary', 'a0missingid', task)).rejects.toMatchObject({
      name: 'GcalApiError',
      status: 404
    });

    // Case 2: Remote event exists in cancelled state -> normalized to GcalApiError(410)
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'a0cancelledid', status: 'cancelled' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    await expect(updateTaskEvent('fake-token', 'primary', 'a0cancelledid', task)).rejects.toSatisfy(
      (err: unknown) => err instanceof GcalApiError && err.status === 410
    );
  });
});
