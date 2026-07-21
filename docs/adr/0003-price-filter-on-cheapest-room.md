# Price filtering uses the property's cheapest room and ignores date availability

The brief asks to filter properties by price, but a property has no price of its own — only its rooms do. We define a derived `price_from` = the minimum `price_per_night` across a property's rooms, and filter on it with optional `min_price` / `max_price` query parameters. Price filtering deliberately does **not** consider whether rooms are available on any given dates.

## Why

- **Cheapest room = "from $X."** Travel products universally express a property's price as "from $X/night," which maps to the user's mental model ("show me hotels under $150"). Filtering on the minimum room rate is the least-surprising interpretation.
- **Two params over a combined string.** `min_price` / `max_price` (each optional) avoids bespoke parsing of a `"100-200"` string, validates cleanly as numbers, and lets either bound be used alone.
- **Independent of availability by design.** `GET /hotels` is a discovery surface — "what exists in my budget" — and should return a property regardless of whether its rooms are open on particular dates. Date-based availability is the job of `GET /hotels/:id/rooms`. Coupling price discovery to availability would make the catalogue's results depend on dates the search endpoint doesn't even take.

## Consequences

- A property whose only room has no open dates still appears in price-filtered `/hotels` results, because it still has a listed nightly rate. Availability is resolved later, per-property, on the rooms endpoint.
- `price_from` is also returned in the list projection, so a client can display "from $X" without a second call.
- `min_price > max_price` is contradictory input → `400`.
- A room-less property has no `price_from` (the primitive yields `Infinity`), so it has no price to satisfy *any* bound and is excluded from every price-filtered result — symmetrically on both the `min_price` floor and the `max_price` ceiling, not just the ceiling. (The seed has no room-less properties; this is a defensive-path guarantee.)
