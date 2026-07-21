# Hotel Discovery

The domain of finding and exploring hotels: searching a catalogue of properties, viewing a property's details, and checking which rooms are open for a set of travel dates. This glossary fixes the vocabulary the API and code use so the same concept always has the same name.

## Language

**Property**:
A hotel — a lodging establishment with an address, amenities, ratings, policies, and one or more rooms. The top-level entity of the catalogue.
_Avoid_: Listing, venue, accommodation

**Room**:
A bookable room *type* within a property (e.g. "Deluxe King Room"), carrying its own nightly rate, occupancy, amenities, and availability. Not a physical unit or a single reservation.
_Avoid_: Room type (as a separate term), unit, suite

**Stay window**:
The requested travel interval, expressed as a check-in and check-out date. It is **half-open**: the nights occupied run from check-in up to *but not including* check-out.
_Avoid_: Date range, booking period, reservation dates

**Night**:
A single occupied date within a stay window. A stay window of check-in 07-10 / check-out 07-12 covers **two** nights (07-10 and 07-11). Availability and pricing are reasoned about per night.
_Avoid_: Day, date (when an occupied night is meant)

**Availability**:
Whether a room can be booked for a given stay window. A room is available iff **every night** of the window appears in that room's set of open dates. A room with no open dates is never available.
_Avoid_: Vacancy, openness, bookability

**price_from**:
A property's lowest room nightly rate — the minimum `price_per_night` across its rooms. The value used to represent "a property's price" for search/filtering and list display, since a property has no single price of its own.
_Avoid_: Base price, starting price, lowest price (as separate terms)

**Star rating**:
The property's fixed class, an integer (2–5 in this catalogue). A property attribute, distinct from guest sentiment.
_Avoid_: Rating (unqualified)

**Overall rating**:
The property's aggregate guest review score, a decimal (e.g. 4.7). Reflects guest sentiment, distinct from the property's star class.
_Avoid_: Rating (unqualified), score, review score
