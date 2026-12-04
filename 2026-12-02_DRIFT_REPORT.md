# Drift Report — Documentacion/ vs. código real

Generado con el skill `egm-drift-report` (plugin EGM). Compara cada documento de `Documentacion/` contra el estado real del código en `backend/` y `frontend/` a 2026-12-02.

**Resumen ejecutivo**: `Documentacion/` describe una plataforma multi-producto, multi-proveedor, multi-tenant a 5-10 años ("Contrata360 Platform"), con Registries de runtime, Capability Registry, AI Platform, Integration Platform, Billing, etc. El código real es un **monolito Express/Prisma de un solo producto** (Contrato Claro) con un único proveedor de datos (Socrata) y autenticación de un solo tenant. `12-Roadmap/README.md` reconoce esto explícitamente como "Estado Actual: MVP" vs. Fases 1-8 futuras — así que gran parte de la "deriva" aquí es *vigencia de roadmap*, no contradicción. Marco cada hallazgo como **[CONTRADICCIÓN]** (el código hace algo distinto a lo que una decisión ya Accepted exige) o **[NO CONSTRUIDO]** (la capacidad descrita simplemente no existe aún, consistente con el propio roadmap).

---

## 00-Vision.md / README.md (raíz)

- [NO CONSTRUIDO] El "Ecosistema" listado (Contrata360 API como producto separado, Portal Profesional, AI Gateway, SDK, Webhooks, Billing, MCP Server) no existe — solo existe `Contrato Claro` (frontend + backend en el mismo repo, sin separación de "Contrata360 API" como producto independiente consumido por terceros).
- [NO CONSTRUIDO] "Provider Layer" con RUES/DANE/Otros: solo hay un proveedor implementado (`SocrataContractProvider`).

## 02-Architecture.md

- [CONTRADICCIÓN] Describe una capa "API Gateway" separada (autenticación, rate limit, routing, versionado, observabilidad) como capa propia. En el código, esto vive todo dentro de `server.ts` (middlewares de Express) — no hay un Gateway desacoplado de la Application Layer.
- [NO CONSTRUIDO] "Evolución a Microservicios" — el código es consistente con "Modular Monolith (MVP)", eso sí coincide.

## 03-Domain.md + 03-Domain/*.md (6 archivos)

- [CONTRADICCIÓN] El "Mapa General del Dominio" y los Aggregates (`02.4-Aggregates.md`) exigen `Organization 1——1 Subscription`, `Organization 1——* Workspace`, `Organization 1——* APIKey`. En Prisma, `Organization` solo tiene `id/name/createdAt/users` — sin `Subscription`, sin `Workspace`. El propio modelo trae el comentario `// In the future: Workspaces, Subscriptions, APIKeys`, confirmando que el código sabe que le falta esto.
- [NO CONSTRUIDO] Entidades de dominio descritas en `02.1-Entities.md` sin ninguna contraparte en `schema.prisma` ni en `backend/src/modules/*/domain/`: `Invoice`, `Guarantee`, `Addendum`, `Execution`, `Subscription`, `Workspace`, `AIRequest`, `Webhook` (como entidad de dominio — sí existe un módulo `notifications`, pero no un agregado `Webhook`).
- [NO CONSTRUIDO] Los ~90 Domain Events listados en `03.2-Domain-Events.md` (`ContractCreated`, `OrganizationCreated`, `ApiKeyCreated`, etc.) no existen como tal en el código — no hay un event bus ni clases de evento; el código usa llamadas directas de servicio a servicio.
- [NO CONSTRUIDO] Los Domain Services listados en `03.1-Domain-Services.md` (`ContractSearchService`, `TransparencyService`, `BillingService`, `AIOrchestrationService`, etc.) no existen con esos nombres; la lógica equivalente (búsqueda, analítica) vive directamente en `ProcurementService`/`AnalyticsService`, sin la capa de Domain Services independiente que exige el documento.
- Sin drift: la regla "El Dominio Nunca Conocerá [tecnologías]" sí se respeta razonablemente — `backend/src/modules/*/domain/` no importa Prisma/Express directamente (aunque tampoco hay una capa de interfaces de repositorio tan formal como la que describe el documento; los servicios de `application/` importan `prisma` directamente en varios módulos, lo cual es una variante más ligera de la regla, no una violación flagrante).

