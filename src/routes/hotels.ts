import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { filterHotels } from '../domain/search';
import { hotelSummarySchema, toHotelSummary } from '../domain/hotel-summary';

/**
 * Query criteria for `GET /hotels`. Each filter is optional; numeric params are
 * coerced from the query string and bounded at the boundary, so out-of-range
 * input (a star outside 1–5, a negative price, an inverted price band) is
 * rejected as a `400` before any catalogue work runs. `city` is matched
 * case-insensitively and exactly in the domain layer, not here.
 */
const hotelQuerySchema = z
  .object({
    city: z.string().optional(),
    star_rating: z.coerce.number().int().min(1).max(5).optional(),
    min_price: z.coerce.number().min(0).optional(),
    max_price: z.coerce.number().min(0).optional(),
  })
  .refine(
    (query) =>
      query.min_price === undefined ||
      query.max_price === undefined ||
      query.min_price <= query.max_price,
    { message: 'min_price must not exceed max_price', path: ['min_price'] },
  );

const hotelListResponseSchema = z.object({ data: z.array(hotelSummarySchema) });

/** `GET /hotels` — list Properties as summaries, narrowed by optional filters. */
export const hotelRoutes: FastifyPluginAsyncZod = (app) => {
  app.get(
    '/hotels',
    {
      schema: {
        tags: ['hotels'],
        summary: 'Search and filter Properties',
        description:
          'List Properties as compact summaries, optionally narrowed by city ' +
          '(case-insensitive exact match), star rating, and a price band over ' +
          "each Property's price_from. Filters combine with AND.",
        querystring: hotelQuerySchema,
        response: { 200: hotelListResponseSchema },
      },
    },
    (request) => {
      const { city, star_rating, min_price, max_price } = request.query;

      const matches = filterHotels(app.repository.findAll(), {
        city,
        starRating: star_rating,
        minPrice: min_price,
        maxPrice: max_price,
      });

      return { data: matches.map(toHotelSummary) };
    },
  );

  return Promise.resolve();
};
