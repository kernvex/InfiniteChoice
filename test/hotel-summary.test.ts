import { describe, expect, it } from 'vitest';
import type { Property, Room } from '../src/domain/hotel';
import { hotelSummarySchema, toHotelSummary } from '../src/domain/hotel-summary';

/**
 * Unit tests for the list projection. A room-less Property has no bookable
 * rate, so its `price_from` must render as null rather than the `Infinity`
 * the filter primitive uses internally — which would serialize to JSON `null`
 * and violate the response schema.
 */

function makeRoom(price: number): Room {
  return {
    room_id: `room-${price}`,
    type: 'Standard',
    bed_type: 'Queen',
    bed_count: 1,
    max_occupancy: 2,
    square_footage: 300,
    price_per_night: price,
    room_amenities: [],
    available_dates: [],
  };
}

function makeProperty(roomPrices: number[]): Property {
  return {
    id: 'hotel-x',
    name: 'Test Property',
    description: 'A property built for tests.',
    star_rating: 4,
    overall_rating: 4.5,
    review_count: 100,
    address: {
      street: '1 Test St',
      city: 'Chicago',
      state: 'IL',
      zip_code: '00000',
      country: 'USA',
    },
    contact: { phone: '000', email: 'a@b.c' },
    amenities: [],
    policies: { check_in_time: '15:00', check_out_time: '11:00', cancellation: 'flexible' },
    rooms: roomPrices.map(makeRoom),
  };
}

describe('toHotelSummary', () => {
  it('projects price_from as the cheapest Room rate', () => {
    expect(toHotelSummary(makeProperty([299, 199, 249])).price_from).toBe(199);
  });

  it('projects price_from as null for a room-less Property', () => {
    expect(toHotelSummary(makeProperty([])).price_from).toBeNull();
  });

  it('produces a summary the response schema accepts for a room-less Property', () => {
    expect(() => hotelSummarySchema.parse(toHotelSummary(makeProperty([])))).not.toThrow();
  });
});
