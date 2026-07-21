import { describe, expect, it } from 'vitest';
import { createInMemoryHotelRepository } from '../src/repository/in-memory-hotel-repository';

describe('InMemoryHotelRepository', () => {
  const repository = createInMemoryHotelRepository();

  it('loads all 40 Properties from the catalogue seed', () => {
    const properties = repository.findAll();

    expect(properties).toHaveLength(40);
  });

  it('exposes typed Property/Room domain models', () => {
    const [property] = repository.findAll();

    expect(property).toBeDefined();
    expect(property?.id).toBe('hotel-01');
    expect(property?.rooms.length).toBeGreaterThan(0);
    expect(property?.rooms[0]?.price_per_night).toBeTypeOf('number');
    expect(property?.rooms[0]?.available_dates).toBeInstanceOf(Array);
  });

  it('finds a Property by id', () => {
    const property = repository.findById('hotel-02');

    expect(property?.name).toBe('The Chicago Riverfront Inn');
  });

  it('returns undefined for an unknown Property id', () => {
    expect(repository.findById('does-not-exist')).toBeUndefined();
  });
});
