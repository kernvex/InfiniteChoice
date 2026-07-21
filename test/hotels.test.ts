import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { hotelSummarySchema, type HotelSummary } from '../src/domain/hotel-summary';

/**
 * Integration coverage for `GET /hotels` driven through the real app and seed
 * via `app.inject()`, including response-schema conformance of the summary
 * projection and the validation boundaries (star range, price band).
 */
describe('GET /hotels', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  function get(query = '') {
    return app.inject({ method: 'GET', url: `/hotels${query}` });
  }

  it('returns every Property wrapped as { data: [...] }', async () => {
    const response = await get();

    expect(response.statusCode).toBe(200);
    const body = response.json<{ data: HotelSummary[] }>();
    expect(body.data).toHaveLength(40);
  });

  it('projects each Property to the summary shape and nothing more', async () => {
    const response = await get();
    const [first] = response.json<{ data: HotelSummary[] }>().data;

    expect(first).toBeDefined();
    // Conforms to the summary schema...
    expect(() => hotelSummarySchema.parse(first)).not.toThrow();
    // ...and carries exactly the summary keys — no over-fetched detail leaks.
    expect(Object.keys(first ?? {}).sort()).toEqual(
      [
        'city',
        'country',
        'id',
        'name',
        'overall_rating',
        'price_from',
        'review_count',
        'star_rating',
      ].sort(),
    );
  });

  it('filters by city, case-insensitively and exactly', async () => {
    const response = await get('?city=chicago');
    const body = response.json<{ data: HotelSummary[] }>();

    expect(response.statusCode).toBe(200);
    expect(body.data).toHaveLength(4);
    expect(body.data.every((h) => h.city === 'Chicago')).toBe(true);
  });

  it('does not match a city as a substring', async () => {
    // "York" must not surface the four "New York" Properties.
    const response = await get('?city=York');

    expect(response.statusCode).toBe(200);
    expect(response.json<{ data: HotelSummary[] }>().data).toHaveLength(0);
  });

  it('filters by exact star_rating', async () => {
    const response = await get('?star_rating=5');
    const body = response.json<{ data: HotelSummary[] }>();

    expect(response.statusCode).toBe(200);
    expect(body.data).toHaveLength(10);
    expect(body.data.every((h) => h.star_rating === 5)).toBe(true);
  });

  it('rejects a star_rating outside 1–5 with 400', async () => {
    const tooHigh = await get('?star_rating=6');
    const tooLow = await get('?star_rating=0');

    expect(tooHigh.statusCode).toBe(400);
    expect(tooLow.statusCode).toBe(400);
    expect(tooHigh.json<{ error: { code: string } }>().error.code).toBe('VALIDATION_ERROR');
  });

  it('filters by a min/max price band over price_from', async () => {
    const response = await get('?min_price=100&max_price=150');
    const body = response.json<{ data: HotelSummary[] }>();

    expect(response.statusCode).toBe(200);
    // A price-banded result must have a concrete rate — a room-less Property
    // (null price_from) can never satisfy the band.
    expect(
      body.data.every((h) => h.price_from !== null && h.price_from >= 100 && h.price_from <= 150),
    ).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  it('rejects min_price greater than max_price with 400', async () => {
    const response = await get('?min_price=300&max_price=100');

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: { code: string } }>().error.code).toBe('VALIDATION_ERROR');
  });

  it('combines filters with AND', async () => {
    const response = await get('?city=Chicago&star_rating=5');
    const body = response.json<{ data: HotelSummary[] }>();

    expect(response.statusCode).toBe(200);
    expect(body.data.every((h) => h.city === 'Chicago' && h.star_rating === 5)).toBe(true);
  });

  it('returns 200 with an empty data array when nothing matches', async () => {
    const response = await get('?city=Atlantis');

    expect(response.statusCode).toBe(200);
    expect(response.json<{ data: HotelSummary[] }>().data).toEqual([]);
  });
});
