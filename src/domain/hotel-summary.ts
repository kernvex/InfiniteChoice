import { z } from 'zod';
import type { Property } from './hotel';
import { priceFrom } from './search';

/**
 * The compact list projection returned by `GET /hotels`: just enough for a
 * client to render a result card (id, name, location, ratings, and the derived
 * `price_from`) without over-fetching a Property's full detail. This Zod schema
 * is the single source of truth for the projection's shape — it drives response
 * serialization and Swagger documentation alike.
 */
export const hotelSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  country: z.string(),
  star_rating: z.number().int(),
  overall_rating: z.number(),
  review_count: z.number().int(),
  price_from: z.number().describe("Lowest nightly rate across the Property's Rooms"),
});

export type HotelSummary = z.infer<typeof hotelSummarySchema>;

/** Project a full Property down to its list summary. */
export function toHotelSummary(property: Property): HotelSummary {
  return {
    id: property.id,
    name: property.name,
    city: property.address.city,
    country: property.address.country,
    star_rating: property.star_rating,
    overall_rating: property.overall_rating,
    review_count: property.review_count,
    price_from: priceFrom(property),
  };
}
