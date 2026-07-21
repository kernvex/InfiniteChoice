import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { catalogueSchema, type Property } from '../domain/hotel';
import type { HotelRepository } from './hotel-repository';

/** Default location of the catalogue seed, resolved from the project root. */
export function defaultDataPath(): string {
  return resolve(process.cwd(), 'data', 'hotels.json');
}

/**
 * Read and validate the catalogue seed. Validating against the domain schema
 * at load time turns a malformed seed into an immediate, legible failure
 * rather than a runtime surprise deep in a request.
 */
export function loadCatalogue(filePath: string = defaultDataPath()): Property[] {
  const raw = readFileSync(filePath, 'utf-8');
  const parsed: unknown = JSON.parse(raw);
  return catalogueSchema.parse(parsed);
}

/**
 * The in-memory implementation of {@link HotelRepository}: it loads the
 * catalogue once at construction and serves it from memory. An id index makes
 * `findById` O(1). `findAll` returns a fresh array so callers cannot mutate
 * the store's ordering.
 */
export function createInMemoryHotelRepository(
  filePath: string = defaultDataPath(),
): HotelRepository {
  const properties = loadCatalogue(filePath);
  const byId = new Map(properties.map((property) => [property.id, property]));

  return {
    findAll: () => [...properties],
    findById: (id) => byId.get(id),
  };
}
