import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { propertySchema, type Property } from '../src/domain/hotel';

/**
 * Integration coverage for `GET /hotels/:id` driven through the real app and
 * seed via `app.inject()`: the happy path returns one Property's full detail
 * wrapped as `{ data: ... }` and conforming to the domain schema, and an
 * unknown id renders the standard `404` error envelope.
 */
describe('GET /hotels/:id', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  function get(id: string) {
    return app.inject({ method: 'GET', url: `/hotels/${id}` });
  }

  it("returns one Property's full detail wrapped as { data: ... }", async () => {
    const response = await get('hotel-01');

    expect(response.statusCode).toBe(200);
    const { data } = response.json<{ data: Property }>();

    // Conforms to the full Property schema — description, address, contact,
    // amenities, policies, ratings, and rooms all present and well-typed.
    expect(() => propertySchema.parse(data)).not.toThrow();
    expect(data.id).toBe('hotel-01');
    expect(data.rooms.length).toBeGreaterThan(0);
  });

  it('renders the standard 404 envelope for an unknown id', async () => {
    const response = await get('hotel-does-not-exist');

    expect(response.statusCode).toBe(404);
    const body = response.json<{ error: { code: string; message: string } }>();
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.message).toContain('hotel-does-not-exist');
  });
});
