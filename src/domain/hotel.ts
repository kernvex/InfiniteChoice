import { z } from 'zod';

/**
 * Domain schemas for the Property catalogue.
 *
 * These Zod schemas are the single source of truth for the shape of a
 * Property and its Rooms: they validate the seed at load time (proving the
 * data matches our model) and their inferred types are the domain models the
 * rest of the app programs against. Vocabulary follows CONTEXT.md.
 */

export const addressSchema = z.object({
  street: z.string(),
  city: z.string(),
  state: z.string(),
  zip_code: z.string(),
  country: z.string(),
});

export const contactSchema = z.object({
  phone: z.string(),
  email: z.string(),
});

export const policiesSchema = z.object({
  check_in_time: z.string(),
  check_out_time: z.string(),
  cancellation: z.string(),
});

/** A bookable Room *type* within a Property, with its own rate and open dates. */
export const roomSchema = z.object({
  room_id: z.string(),
  type: z.string(),
  bed_type: z.string(),
  bed_count: z.number().int(),
  max_occupancy: z.number().int(),
  square_footage: z.number(),
  price_per_night: z.number(),
  room_amenities: z.array(z.string()),
  /** The discrete set of open Nights for this Room (source of truth for availability). */
  available_dates: z.array(z.string()),
});

/** A hotel — the top-level entity of the catalogue. */
export const propertySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  star_rating: z.number().int(),
  overall_rating: z.number(),
  review_count: z.number().int(),
  address: addressSchema,
  contact: contactSchema,
  amenities: z.array(z.string()),
  policies: policiesSchema,
  rooms: z.array(roomSchema),
});

export const catalogueSchema = z.array(propertySchema);

export type Address = z.infer<typeof addressSchema>;
export type Contact = z.infer<typeof contactSchema>;
export type Policies = z.infer<typeof policiesSchema>;
export type Room = z.infer<typeof roomSchema>;
export type Property = z.infer<typeof propertySchema>;
