import type { Property } from './hotel';

/**
 * The pure search primitives behind `GET /hotels`. They operate on plain
 * Property arrays with no I/O, so the endpoint's filtering behaviour is
 * exhaustively testable in isolation and — per ADR-0001 — the same predicates
 * could be pushed into SQL if the store ever moves off the in-memory seed.
 */

/**
 * A Property's `price_from`: the lowest `price_per_night` across its Rooms
 * (CONTEXT.md). This is the value a Property is priced by for search and list
 * display, since a Property has no single price of its own. A Property with no
 * Rooms has no rate and yields `Infinity` (it can never satisfy a `max_price`).
 */
export function priceFrom(property: Property): number {
  return property.rooms.reduce(
    (cheapest, room) => (room.price_per_night < cheapest ? room.price_per_night : cheapest),
    Infinity,
  );
}

/** The optional narrowing criteria a client may supply to `GET /hotels`. */
export interface HotelFilters {
  /** Case-insensitive exact city match. */
  city?: string;
  /** Exact star class. */
  starRating?: number;
  /** Inclusive floor on `price_from`. */
  minPrice?: number;
  /** Inclusive ceiling on `price_from`. */
  maxPrice?: number;
}

/**
 * Narrow a catalogue by the supplied filters. Every provided filter must hold
 * (AND); an omitted filter is ignored. Returns a fresh array, never the input.
 */
export function filterHotels(properties: Property[], filters: HotelFilters): Property[] {
  return properties.filter((property) => {
    if (
      filters.city !== undefined &&
      property.address.city.toLowerCase() !== filters.city.toLowerCase()
    ) {
      return false;
    }

    if (filters.starRating !== undefined && property.star_rating !== filters.starRating) {
      return false;
    }

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const price = priceFrom(property);
      // A room-less Property has no bookable rate (`priceFrom` yields Infinity),
      // so it has no price to satisfy *any* bound — exclude it from every
      // price-filtered result, symmetrically on both sides of the band.
      if (!Number.isFinite(price)) return false;
      if (filters.minPrice !== undefined && price < filters.minPrice) return false;
      if (filters.maxPrice !== undefined && price > filters.maxPrice) return false;
    }

    return true;
  });
}
