# MoyenBooking project rules

## Scope and working style

- Build a small room-booking application for a software-testing school project. Keep the requested features and prioritize correctness, testability, and clear documentation over extra functionality.
- Follow KISS, YAGNI, and DRY. Do not introduce microservices, hexagonal architecture, or dependencies without a concrete need.
- Use English for identifiers and code. Write code comments, test names (`describe`/`it`), the user interface, and school-project documentation in French.
- Do not copy source code from SolsticeBank; use only its general architectural practices as reference.
- Do not commit or push changes unless explicitly authorized.

## Architecture and implementation

- Keep the backend layered: HTTP routes and middleware, Zod validation, business services, PostgreSQL data access, and configuration. Keep application construction separate from starting the listening server so tests can import the app without opening a port.
- Keep frontend API access in a shared module and keep page components focused on the user interface.
- Validate all untrusted input on the server. Return consistent HTTP error responses and never expose password hashes, JWT secrets, or other private data.
- Hash passwords with bcrypt. Read secrets and environment-specific settings from environment variables; never commit `.env` files or real credentials.
- Derive the authenticated user identity from verified authentication data, not from request bodies or query parameters. Enforce ownership checks for every personal booking operation.
- Calculate availability from bookings. Treat booking intervals as half-open (`[startDateTime, endDateTime)`), reject past or non-positive intervals, and prevent overlapping bookings, including simultaneous requests. Enforce the no-overlap rule in PostgreSQL so concurrent requests cannot bypass it; do not rely only on an application pre-check or a transaction.
- Document any authentication/session and database concurrency decisions, and test the resulting behavior rather than assuming a JWT or database transaction alone provides it.

## Test and data safety

- Develop tests alongside features. Give every test case a stable, unique ID: `TU` for unit, `TI` for integration, `TP` for performance, and `TS` for security. The project requires at least 10 automated cases in each category; report counts from actual test cases.
- Use Jest for unit and integration/security tests, Supertest for HTTP integration tests, and k6 for performance scenarios with reproducible thresholds.
- Keep the PostgreSQL test database separate from development data. Require an explicit `DATABASE_TEST_URL`, verify its database name differs from the development database, and require it to end in `_test` before any test cleanup. Never run destructive test setup against a development or production database.
- Cover booking overlap, adjacent time slots, ownership, invalid authentication, and concurrent booking attempts. Make CSRF tests match the authentication mechanism actually implemented.
- Never invent test outcomes, performance measurements, screenshots, or quality-report results. Record only results produced by real runs and state when a check could not be run.

## Documentation and verification

- Keep setup, environment variables, API behavior, test commands, and safety requirements documented in French.
- Update directly related documentation when behavior or setup changes.
- Run the smallest relevant test, lint, type-check, or build command after a meaningful change. Report checks that were run and their actual outcomes.
