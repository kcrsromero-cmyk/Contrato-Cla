---
name: openapi-doc
description: Generate or update the OpenAPI 3.0 spec for a backend route, module, or the whole API. Use when documenting an endpoint under backend/src/modules/*/presentation/routes.ts, or when asked to produce/refresh docs/openapi.yaml.
allowed-tools: Read, Grep, Glob, Write
---

Generate OpenAPI 3.0 documentation for: $ARGUMENTS (a route, a module name, or "all" for every router).

Output goes to `docs/openapi.yaml` (create the file if it doesn't exist, merge into it otherwise — never duplicate a path that's already documented correctly).

## Where to read from (follow CLAUDE.md's module layout)

1. **Routes**: `backend/src/modules/<module>/presentation/routes.ts` — method, path, and the middleware chain (`authMiddleware`/`optionalAuth`/`requireCapability(...)` tells you the security requirement).
2. **Request validation**: the zod schema passed to `validateRequest(...)`, usually in the same module's `presentation/*Schemas.ts` — convert it to the `requestBody`/`parameters` schema (zod `.object()` fields → OpenAPI properties, `.optional()` → not in `required`).
3. **Response shape**: the controller method the route calls, in `presentation/*Controller.ts` — read what it returns on success and on each thrown domain error (see `domain/errors.ts` for that module).
4. **Server/prefix**: every path is mounted under `API_PREFIX = '/api/v1'` (`backend/src/server.ts`) — write paths as `/api/v1/<module-path>`, not bare.

## Template per endpoint

```yaml
/api/v1/<path>:
  <method>:
    summary: ""
    tags: [<module name>]
    security: []            # [] if optionalAuth/public, [{ bearerAuth: [] }] if authMiddleware/requireCapability
    parameters: []           # path/query params from the route pattern and zod schema
    requestBody:             # omit entirely for GET/DELETE with no body
      content:
        application/json:
          schema: {}
    responses:
      "200":
        description: ""
        content:
          application/json:
            schema: {}
      "400":
        description: "Validation error — { error: string }"
      "401":
        description: "Missing/invalid auth"
```

## Rules

1. **Never invent fields.** If a response shape isn't clear from the controller/service, say so in the output as a TODO comment rather than guessing.
2. **Match CLAUDE.md's error shape**: `{ error: string }`, plus `code` where that module's `domain/errors.ts` defines one.
3. **Spanish user-facing text stays Spanish** in `summary`/`description` if copied from actual error messages — this is a Spanish-speaking product (per `CLAUDE.md` code rule 8).
4. **This skill only writes `docs/openapi.yaml`.** It never edits route/controller/schema files under `backend/src/`.
5. Rate-limited routes (any `*Limiter` middleware in the chain): note the limit in the `description` if you can read it from the limiter's config (e.g. `express-rate-limit` options).
