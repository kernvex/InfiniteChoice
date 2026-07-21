# In-memory data store behind a repository interface

The catalogue is 40 properties supplied as a static JSON seed, and the brief treats a database as optional ("if applicable"). We load `data/hotels.json` into memory at startup and serve it through a `HotelRepository` interface, rather than standing up a real database.

## Why

- The dataset is tiny and read-only for this exercise; a database would add a dependency, schema, seed step, and run-time setup a reviewer would have to stand up — cost with no payoff at this scale.
- The three-hour budget is better spent on API design, the availability logic, and tests (the things being graded) than on migrations.

## The seam

Services depend on the `HotelRepository` interface, never on the JSON directly. Swapping the in-memory implementation for a Postgres- or SQLite-backed one touches a single file and no domain or route code. A dedicated [migration guide](../migration-postgres-sqlite.md) documents exactly how that swap would go, so the design intent — "this is data-source-agnostic" — is visible even though only the in-memory implementation ships.

## Consequences

- Filtering happens in application code over an in-memory array. In a real store, filters like city/star/price would push down into SQL/indexes; the pure filter functions are written so that move is mechanical.
- No persistence: the data is reloaded from the seed on every start. Acceptable — the catalogue is immutable in this exercise.
