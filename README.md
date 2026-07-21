# InfiniteChoice — Hotel Discovery API

[![CI](https://github.com/kernvex/InfiniteChoice/actions/workflows/ci.yml/badge.svg)](https://github.com/kernvex/InfiniteChoice/actions/workflows/ci.yml)

A lightweight, production-ready RESTful API for finding and exploring hotels. Built
with [Fastify](https://fastify.dev/), TypeScript, and Zod. See [`CONTEXT.md`](CONTEXT.md)
for the domain glossary.

## Endpoints

| Method | Path                | Description                                     |
| ------ | ------------------- | ----------------------------------------------- |
| GET    | `/health`           | Liveness probe                                  |
| GET    | `/hotels`           | Search & filter properties (summary projection) |
| GET    | `/hotels/:id`       | Property detail                                 |
| GET    | `/hotels/:id/rooms` | Room availability & pricing for a stay window   |
| GET    | `/docs`             | Swagger UI                                      |

## Requirements

- Node.js 20 (see [`.nvmrc`](.nvmrc))

## Getting started

```sh
npm ci
npm run dev        # hot-reloading dev server on http://localhost:3000
```

The service reads its catalogue seed from [`data/hotels.json`](data/hotels.json) at startup.

### Scripts

| Script              | Purpose                                                 |
| ------------------- | ------------------------------------------------------- |
| `npm run dev`       | Dev server with hot reload                              |
| `npm run build`     | Compile TypeScript to `dist/`                           |
| `npm start`         | Run the compiled server                                 |
| `npm run typecheck` | Type-check without emitting                             |
| `npm run lint`      | ESLint                                                  |
| `npm test`          | Run the test suite once (Vitest)                        |
| `npm run verify`    | `typecheck → lint → test`, fail-fast (the quality gate) |

## Quality gate

A Husky **pre-push** hook runs `npm run verify` (`typecheck → lint → test`,
fail-fast), so failures surface locally before they reach CI. To bypass it in a pinch:

```sh
git push --no-verify
```

GitHub Actions [CI](.github/workflows/ci.yml) mirrors the same checks on every push
and pull request, then builds the Docker image (no registry push).

## Docker

Multi-stage build producing a slim, dev-dependency-free image that runs as the
non-root `node` user with a `/health` HEALTHCHECK:

```sh
docker build -t infinite-choice .
docker run --rm -p 3000:3000 infinite-choice
```

Then hit <http://localhost:3000/health>.
