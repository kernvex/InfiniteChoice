import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { availableRoomSchema, type AvailableRoom } from '../src/domain/availability';

/**
 * Integration coverage for `GET /hotels/:id/rooms` driven through the real app
 * and seed via `app.inject()`: the happy path returns the Rooms available for a
 * Stay window with per-Night and total pricing and the window echoed as
 * metadata, and the required-parameter, ordering, and unknown-id failure paths
 * render the standard envelopes.
 *
 * hotel-01 seed: room-01a (rate 299, open 07-10..07-12), room-01b (rate 199,
 * open 07-10..07-11).
 */
interface RoomsResponse {
  data: AvailableRoom[];
  meta: { check_in: string; check_out: string; nights: number };
}

describe('GET /hotels/:id/rooms', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  function get(id: string, query = '') {
    return app.inject({ method: 'GET', url: `/hotels/${id}/rooms${query}` });
  }

  it('returns the available Rooms priced for the Stay window, with the window echoed', async () => {
    // 07-10 → 07-12 occupies Nights 07-10 and 07-11 — both hotel-01 Rooms are open.
    const response = await get('hotel-01', '?check_in=2026-07-10&check_out=2026-07-12');

    expect(response.statusCode).toBe(200);
    const body = response.json<RoomsResponse>();

    expect(body.meta).toEqual({ check_in: '2026-07-10', check_out: '2026-07-12', nights: 2 });
    expect(body.data).toHaveLength(2);
    body.data.forEach((room) => expect(() => availableRoomSchema.parse(room)).not.toThrow());

    const roomA = body.data.find((room) => room.room_id === 'room-01a');
    expect(roomA?.nights).toBe(2);
    expect(roomA?.price_per_night).toBe(299);
    expect(roomA?.total_price).toBe(598); // 2 nights × 299
    // The internal open-dates set is not leaked.
    expect(roomA).not.toHaveProperty('available_dates');
  });

  it('returns only Rooms open for every Night (per-Night membership)', async () => {
    // 07-10 → 07-13 adds Night 07-12, which only room-01a is open for.
    const response = await get('hotel-01', '?check_in=2026-07-10&check_out=2026-07-13');

    expect(response.statusCode).toBe(200);
    const body = response.json<RoomsResponse>();
    expect(body.data.map((room) => room.room_id)).toEqual(['room-01a']);
    expect(body.data[0]?.total_price).toBe(897); // 3 nights × 299
    expect(body.meta.nights).toBe(3);
  });

  it('returns 200 with an empty data array when no Room is available', async () => {
    // No hotel-01 Room is open for Night 07-13.
    const response = await get('hotel-01', '?check_in=2026-07-13&check_out=2026-07-14');

    expect(response.statusCode).toBe(200);
    const body = response.json<RoomsResponse>();
    expect(body.data).toEqual([]);
    expect(body.meta).toEqual({ check_in: '2026-07-13', check_out: '2026-07-14', nights: 1 });
  });

  it('renders the standard 404 envelope for an unknown Property id', async () => {
    const response = await get('hotel-nope', '?check_in=2026-07-10&check_out=2026-07-11');

    expect(response.statusCode).toBe(404);
    expect(response.json<{ error: { code: string } }>().error.code).toBe('NOT_FOUND');
  });

  it('rejects a missing check_in or check_out with 400', async () => {
    const noOut = await get('hotel-01', '?check_in=2026-07-10');
    const none = await get('hotel-01');

    expect(noOut.statusCode).toBe(400);
    expect(none.statusCode).toBe(400);
    expect(noOut.json<{ error: { code: string } }>().error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a malformed date with 400', async () => {
    const response = await get('hotel-01', '?check_in=not-a-date&check_out=2026-07-11');

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: { code: string } }>().error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects check_out on or before check_in with 400', async () => {
    const inverted = await get('hotel-01', '?check_in=2026-07-12&check_out=2026-07-10');
    const equal = await get('hotel-01', '?check_in=2026-07-10&check_out=2026-07-10');

    expect(inverted.statusCode).toBe(400);
    expect(equal.statusCode).toBe(400);
    expect(inverted.json<{ error: { code: string } }>().error.code).toBe('VALIDATION_ERROR');
  });
});
