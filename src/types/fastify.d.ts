import type { HotelRepository } from '../repository/hotel-repository';

declare module 'fastify' {
  interface FastifyInstance {
    /** The catalogue data-source seam (ADR-0001), decorated onto the app. */
    repository: HotelRepository;
  }
}
