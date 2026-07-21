import { describe, expect, it } from 'vitest';
import type { Property, Room } from '../src/domain/hotel';
import { filterHotels, priceFrom } from '../src/domain/search';

/**
 * Unit tests for the pure search primitives. Fixtures are hand-built rather
 * than drawn from the seed so each case isolates exactly one behaviour and the
 * boundaries are unambiguous.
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

function makeProperty(overrides: {
  id?: string;
  city?: string;
  country?: string;
  starRating?: number;
  roomPrices?: number[];
}): Property {
  return {
    id: overrides.id ?? 'hotel-x',
    name: 'Test Property',
    description: 'A property built for tests.',
    star_rating: overrides.starRating ?? 4,
    overall_rating: 4.5,
    review_count: 100,
    address: {
      street: '1 Test St',
      city: overrides.city ?? 'Chicago',
      state: 'IL',
      zip_code: '00000',
      country: overrides.country ?? 'USA',
    },
    contact: { phone: '000', email: 'a@b.c' },
    amenities: [],
    policies: { check_in_time: '15:00', check_out_time: '11:00', cancellation: 'flexible' },
    rooms: (overrides.roomPrices ?? [200]).map(makeRoom),
  };
}

describe('priceFrom', () => {
  it('returns the nightly rate of a single-Room Property', () => {
    expect(priceFrom(makeProperty({ roomPrices: [149] }))).toBe(149);
  });

  it('returns the cheapest Room across a multi-Room Property', () => {
    expect(priceFrom(makeProperty({ roomPrices: [299, 199, 249] }))).toBe(199);
  });

  it('is independent of Room ordering', () => {
    expect(priceFrom(makeProperty({ roomPrices: [199, 299] }))).toBe(
      priceFrom(makeProperty({ roomPrices: [299, 199] })),
    );
  });

  it('yields Infinity for a Property with no Rooms, so it satisfies neither price bound', () => {
    const roomless = makeProperty({ roomPrices: [] });

    expect(priceFrom(roomless)).toBe(Infinity);
    // A Property with no bookable rate has no price, so it must be excluded by
    // any price filter — the max_price ceiling *and* the min_price floor.
    expect(filterHotels([roomless], { maxPrice: 1000 })).toEqual([]);
    expect(filterHotels([roomless], { minPrice: 1000 })).toEqual([]);
    expect(filterHotels([roomless], { minPrice: 0 })).toEqual([]);
    expect(filterHotels([roomless], { minPrice: 100, maxPrice: 500 })).toEqual([]);
  });
});

describe('filterHotels', () => {
  const chicago = makeProperty({ id: 'a', city: 'Chicago', starRating: 4, roomPrices: [150] });
  const newYork = makeProperty({ id: 'b', city: 'New York', starRating: 5, roomPrices: [300] });
  const york = makeProperty({ id: 'c', city: 'York', starRating: 3, roomPrices: [90] });
  const catalogue = [chicago, newYork, york];

  it('returns every Property when no filters are supplied', () => {
    expect(filterHotels(catalogue, {})).toEqual(catalogue);
  });

  it('matches city case-insensitively', () => {
    expect(filterHotels(catalogue, { city: 'chicago' })).toEqual([chicago]);
    expect(filterHotels(catalogue, { city: 'CHICAGO' })).toEqual([chicago]);
  });

  it('matches city exactly, not as a substring', () => {
    // "York" must not match "New York".
    expect(filterHotels(catalogue, { city: 'York' })).toEqual([york]);
  });

  it('matches star_rating exactly', () => {
    expect(filterHotels(catalogue, { starRating: 5 })).toEqual([newYork]);
    expect(filterHotels(catalogue, { starRating: 2 })).toEqual([]);
  });

  it('applies min_price against price_from inclusively', () => {
    // york=90, chicago=150, newYork=300. Floor of 150 keeps chicago and newYork.
    expect(filterHotels(catalogue, { minPrice: 150 })).toEqual([chicago, newYork]);
  });

  it('applies max_price against price_from inclusively', () => {
    // Ceiling of 150 keeps york and chicago.
    expect(filterHotels(catalogue, { maxPrice: 150 })).toEqual([chicago, york]);
  });

  it('applies a min/max price band over price_from', () => {
    expect(filterHotels(catalogue, { minPrice: 100, maxPrice: 200 })).toEqual([chicago]);
  });

  it('prices a Property by its cheapest Room, not its dearest', () => {
    const mixed = makeProperty({ id: 'd', city: 'Austin', roomPrices: [500, 120] });
    // Cheapest room is 120, so a max_price of 200 must keep it.
    expect(filterHotels([mixed], { maxPrice: 200 })).toEqual([mixed]);
  });

  it('combines city, star, and price filters with AND', () => {
    expect(
      filterHotels(catalogue, { city: 'chicago', starRating: 4, minPrice: 100, maxPrice: 200 }),
    ).toEqual([chicago]);
    // Same filters but a star mismatch yields nothing.
    expect(
      filterHotels(catalogue, { city: 'chicago', starRating: 5, minPrice: 100, maxPrice: 200 }),
    ).toEqual([]);
  });

  it('returns an empty array when nothing matches', () => {
    expect(filterHotels(catalogue, { city: 'Nowhere' })).toEqual([]);
  });

  it('does not mutate or share the input array', () => {
    const result = filterHotels(catalogue, {});
    expect(result).not.toBe(catalogue);
  });
});
