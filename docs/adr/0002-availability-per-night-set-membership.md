# Availability is per-night set membership over a half-open stay window

A room is available for a requested stay window iff **every night** in the half-open interval `[check_in, check_out)` is present in that room's `available_dates` set. We iterate each night from check-in up to *but not including* check-out and require set membership for all of them.

## Why

The dataset's `available_dates` is a list of **discrete nights**, not a bookable range, and it is deliberately constructed to catch a naive reading:

- **Nights, not days.** A guest occupies the nights *between* check-in and check-out; they leave on the morning of check-out. So a `07-10 → 07-12` stay needs nights `07-10` and `07-11` — **not** `07-12`. Treating check-out as an occupied night would wrongly reject valid stays at the top boundary.
- **Set membership, not range containment.** Because `available_dates` is a set of individual nights, checking membership per night is correct even if a room's dates had gaps (available `07-10` and `07-12` but not `07-11` correctly fails a `07-10 → 07-12` stay). The seed happens to be contiguous, but per-night membership is robust regardless and costs nothing.

A naive `available_dates.includes(check_in)` passes the happy-path demo but is wrong on both counts. Encoding the rule as per-night membership over a half-open interval is the correct model and the clearest signal of understanding the domain.

## Considered options

- **Inclusive check-out (`[check_in, check_out]`)** — rejected: double-counts a night the guest doesn't occupy and breaks the top date boundary.
- **Interpreting `available_dates` as `[min, max]` range containment** — rejected: silently wrong the moment a set has a gap, and misreads the data's shape.

## Edge rulings

- Empty `available_dates` → the room is never available (returned as no availability, not an error).
- `check_out <= check_in` → a nonsensical stay → `400`, not an empty result.
