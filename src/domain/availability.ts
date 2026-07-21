import { z } from 'zod';
import { roomSchema, type Property, type Room } from './hotel';

/**
 * The pure availability logic behind `GET /hotels/:id/rooms` (ADR-0002).
 * Everything here operates on plain domain values with no I/O, so the core
 * rule — per-Night set membership over a half-open Stay window — is
 * exhaustively testable in isolation.
 */

/** A requested Stay window: check-in and (exclusive) check-out, `YYYY-MM-DD`. */
export interface StayWindow {
  checkIn: string;
  checkOut: string;
}

/** One day after an ISO `YYYY-MM-DD` date, computed in UTC to avoid TZ drift. */
function nextDay(date: string): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

/**
 * The occupied Nights of a Stay window: every date in the half-open interval
 * `[checkIn, checkOut)` — check-in up to *but not including* check-out. A
 * one-Night stay yields a single Night; an empty or inverted window yields none.
 */
export function nightsInWindow(window: StayWindow): string[] {
  const nights: string[] = [];
  for (let night = window.checkIn; night < window.checkOut; night = nextDay(night)) {
    nights.push(night);
  }
  return nights;
}

/**
 * Whether a Room can be booked for the whole Stay window: it is available iff
 * *every* Night in `[checkIn, checkOut)` appears in the Room's `available_dates`
 * set (ADR-0002). Per-Night membership, not range containment — a gap in the
 * set correctly fails a window that spans it. A Room with no open dates is
 * never available.
 */
export function isRoomAvailable(room: Room, window: StayWindow): boolean {
  return roomHasNights(room, nightsInWindow(window));
}

/** Whether a Room's open-dates set contains every one of the given Nights. */
function roomHasNights(room: Room, nights: string[]): boolean {
  const open = new Set(room.available_dates);
  return nights.every((night) => open.has(night));
}

/**
 * The availability projection of a Room: its detail plus the pricing derived
 * for the requested Stay window. `available_dates` — the internal source of
 * truth for availability — is dropped; a caller asking "which Rooms are open?"
 * wants the answer and its price, not the raw open-dates set. This Zod schema is
 * the single source of truth for the shape and drives response serialization.
 */
export const availableRoomSchema = roomSchema.omit({ available_dates: true }).extend({
  nights: z.number().int().describe('Number of Nights in the requested Stay window'),
  total_price: z.number().describe('nights × price_per_night for the Stay window'),
});

export type AvailableRoom = z.infer<typeof availableRoomSchema>;

/**
 * Project an available Room to its priced availability shape for `nights`
 * Nights. Fields are listed explicitly (mirroring `toHotelSummary`) so the
 * projection is the single, legible statement of what the availability view
 * exposes — notably dropping the internal `available_dates` set.
 */
function toAvailableRoom(room: Room, nights: number): AvailableRoom {
  return {
    room_id: room.room_id,
    type: room.type,
    bed_type: room.bed_type,
    bed_count: room.bed_count,
    max_occupancy: room.max_occupancy,
    square_footage: room.square_footage,
    price_per_night: room.price_per_night,
    room_amenities: room.room_amenities,
    nights,
    total_price: nights * room.price_per_night,
  };
}

/**
 * The Rooms of a Property that are available for the whole Stay window, each
 * carrying its per-Night rate and the total for the window. Unavailable Rooms
 * are omitted; a Property with none yields an empty array (never an error).
 */
export function roomAvailability(property: Property, window: StayWindow): AvailableRoom[] {
  const nights = nightsInWindow(window);
  return property.rooms
    .filter((room) => roomHasNights(room, nights))
    .map((room) => toAvailableRoom(room, nights.length));
}