## 04-API/*.md (4 archivos)

- [CONTRADICCIÓN] `21-Providers.md` y `22-Capability-Registry.md` exigen un **Provider Registry** (registro dinámico, `health()`, `capabilities()`, `priority()`) y un **Capability Registry** que seleccione el proveedor. En el código, `SocrataContractProvider` se instancia directamente con `new SocrataContractProvider()` en 6 lugares distintos (`routes.ts`, `refreshWorker.ts` x5) — sin registro, sin catálogo de capacidades, sin selección por salud/prioridad. Esto contrasta con el patrón Registry que **sí** está bien implementado para otra cosa: `IdentityProviderRegistry` y `NotifierRegistry` (ambos con `register()`/`resolve()`) — el patrón existe en el código, pero no se aplicó al Provider de datos, que es justo el caso que motivó el ADR.
- [NO CONSTRUIDO] Versionado (`03-Versioning.md`, ADR-0016) exige soportar `/v1`, `/v2` coexistiendo. El código solo tiene `API_PREFIX = '/api/v1'` fijo en `server.ts` — no hay mecanismo de versión mayor coexistente (aceptable hoy porque solo existe v1, pero no hay andamiaje para v2 cuando llegue).
- [NO CONSTRUIDO] El "Capability" como contrato de runtime (`capabilityId`, `inputContract`, `outputContract`, `status: active|deprecated|disabled`) no existe en código; sí existe un concepto distinto llamado "capability" en `identity` (`USE_API`, `USE_ANALYTICS`, etc. en `PlanCapability`), pero es un flag de plan/permiso, no el Capability Registry de enrutamiento a proveedores que describe este documento. Mismo nombre, dos conceptos distintos — riesgo real de confusión para quien lea ambos documentos.

## 05-Datos/README.md

- [NO CONSTRUIDO] Dataset Registry, Schema Registry, "Modelo Canónico" formal, índices de búsqueda especializados: ninguno existe. Los datos de Socrata se normalizan directo a modelos Prisma (`Contract`, `Entity`, etc.) sin una capa canónica intermedia versionada.

## 07-Infrastructure/README.md

- Sin drift relevante en Etapa 1 (PoC): Docker, Docker Compose, Supabase, Redis sí coinciden con la realidad (confirmado en sesiones previas: stack real en Coolify/OrbStack usa exactamente esto).
- [NO CONSTRUIDO] Etapas 2-4 (separación física de servicios, Prometheus/Grafana/Graylog, Load Balancer, API Cluster) no existen — consistente con que el documento mismo las marca como etapas futuras.

## 08-Security/README.md

- [NO CONSTRUIDO] OAuth 2.1 / OpenID Connect como mecanismos soportados: el código solo implementa JWT de Supabase + API Keys propias (`ctr360_...`) — no hay OAuth/OIDC.
- [NO CONSTRUIDO] "Gestión de identidades" para agentes de IA, MCP Server, Service Accounts: no existen esos tipos de identidad en `backend/src/modules/identity/domain/types.ts` (solo `User` vía Supabase y `ApiKey`).

## 09-AI/README.md

- [NO CONSTRUIDO] Todo el documento (LLM Registry, Agent Registry, Prompt Registry, Context Engine, RAG, Embeddings, Vector Search, MCP) — no existe ningún módulo de IA en `backend/src/modules/`. Cero código relacionado.

## 10-Integrations/README.md

