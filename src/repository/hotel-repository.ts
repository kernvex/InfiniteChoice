import type { Property } from '../domain/hotel';

/**
 * The data-source seam (ADR-0001). Services depend on this interface, never
 * on the JSON seed directly, so swapping the in-memory store for a
 * Postgres/SQLite-backed one touches only the implementation of this contract.
 */
export interface HotelRepository {
  /** Every Property in the catalogue. */
  findAll(): Property[];
  /** A single Property by id, or `undefined` if no such Property exists. */
  findById(id: string): Property | undefined;
}
