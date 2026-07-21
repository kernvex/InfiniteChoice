import { describe, expect, it } from 'vitest';
import type { Property, Room } from '../src/domain/hotel';
import { isRoomAvailable, roomAvailability } from '../src/domain/availability';

/**
 * Unit coverage for the availability rule (ADR-0002): a Room is available for a
 * Stay window iff *every* Night in the half-open interval `[check_in, check_out)`
 * is present in the Room's `available_dates` set. These tests exercise the
 * subtleties the seed is built to catch — Nights vs. days, the upper date
 * boundary, empty open-dates, and per-Night membership vs. range containment.
 */

/** Build a Room with the given open Nights; other fields are irrelevant here. */
function makeRoom(available_dates: string[], overrides: Partial<Room> = {}): Room {
  return {
    room_id: 'room-1',
    type: 'Standard',
    bed_type: 'Queen',
    bed_count: 1,
    max_occupancy: 2,
    square_footage: 300,
    price_per_night: 100,
    room_amenities: [],
    available_dates,
    ...overrides,
  };
}

/** Build a Property wrapping the given Rooms; other fields are irrelevant here. */
function makeProperty(rooms: Room[]): Property {
  return {
    id: 'hotel-x',
    name: 'Test Property',
    description: 'A place',
    star_rating: 4,
    overall_rating: 4.2,
    review_count: 10,
    address: { street: '1 St', city: 'Testville', state: 'TS', zip_code: '00000', country: 'US' },
    contact: { phone: '000', email: 'a@b.c' },
    amenities: [],
    policies: { check_in_time: '15:00', check_out_time: '11:00', cancellation: 'flexible' },
    rooms,
  };
}

describe('isRoomAvailable', () => {
  it('requires the Nights in [check_in, check_out), not the check-out day', () => {
    // A 07-10 → 07-12 stay occupies Nights 07-10 and 07-11 — the guest leaves
    // on the morning of 07-12, so that date must NOT be required.
    const room = makeRoom(['2026-07-10', '2026-07-11']);
    expect(isRoomAvailable(room, { checkIn: '2026-07-10', checkOut: '2026-07-12' })).toBe(true);
  });

  it('needs only the single Night of a one-night stay', () => {
    // 07-10 → 07-11 occupies just Night 07-10.
    const room = makeRoom(['2026-07-10']);
    expect(isRoomAvailable(room, { checkIn: '2026-07-10', checkOut: '2026-07-11' })).toBe(true);

    // ...and a Room without that Night is unavailable for it.
    const other = makeRoom(['2026-07-11']);
    expect(isRoomAvailable(other, { checkIn: '2026-07-10', checkOut: '2026-07-11' })).toBe(false);
  });

  it('is never available when its open-dates set is empty', () => {
    const room = makeRoom([]);
    expect(isRoomAvailable(room, { checkIn: '2026-07-10', checkOut: '2026-07-11' })).toBe(false);
  });

  it('handles the upper date boundary: 07-14 is a bookable Night, not a check-out day', () => {
    // 07-14 is the seed's last open Night. A 07-14 → 07-15 stay needs it...
    const room = makeRoom(['2026-07-14']);
    expect(isRoomAvailable(room, { checkIn: '2026-07-14', checkOut: '2026-07-15' })).toBe(true);

    // ...while a 07-13 → 07-14 stay needs only 07-13, since 07-14 is the
    // (non-occupied) check-out day.
    const upTo14 = makeRoom(['2026-07-13']);
    expect(isRoomAvailable(upTo14, { checkIn: '2026-07-13', checkOut: '2026-07-14' })).toBe(true);
  });

  it('uses per-Night membership, not range containment (a gapped set fails)', () => {
    // Open 07-10 and 07-12 but NOT 07-11. A 07-10 → 07-12 stay needs 07-11,
    // so it must fail even though both endpoints are open.
    const gapped = makeRoom(['2026-07-10', '2026-07-12']);
    expect(isRoomAvailable(gapped, { checkIn: '2026-07-10', checkOut: '2026-07-12' })).toBe(false);
  });
});

describe('roomAvailability', () => {
  it('returns only available Rooms, each priced for the Stay window', () => {
    const available = makeRoom(['2026-07-10', '2026-07-11'], {
      room_id: 'r-ok',
      price_per_night: 100,
    });
    const unavailable = makeRoom(['2026-07-10'], { room_id: 'r-no', price_per_night: 50 });
    const property = makeProperty([available, unavailable]);

    const result = roomAvailability(property, { checkIn: '2026-07-10', checkOut: '2026-07-12' });

    // Only the Room open for both Nights survives.
    expect(result.map((room) => room.room_id)).toEqual(['r-ok']);
    const [room] = result;
    expect(room?.nights).toBe(2);
    expect(room?.price_per_night).toBe(100);
    expect(room?.total_price).toBe(200); // 2 nights × 100
    // The internal open-dates set is not leaked in the availability projection.
    expect(room).not.toHaveProperty('available_dates');
  });

  it('returns [] when no Room is available for the window', () => {
    const property = makeProperty([makeRoom([])]);
    expect(roomAvailability(property, { checkIn: '2026-07-10', checkOut: '2026-07-11' })).toEqual([]);
  });
});