- [NO CONSTRUIDO] Connector Registry, Webhook Engine (saliente, configurable), Event Bus, SDK oficiales, MCP Server, conectores n8n/Make/Zapier — ninguno existe.
- Parcial: sí existe integración real con **un** canal (Telegram, vía `notifications` module + Apprise) — el documento la describe como una de varias piezas de un "Notification Engine" multi-canal (correo, Teams, Slack, push); hoy solo Telegram está implementado (confirmado en sesiones previas: `AppriseNotifier` solo construye URLs `tgram://`).

## 11-Operations/README.md

- [NO CONSTRUIDO] Catálogo de Servicios formal, Runbooks documentados, proceso de gestión de incidentes/problemas, Billing operativo: no existen como artefactos en el repo (sí hay buenas prácticas ad-hoc capturadas en `CLAUDE.md` y en la memoria de sesión, pero no el aparato formal que describe el documento).

## 12-Roadmap/README.md

- Sin drift: este documento es internamente consistente con el estado real — su propia sección "Estado Actual" ya dice que solo existe el MVP de Contrato Claro con búsqueda territorial, filtros, métricas básicas y PWA, y marca el resto (Fases 1-8) como futuro. Es el documento de `Documentacion/` que mejor refleja la realidad hoy.

## 01-Business/README.md

- [NO CONSTRUIDO] "Modelo de Negocio" (planes de suscripción, licencias empresariales, Enterprise, Marketplace) — hoy existen `Plan`/`PlanCapability` en Prisma (FREE/STARTER/PROFESIONAL/BUSINESS/ENTERPRISE con límites), pero sin billing/pagos reales conectados — es solo el catálogo de planes, no el modelo de negocio operativo completo que describe el documento.

## ADR/DECISION-INDEX.md + ADRs individuales

- [CONTRADICCIÓN GRAVE] **ADR-0012 (Backend Framework), Estado: Accepted** — decide explícitamente **Node.js + NestJS**, con el dominio "sin decoradores ni imports de NestJS". El backend real usa **Express 4** puro (`backend/package.json`: `"express": "^4.21.2"`) — cero referencias a `@nestjs/*`, `@Module`, `@Injectable` o `@Controller` en todo `backend/src`. Esta es la única decisión de las 12 Accepted que contradice el código de forma directa, concreta y verificable (no es "falta construir", es "se construyó distinto a lo decidido").
- [CONTRADICCIÓN] ADR-0004 (Provider Agnostic) y ADR-0005 (Registry Pattern), ambos Accepted — exigen que todo Provider se registre dinámicamente. Como se detalló en 04-API arriba, el único Provider real (Socrata) no pasa por ningún Registry.
- Sin drift: ADR-0008 (Supabase como DB administrada) y ADR-0009 (PostgreSQL) sí coinciden con la realidad — confirmado en memoria de sesión, el stack real usa Postgres (vía Supabase en producción, Postgres directo en Coolify/local) detrás de interfaces de Prisma.
- Sin drift: ADR-0016 (versionado por ruta mayor `/v1`) — hoy solo existe v1, consistente (ver nota en 04-API arriba sobre falta de andamiaje para v2 futuro).
- [PENDIENTE DE DECISIÓN] ADR-0011 (Frontend Framework), ADR-0015 (Authentication), ADR-0010 (Cache Strategy), ADR-0013 (Reverse Proxy), ADR-0014 (Observability), ADR-0017 (Event Driven Ready), ADR-0018 (Integration Platform), ADR-0019 (AI Platform), ADR-0020 (Deployment Strategy) — todos en estado **Proposed**, nunca Accepted, pero el código ya tomó decisiones de facto en varias de estas áreas (React+Vite como frontend, JWT de Supabase como auth, Redis como caché, Traefik como reverse proxy en Coolify) sin que exista el ADR formal que las registre. No es drift documento-vs-código en sentido estricto, pero sí es el inverso: decisiones ya tomadas en código que nunca se documentaron como ADR, violando la propia Regla 20 ("Toda modificación importante deberá registrarse mediante un ADR").
