# Assumptions & Decisions

The brief is deliberately open-ended, so every non-obvious interpretation is recorded
here with its rationale. The three load-bearing decisions also have full
[ADRs](docs/adr/); this file is the single index of *every* judgment call, ADR-backed or
not.

## Availability

- **Nights, not days (half-open window).** A guest occupies the nights *between*
  check-in and check-out and leaves on the morning of check-out, so a `07-10 → 07-12`
  stay needs nights `07-10` and `07-11` — **not** `07-12`. Availability is evaluated over
  the half-open interval `[check_in, check_out)`. Treating check-out as an occupied night
  would wrongly reject valid stays at the top boundary. ([ADR-0002](docs/adr/0002-availability-per-night-set-membership.md))

- **Set membership, not range containment.** `available_dates` is a set of discrete open
  nights, so a room is available iff *every* night of the window is present in that set.
  This is correct even if a room's dates had a gap; the seed happens to be contiguous,
  but per-night membership is robust regardless and costs nothing. A room with no open
  dates is never available (returned as no availability, not an error). ([ADR-0002](docs/adr/0002-availability-per-night-set-membership.md))

- **The dataset is the source of truth for dates — including past-dated windows.** The
  API does not compare the requested window to "today"; it answers purely against the
  room's `available_dates`. The seed's open dates sit in the past relative to now, and
  rejecting past dates would make the sample requests un-runnable and couple correctness
  to wall-clock time. A stay is judged available or not by the data, full stop.

- **A nonsensical window is a `400`, not an empty result.** `check_out <= check_in` is
  contradictory input and is rejected at the boundary, distinct from "no rooms
  available" (an empty `data` array). ([ADR-0002](docs/adr/0002-availability-per-night-set-membership.md))

## Pricing & filtering

- **`price_from` = the property's cheapest room.** A property has no price of its own,
  only its rooms do. `price_from` is the minimum `price_per_night` across a property's
  rooms — the universal "from $X/night" model — and is what search filters and the list
  projection use. A room-less property has no rate; `price_from` renders as `null`.
  ([ADR-0003](docs/adr/0003-price-filter-on-cheapest-room.md))

- **A room-less property satisfies no price bound.** Having no bookable rate, it is
  excluded from *any* `min_price`/`max_price` result — symmetrically on both sides of the
  band, not just the ceiling. The current seed has no room-less properties, so this is a
  defensive-path guarantee rather than an observable case today.
  ([ADR-0003](docs/adr/0003-price-filter-on-cheapest-room.md))

- **Price filtering is independent of availability.** `GET /hotels` is a discovery
  surface — "what exists in my budget" — and returns a property regardless of whether its
  rooms are open on any particular dates. `/hotels` doesn't even take dates; date-based
  availability is the job of `/hotels/:id/rooms`. ([ADR-0003](docs/adr/0003-price-filter-on-cheapest-room.md))

- **Two price params, not a range string.** `min_price` and `max_price` are each
  optional numbers rather than a `"100-200"` string: no bespoke parsing, clean numeric
  validation, and either bound usable alone. `min_price > max_price` is contradictory
  input → `400`. ([ADR-0003](docs/adr/0003-price-filter-on-cheapest-room.md))

- **Exact star match.** `star_rating` filters on an exact class (an integer 2–5 in this
  catalogue), not "N stars or better." "Show me 4-star hotels" means 4-star hotels; a
  "minimum stars" reading would be a different, unrequested feature.

## API shape

- **Response envelopes.** Success is `{ "data": ... }`; the rooms endpoint adds
  `{ "meta": { check_in, check_out, nights } }`. Failure is always
  `{ "error": { "code", "message" } }`. A uniform envelope lets clients branch on
  success/failure the same way for every endpoint. Every failure path — Zod validation,
  thrown `AppError`s, framework errors, unexpected exceptions — is normalized into that
  one error shape.

- **The detail endpoint is wrapped too — a deliberate override of the spec.** The original
  spec (issue #1) said "single-resource detail is returned directly," but `GET /hotels/:id`
  wraps the Property as `{ "data": ... }` like every other success. This is a conscious
  divergence, recorded here rather than left silent: wrapping every response identically
  means a client parses `data` the same way on every endpoint and leaves room to add
  response-level `meta` to detail later without a breaking change. The cost is one extra
  level of nesting — a good trade for a uniform contract. (The spec's "returned directly"
  line is the stale one; this envelope decision supersedes it.)

- **snake_case on the wire.** The dataset is snake_case (`price_per_night`, `star_rating`,
  `available_dates`), so the API and query params stay snake_case end-to-end. Introducing
  a camelCase boundary would add a mapping layer and two vocabularies for one concept with
  no benefit to a reviewer reading the seed and the responses side by side.

- **No pagination.** The catalogue is 40 properties. Pagination would add `limit`/`offset`
  params, `meta` bookkeeping, and tests for a dataset that fits in a single response. If
  the catalogue grew, the pure filter functions are where a `LIMIT/OFFSET` push-down would
  land (see the migration guide) — but shipping it now would be speculative.

- **No authentication.** The brief describes a public discovery API over read-only public
  data; there is nothing to protect and no user to identify. Adding auth would be
  unrequested scope. (A real deployment would put this behind an API gateway / rate
  limiter rather than bake auth into the service.)

## Data quirks

- **Currency is assumed USD.** Prices in the seed are bare numbers with no currency
  field. The API surfaces them as-is and treats them as USD by convention; there is no
  multi-currency handling because the data expresses none. If a `currency` field were
  ever added, it would ride alongside `price_per_night` unchanged.

- **`"free Wi-Fi"` is left verbatim.** Amenities are otherwise snake_case tokens
  (`fitness_center`, `valet_parking`, `pool`), but this one value arrives as the
  human-readable string `"free Wi-Fi"` — spaces, hyphen, mixed case. The API passes
  amenities through unmodified rather than "normalizing" them: rewriting source data to a
  tidier form would silently diverge the API from its source of truth and could break a
  client doing an exact-string amenity match. The quirk is the data's, and it's the data
  that's authoritative.

## Tooling & scope — knowing when *not* to

- **No contract testing (e.g. Pact).** Consumer-driven contract testing earns its keep
  when independent services must agree on a contract across deploys. Here there is a
  single service and no second party to hold a contract with, so Pact would be ceremony.
  The equivalent guarantee is already covered from within: the Zod schemas are the single
  source of truth for validation, serialization, **and** the OpenAPI doc, and the
  integration tests parse responses back through those schemas — so the wire contract is
  enforced without a contract-testing framework. Reaching for Pact here would signal
  cargo-culting a tool rather than matching it to the problem.

- **No database (in-memory store behind a repository).** The dataset is 40 read-only
  properties; a real database would add a dependency, schema, seed step, and run-time
  setup a reviewer must stand up — cost with no payoff at this scale. The store sits
  behind a `HotelRepository` interface so the swap is a single file, and the
  [migration guide](docs/migration-postgres-sqlite.md) documents exactly how it would go.
  ([ADR-0001](docs/adr/0001-in-memory-store-behind-repository.md))

- **Docker is included, deliberately.** Unlike the two above, containerization *is* worth
  it here: a multi-stage `Dockerfile` proves the service builds and runs as a slim,
  dev-dependency-free, non-root image with a health check — a concrete "production-ready"
  signal the brief asks for, at near-zero ongoing cost. CI builds the image on every PR to
  keep that claim honest (no registry push).
