# Framework Intelligence Engine (FIE) — Frontend Codebase Analysis & Architecture

> **Authoritative Frontend Reference** reflecting `C:\framework-intelligence\frontend\fie-frontend` after removing the retired **Knowledge Bases**, **XML Batch Imports**, and **Knowledge Explorer** features and transitioning fully to the centralized **Incident Intelligence Platform** + **DebugSim** architecture.

---

## 1. Current Frontend Architecture

The FIE frontend is a standalone-component **Angular 22** single-page application (SPA) with lazy-loaded route boundaries, signal-based reactive state, Spring Security session-cookie authentication, and SPA CSRF protection (`XSRF-TOKEN` / `X-XSRF-TOKEN`).

It provides three isolated, guard-enforced role workspaces backed by the local Spring Boot API (proxied via `/api` → `http://localhost:8080` in development):

1. **Trainer Workspace** (`/trainer/**`, `trainerGuard`)
   - Centralized incident platform overview dashboard, JSON incident validation/upload, idempotent configuration import, lifecycle management (`DRAFT` / `PUBLISHED` / `UNPUBLISHED` / `ARCHIVED`), version history, metadata editing, upload audit history, original JSON export, and DebugSim content management (`/debugsim/trainer`).
2. **Learner Workspace** (`/learner/**` and `/debugsim/**`, `learnerGuard` / `debugSimAccessGuard`)
   - Learner dashboard, **Guided Learning Mentor** (`/learner/mentor`, powered by the shared centralized published incident repository through anti-spoiler backend projections — progressive hints, concepts, symptoms, spoiler guard, and zero upload/answer leakage), **DebugSim Lab** guided debugging platform (tracks, scenarios, briefings, workspace, hint-based AI mentor, submissions, scoring, reports), and retained investigation context views (`/api/v1/investigations/**`).
3. **Developer Workspace** (`/developer/**`, `developerGuard`)
   - Developer overview dashboard, deterministic **Developer Mentor**, **Incident Explorer** (published cross-incident search — distinct from the retired Knowledge Explorer), **Conversation History**, incident detail views with related incidents, and account/profile status.

```mermaid
flowchart TD
    Browser["Browser / SPA"] --> App["App Shell (router-outlet + toast-container)"]
    App --> Login["/login (loginRedirectGuard)"]
    App --> Trainer["/trainer/* (trainerGuard)\nTrainerLayoutComponent"]
    App --> Learner["/learner/* (learnerGuard)\nLearnerLayoutComponent"]
    App --> Developer["/developer/* (developerGuard)\nDeveloperLayoutComponent"]
    App --> DebugSim["/debugsim/* (debugSimAccessGuard)\nDebugSimShellComponent"]

    Trainer --> TInc["TrainerIncidentApiService\n(/api/v1/trainer/incidents/**)"]
    Trainer --> TDs["DebugSimTrainerApiService\n(/api/v1/trainer/**)"]
    Developer --> DevApi["DeveloperApiService\n(/api/v1/developer/**)"]
    Learner --> InvApi["Investigation / Fact / Inference / Explanation Services\n(/api/v1/investigations/**)"]
    DebugSim --> DsApi["DebugSimApiService\n(/api/v1/tracks, /scenarios, /preferences, /sessions/**)"]
    DebugSim --> TDs

    App --> Interceptor["apiErrorInterceptor\n(withCredentials + X-XSRF-TOKEN + 401 redirect)"]
    Interceptor --> Backend["Spring Boot Backend (http://localhost:8080)"]
```

---

## 2. Angular Version and Dependencies

From `package.json`:

| Category | Package | Version |
| --- | --- | --- |
| Core Framework | `@angular/common`, `@angular/compiler`, `@angular/core`, `@angular/forms`, `@angular/platform-browser`, `@angular/router` | `^22.3.0` |
| Reactive / Runtime | `rxjs` | `~7.8.0` |
| Runtime Helper | `tslib` | `^2.3.0` |
| Charts | `chart.js` | `^4.6.3` (used by DebugSim score breakdown chart) |
| Code Editor | `monaco-editor` | `^0.58.0` (assets copied to `monaco/vs`, used by DebugSim Code Explorer) |
| Build & CLI | `@angular/build`, `@angular/cli` | `^22.3.2` |
| Compiler CLI | `@angular/compiler-cli` | `^22.3.0` |
| TypeScript | `typescript` | `~6.0.2` |
| Testing | `vitest`, `jsdom` | `^5.0.0`, `^31.0.0` |
| Formatting | `prettier` | `^3.8.1` |

Build configuration (`angular.json`):
- Builder: `@angular/build:application`
- Dev proxy: `proxy.conf.json` maps `/api` to `http://localhost:8080`
- Production budgets: initial `500kB` warn / `1MB` error; component styles `4kB` warn / `8kB` error
- Global styles: `src/styles.scss` and `src/app/features/debugsim/styles/debugsim-tokens.css`
- Test runner: `@angular/build:unit-test` (Vitest + jsdom)

---

## 3. Folder and Component Structure

```text
src/
├── index.html
├── main.ts
├── styles.scss
└── app/
    ├── app.config.ts                # Router, HttpClient, XSRF, apiErrorInterceptor
    ├── app.routes.ts                # Top-level lazy-loaded route tree & guards
    ├── app.ts / app.spec.ts         # Root shell (router-outlet + toasts)
    ├── core/
    │   ├── config/api.config.ts     # Centralized API endpoints & default limits
    │   ├── guards/auth.guards.ts    # Role & session guards + auth.guards.spec.ts
    │   ├── interceptors/api-error.interceptor.ts
    │   ├── models/
    │   │   ├── api.models.ts        # Investigation/fact/inference/explanation/error types
    │   │   ├── auth.models.ts       # UserRole normalization, profile/session/CSRF types
    │   │   └── incident-platform.models.ts
    │   ├── services/
    │   │   ├── auth.service.ts
    │   │   ├── current-user.service.ts
    │   │   ├── developer-api.service.ts
    │   │   ├── explanation.service.ts
    │   │   ├── fact.service.ts
    │   │   ├── inference.service.ts
    │   │   ├── investigation.service.ts
    │   │   ├── notification.service.ts
    │   │   └── trainer-incident-api.service.ts
    │   └── utils/format.util.ts
    ├── layout/
    │   ├── developer-layout.component.{ts,html}
    │   ├── learner-layout.component.{ts,html,spec.ts}
    │   ├── trainer-layout.component.{ts,html,spec.ts}
    │   └── workspace-layout.scss
    ├── shared/components/
    │   ├── confirm-dialog.component.ts
    │   ├── derivation-node.component.ts
    │   ├── empty-state.component.ts
    │   ├── loading-state.component.ts
    │   ├── status-badge.component.ts
    │   └── toast-container.component.ts
    └── features/
        ├── auth/login.component.{ts,html,scss,spec.ts}
        ├── settings/settings.component.ts
        ├── trainer/
        │   ├── trainer-dashboard.component.ts
        │   ├── trainer-incidents.component.ts
        │   └── trainer-incident-detail.component.ts
        ├── learner/
        │   ├── learner-dashboard.component.ts
        │   ├── learner-investigations.component.ts
        │   ├── learner-start-investigation.component.ts
        │   └── learner-results.component.ts
        ├── developer/
        │   ├── developer-dashboard.component.ts
        │   ├── developer-mentor.component.ts
        │   ├── incident-explorer.component.ts
        │   ├── developer-incident-detail.component.ts
        │   ├── developer-conversations.component.ts
        │   └── developer-workspace.spec.ts
        └── debugsim/
            ├── debugsim.routes.ts
            ├── debugsim.spec.ts
            ├── models/debugsim.models.ts
            ├── services/{debugsim-api,debugsim-state,debugsim-trainer-api}.service.ts
            ├── services/tour-definitions.ts
            ├── styles/debugsim-tokens.css
            └── components/{dashboard,technology-select,scenario-select,incident-briefing,workspace,submission,report,trainer,shared}/
```

---

## 4. Application Routing

All feature components are lazy-loaded via `loadComponent` / `loadChildren` in `src/app/app.routes.ts` (with `withComponentInputBinding()` enabled in `app.config.ts`).

| Path | Guard | Target |
| --- | --- | --- |
| `/` | — | Redirect → `/login` |
| `/login` | `loginRedirectGuard` | `LoginComponent` |
| `/trainer` | `trainerGuard` | `TrainerLayoutComponent` (default redirect → `dashboard`) |
| `/trainer/dashboard` | `trainerGuard` | `TrainerDashboardComponent` |
| `/trainer/incidents` | `trainerGuard` | `TrainerIncidentsComponent` |
| `/trainer/incidents/:id` | `trainerGuard` | `TrainerIncidentDetailComponent` |
| `/trainer/settings` | `trainerGuard` | `SettingsComponent` |
| `/learner` | `learnerGuard` | `LearnerLayoutComponent` (default redirect → `dashboard`) |
| `/learner/dashboard` | `learnerGuard` | `LearnerDashboardComponent` |
| `/learner/investigations` | `learnerGuard` | `LearnerInvestigationsComponent` |
| `/learner/start-investigation` | `learnerGuard` | `LearnerStartInvestigationComponent` |
| `/learner/investigations/:id` | `learnerGuard` | `LearnerResultsComponent` |
| `/learner/settings` | `learnerGuard` | `SettingsComponent` |
| `/developer` | `developerGuard` | `DeveloperLayoutComponent` (default redirect → `dashboard`) |
| `/developer/dashboard` | `developerGuard` | `DeveloperDashboardComponent` |
| `/developer/mentor` | `developerGuard` | `DeveloperMentorComponent` |
| `/developer/conversations` | `developerGuard` | `DeveloperConversationsComponent` |
| `/developer/incidents` | `developerGuard` | `IncidentExplorerComponent` |
| `/developer/incidents/:id` | `developerGuard` | `DeveloperIncidentDetailComponent` |
| `/developer/settings` | `developerGuard` | `SettingsComponent` |
| `/debugsim` | `debugSimAccessGuard` | Lazy `DEBUGSIM_ROUTES` (`DebugSimShellComponent`) |
| `/debugsim/trainer`, `/debugsim/trainer/courses/:cid/scenarios/:sid` | `debugSimAccessGuard` + `trainerGuard` | DebugSim Trainer Dashboard & Scenario Editor |
| `/dashboard` | — | Redirect → `/trainer/dashboard` (guarded) |
| `/investigations`, `/investigations/new`, `/investigations/:id` | — | Redirect → `/learner/...` (guarded) |
| `/**` | — | Redirect → `/login` |

---

## 5. Authentication Flow

Handled by `AuthService` (`src/app/core/services/auth.service.ts`) and `LoginComponent`:

1. **CSRF bootstrap:** `ensureCsrfToken()` calls `GET /api/v1/auth/csrf` with `withCredentials: true` so Spring Security emits the `XSRF-TOKEN` cookie.
2. **Sign-in:** `login(usernameOrEmail, password)` sends only `{ usernameOrEmail, password }` to `POST /api/v1/auth/login` with `withCredentials: true` (no client-side role selector).
3. **Authoritative role check:** `normalizeUserRole(profile.role)` validates the server-returned role (`TRAINER`, `LEARNER`, `DEVELOPER`, tolerating casing, whitespace, optional `ROLE_` prefix, or nested `{ role | name | authority }` objects). Missing or unsupported roles trigger an automatic `logout()` and an error message without redirecting.
4. **Session status sync:** Calls `GET /api/v1/auth/session` to record `expiresAt` and active session metadata.
5. **Role-based redirect:** Uses `resolveHomeRouteForRole(role)`:
   - `TRAINER` → `/trainer/dashboard`
   - `LEARNER` → `/learner/dashboard`
   - `DEVELOPER` → `/developer/dashboard`
6. **Session restoration:** On refresh or direct navigation, route guards invoke `restoreSession()`, which bootstraps CSRF, calls `GET /api/v1/auth/me`, normalizes the role, refreshes `/api/v1/auth/session`, and updates signals.
7. **Logout:** `logout()` refreshes CSRF, posts to `POST /api/v1/auth/logout`, clears local user/session signals, and navigates to `/login`.

No JWTs, `localStorage` tokens, or external identity providers are used.

---

## 6. Role-Based Access Control

Centralized in `src/app/core/guards/auth.guards.ts` and `src/app/core/models/auth.models.ts`:

- `authGuard`: requires authenticated session with valid normalized role; else `/login`.
- `trainerGuard`: allows only `TRAINER`; redirects other roles to their own home route.
- `learnerGuard`: allows only `LEARNER`; redirects other roles to their own home route.
- `developerGuard`: allows only `DEVELOPER`; redirects other roles to their own home route.
- `debugSimAccessGuard`: allows `TRAINER` and `LEARNER`; blocks `DEVELOPER` and redirects to `/developer/dashboard`.
- `loginRedirectGuard`: redirects already-authenticated users away from `/login` to their role home route.

`CurrentUserService` exposes read-only computed signals (`isTrainer`, `isLearner`, `isDeveloper`, `canAccessLearnerWorkspace`, `canAccessDeveloperWorkspace`, `canManageIncidents`, `displayName`, `email`, `roleLabel`, `homeRoute`).

---

## 7. Trainer Workspace

Layout: `TrainerLayoutComponent` (`src/app/layout/trainer-layout.component.{ts,html}`).

Navigation entries:
- **Dashboard** (`/trainer/dashboard`) — `TrainerDashboardComponent`
- **Incidents** (`/trainer/incidents`) — `TrainerIncidentsComponent`
- **DebugSim Manager** (`/debugsim/trainer`) — DebugSim trainer authoring workspace
- **Account** (`/trainer/settings`) — `SettingsComponent`

Capabilities:
- **Trainer Dashboard:** Displays total incidents, published count, draft/unpublished count, recent upload count (with error summary), recent incidents table with Manage links, and recent upload activity table — all backed by `TrainerIncidentApiService`.
- **Incident Management** (`/trainer/incidents`): Search/filter/paginate incidents, **Upload Incident JSON** modal (file or pasted JSON, schema validation via `/validate`, upload with `allowUpdate` / `changeNote`), **Import from Configuration** button (`POST /api/v1/trainer/incidents/import-configuration?publish=true`), inline Publish/Unpublish/Archive/Export/Delete actions, and Upload History audit tab.
- **Incident Detail** (`/trainer/incidents/:id`): Metadata editing (`PUT`), lifecycle transitions (`publish`, `unpublish`, `archive`), version history (`GET /versions`), original JSON export (`GET /export`), and deletion (`DELETE`).
- **DebugSim Manager** (`/debugsim/trainer`): Track creation/deletion, course & scenario JSON import/validate/undo, scenario editor, templates, export, course reset, and preview sessions.

---

## 8. Learner Workspace

Layout: `LearnerLayoutComponent` (`src/app/layout/learner-layout.component.{ts,html}`).

Navigation entries:
- **Dashboard** (`/learner/dashboard`) — `LearnerDashboardComponent` (with CTAs for **Launch DebugSim Lab** and **Start Investigation**)
- **DebugSim Lab** (`/debugsim`) — Interactive guided debugging platform
- **My Investigations** (`/learner/investigations`) — `LearnerInvestigationsComponent`
- **Start Investigation** (`/learner/start-investigation`) — `LearnerStartInvestigationComponent`
- **Settings** (`/learner/settings`) — `SettingsComponent`

DebugSim features retained intact:
- Track selection (`technology-select`), scenario catalogue (`scenario-select`), briefing (`incident-briefing`).
- Investigation workspace (`investigation-workspace`) with Monaco-based `code-explorer`, `log-explorer`, `evidence-explorer`, `incident-timeline`, `investigation-journal`, and progressive hint-based `ai-mentor-drawer`.
- Onboarding tour (`product-tour-overlay`, `welcome-modal`, `help-popover`).
- Root-cause submission (`root-cause-submission`), deterministic scoring, and final evaluation report (`final-report` with Chart.js `score-breakdown-chart`).

Retained investigation context views (`/learner/investigations`, `/learner/investigations/:id`, `/learner/start-investigation`) integrate strictly with `/api/v1/investigations/**` and do **not** call any retired `/api/v1/knowledge-bases/**` endpoints.

---

## 9. Developer Workspace

Layout: `DeveloperLayoutComponent` (`src/app/layout/developer-layout.component.{ts,html}` with teal accent styling).

Navigation entries:
- **Overview** (`/developer/dashboard`) — `DeveloperDashboardComponent`
- **Developer Mentor** (`/developer/mentor`) — `DeveloperMentorComponent`
- **Incident Explorer** (`/developer/incidents`) — `IncidentExplorerComponent`
- **Conversation History** (`/developer/conversations`) — `DeveloperConversationsComponent`
- **Profile** (`/developer/settings`) — `SettingsComponent`

Developer Overview displays published incident counts, conversation counts, technologies covered, search engine metadata, clickable technology filter chips, recent conversations, recent published incidents, and quick troubleshooting shortcuts.

---

## 10. Developer Mentor Architecture

Implemented in `DeveloperMentorComponent` (`src/app/features/developer/developer-mentor.component.ts`) and pure formatting helpers in `mentor-format.util.ts`, backed by `DeveloperApiService`:

- Split-pane layout: persistent conversations sidebar (create, select, inline rename, confirm delete) + conversational chat viewport.
- Optional scoping filters: `technology`, `category`, `difficulty`.
- Request serialization via RxJS `Subject` + `exhaustMap` (prevents duplicate concurrent sends), optimistic developer message append, direct rendering of `AskMentorResponse.answer` without discarding it on reload, and full reload fidelity via persisted `metadata.answer`.
- Structured response rendering (only showing non-empty sections):
  - **Short Answer** (conversational summary with inline `<code>` formatting for classes, methods, exceptions, annotations, and filenames via safe Angular tokenization — no `innerHTML` or sanitization bypass).
  - **Most Relevant Incident(s)** (max 3 clean clickable cards linking to `/developer/incidents/:id`, showing title, humanized technology label, confidence indicator, and concise relevance explanation — no internal IDs, numeric scores, or duplicated root causes/resolutions).
  - **Possible Root Causes** (max 3 items with `Documented` vs `Related` basis badges).
  - **What to Check** (max 5 numbered actionable investigation steps).
  - **Known Solutions** (relevant documented resolutions only).
  - **Expandable sections** for `"View more related incidents"` and `"Additional technical details"` (errors, evidence, symptoms, technical concepts), collapsed by default.
  - **Limitations** callout banner, overall match badge, and `Follow-up` context indicator.
- **Legacy message fallback:** Older saved messages lacking `metadata.answer` are safely parsed by `parseLegacyContent()` into structured headings, paragraphs, and lists (handling both raw and escaped `**` Markdown markers) with deduplicated incident cards and no raw Markdown clutter.
- URL query-param synchronization for `?conversationId=...` and `?q=...` deep links from the dashboard and incident detail pages.

---

## 11. Incident Explorer Architecture

Implemented in `IncidentExplorerComponent` (`src/app/features/developer/incident-explorer.component.ts`) and `DeveloperIncidentDetailComponent` (`src/app/features/developer/developer-incident-detail.component.ts`):

- **Distinct from the retired legacy Knowledge Explorer** (which browsed XML/database knowledge-base sections, relationships, and rules).
- Calls `GET /api/v1/developer/incidents` when browsing without a query string, and `GET /api/v1/developer/incidents/search` when a search query `q` is provided.
- Supports filters for `technology`, `category`, `difficulty`, comma-separated `tags`, `sortBy` (`relevance`, `updated`, `title`), and server-side pagination, synchronized with URL query parameters.
- Displays search engine label, `expandedConcepts`, `relevanceScore`, `matchExplanation`, `matchedFields`, and snippet previews.
- Detail view (`/developer/incidents/:id`) fetches `GET /api/v1/developer/incidents/{id}` and `GET /api/v1/developer/incidents/{id}/related?limit=5`, rendering description, symptoms, expected/actual behavior, errors/exceptions, stack traces, logs, source code snippets, evidence, investigation steps, root cause & resolution, corrected code, preventive recommendations, concepts/dependencies, related incidents, and an **Ask Mentor About This Incident** deep link.

---

## 12. Conversation Management

Implemented in `DeveloperConversationsComponent` and the sidebar inside `DeveloperMentorComponent`, using `DeveloperApiService`:

- List conversations: `GET /api/v1/developer/conversations`
- Create conversation: `POST /api/v1/developer/conversations`
- Load conversation + messages: `GET /api/v1/developer/conversations/{conversationId}?page=0&size=100`
- Paged messages helper: `GET /api/v1/developer/conversations/{conversationId}/messages`
- Rename conversation: `PATCH /api/v1/developer/conversations/{conversationId}`
- Delete conversation: `DELETE /api/v1/developer/conversations/{conversationId}` (with `ConfirmDialogComponent`)

---

## 13. Trainer Incident Management

Implemented in `TrainerIncidentsComponent` and `TrainerIncidentDetailComponent` using `TrainerIncidentApiService` (`src/app/core/services/trainer-incident-api.service.ts`):

Incidents are **automatically populated from trainer-created DebugSim scenarios** (single import, bulk CoursePackage import, track starter creation, edits, status changes, duplicates, deletes, and undo). The four obsolete manual buttons (`Sync DebugSim`, `Rebuild Index`, `Import from Configuration`, `Upload Incident JSON`) and the upload modal have been removed from the UI, and the page links directly to DebugSim Content Manager (`/debugsim/trainer`).

- List/search all statuses: `GET /api/v1/trainer/incidents` (defaults to `sortBy=updated`)
- Ingestion audit history: `GET /api/v1/trainer/incidents/uploads?limit=50`
- Detail view & metadata update: `GET / PUT /api/v1/trainer/incidents/{id}`
- Learner DebugSim Lab compatibility & explicit promotion: `GET /{id}/learner-status`, `POST /{id}/publish-to-debugsim`
- Lifecycle transitions: `POST /{id}/publish`, `POST /{id}/unpublish`, `POST /{id}/archive`
- Version history: `GET /api/v1/trainer/incidents/{id}/versions`
- Export original JSON: `GET /api/v1/trainer/incidents/{id}/export` (`responseType: 'text'`, triggers client blob download)
- Delete incident: `DELETE /api/v1/trainer/incidents/{id}`

---

## 14. Backend API Integration

Centralized endpoints in `src/app/core/config/api.config.ts` (plus DebugSim services under `/api/v1`):

| Domain | Service | Endpoints Used |
| --- | --- | --- |
| Auth | `AuthService` | `GET /api/v1/auth/csrf`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `GET /api/v1/auth/session` |
| Developer | `DeveloperApiService` | `GET /api/v1/developer/dashboard`, `POST /api/v1/developer/mentor/ask`, `GET/POST /api/v1/developer/conversations`, `GET/PATCH/DELETE /api/v1/developer/conversations/{id}`, `GET /api/v1/developer/conversations/{id}/messages`, `GET /api/v1/developer/incidents`, `GET /api/v1/developer/incidents/search`, `GET /api/v1/developer/incidents/{id}`, `GET /api/v1/developer/incidents/{id}/related` |
| Learner Shared Knowledge | `LearnerKnowledgeApiService` | `GET /api/v1/learner/incidents`, `GET /api/v1/learner/incidents/search`, `GET /api/v1/learner/incidents/{id}?hintLevel=`, `POST /api/v1/learner/incidents/{id}/hint`, `POST /api/v1/learner/mentor/ask`, `GET/POST /api/v1/learner/conversations`, `GET/DELETE /api/v1/learner/conversations/{id}` |
| Trainer Incidents | `TrainerIncidentApiService` | `GET /api/v1/trainer/incidents`, `GET /uploads`, `GET/PUT/DELETE /{id}`, `GET /{id}/learner-status`, `POST /{id}/publish-to-debugsim`, `POST /{id}/publish\|unpublish\|archive`, `GET /{id}/versions`, `GET /{id}/export` |
| DebugSim Trainer | `DebugSimTrainerApiService` | `GET /api/v1/trainer/courses`, `POST /tracks`, `DELETE /tracks/{id}`, `POST /import`, `POST /import/validate`, `POST /import/{id}/undo`, `GET /templates/{tech}`, scenario CRUD/status/duplicate/export, course export/reset, preview session |
| DebugSim Learner | `DebugSimApiService` | `GET /api/v1/tracks`, `GET /scenarios`, `GET /scenarios/{id}/briefing`, `GET/PUT /preferences`, `GET /sessions`, `DELETE /sessions/reset-all`, session `start`/`restart`/`heartbeat`/`workspace`/`files`/`logs`/`evidence`/`timeline`/`hypotheses`/`observations`/`simulations`/`mentor`/`submission-options`/`submit`/`report` |
| Retained Investigations | `InvestigationService`, `FactService`, `InferenceService`, `ExplanationService` | `GET/POST/PUT/DELETE /api/v1/investigations/**`, facts, inference executions, explanations |

Retired API endpoints **no longer called anywhere in the frontend**:
- `/api/v1/knowledge-bases/**` (including `/validate`, `/versions`, `/active-version`, `/sections/**`, `/relationships`, `/rules`)
- `/api/v1/knowledge-batches/**` (including `/import`, `/{id}/validate`, `/{id}/run`, `/{id}/diagnostics`)
- `/samples/framework-config-kb.yaml`

---

## 15. State Management and Services

The application uses Angular **Signals** (`signal`, `computed`, `asReadonly`) inside `providedIn: 'root'` services and feature components, paired with RxJS (`Subject`, `switchMap`, `exhaustMap`, `forkJoin`, `finalize`) for HTTP orchestration and cancellation:
- `AuthService`: holds `user`, `session`, and `initialized` signals.
- `CurrentUserService`: derived computed signals for role checks and display metadata.
- `NotificationService`: signal-backed toast queue with auto-dismiss timers.
- `InferenceService`: caches up to 10 recent execution references per investigation in `sessionStorage` (`fie.executions.<id>`).
- `DebugSimStateService`: holds active DebugSim workspace session, preferences, and tour state.

---

## 16. Error Handling

- `apiErrorInterceptor` (`src/app/core/interceptors/api-error.interceptor.ts`) converts all `HttpErrorResponse` instances into typed `FieApiError` errors (`status`, `code`, `message`, `details`, `timestamp`).
- Handles network/unreachable backend (`status === 0` → `BACKEND_UNREACHABLE`), structured `ApiErrorResponse` bodies (including `diagnostics` arrays), and DebugSim error payloads (`error` / `errors`).
- On `401` responses from non-auth endpoints, clears local auth state via `AuthService.handleSessionExpired()` and navigates to `/login?reason=expired`.
- `describeApiError()` in `src/app/core/utils/format.util.ts` formats user-facing error messages consistently.
- Feature components display inline `<div class="alert alert-danger" role="alert">` messages and toast notifications via `NotificationService`.

---

## 17. Session and CSRF Handling

- `app.config.ts` registers `provideHttpClient(withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }), withInterceptors([apiErrorInterceptor]))`.
- `apiErrorInterceptor` clones every `/api/` request with `withCredentials: true` and attaches `X-XSRF-TOKEN` (read from the `XSRF-TOKEN` cookie) on mutating methods (`POST`, `PUT`, `PATCH`, `DELETE`).
- `AuthService` explicitly calls `GET /api/v1/auth/csrf` prior to `login`, `restoreSession`, and `logout`.
- Session cookies are HTTP-only (`FIE_SESSION`) and managed exclusively by Spring Security.

---

## 18. Testing Architecture

Unit and integration tests run with **Vitest** and **jsdom** via `npm test -- --watch=false` (`ng test --watch=false`):

| Test File | Scope |
| --- | --- |
| `src/app/app.spec.ts` | App shell bootstrap and simplified login screen rendering |
| `src/app/core/guards/auth.guards.spec.ts` | Unauthenticated redirects, cross-role blocking (`TRAINER`/`LEARNER`/`DEVELOPER`), DebugSim access guard, login redirect guard |
| `src/app/features/auth/login.component.spec.ts` | Credential-only login, role redirects, missing/unsupported role handling, logout, 401 expiry redirect |
| `src/app/features/developer/developer-workspace.spec.ts` | Role normalization, Developer APIs, Trainer Incident APIs, Developer layout navigation & absence of retired features |
| `src/app/features/debugsim/debugsim.spec.ts` | DebugSim learner and trainer components/services |
| `src/app/features/learner/learner-mentor.component.spec.ts` | Learner Guided Mentor rendering of shared published incidents and anti-spoiler presentation |
| `src/app/layout/learner-layout.component.spec.ts` | Learner navigation boundaries & absence of retired trainer features |
| `src/app/layout/trainer-layout.component.spec.ts` | Trainer navigation & absence of Knowledge Bases, XML Batch Imports, and Knowledge Explorer |

---

## 19. Removed Legacy Features

The following retired features and their dead code were removed from the frontend:

1. **Knowledge Bases Management:**
   - Components: `trainer-knowledge-bases.component.*` (including spec), `trainer-add-knowledge.component.ts`, `knowledge-bases.component.*`, `knowledge-configurator.component.*`.
   - Service/Model/Asset: `knowledge-base.service.ts`, `KnowledgeBaseValidationResponse`, retired KB CRUD/upload interfaces & constants from `api.models.ts`, `extractSuggestedFactFields` / `extractIssueDetails` from `format.util.ts`, and `public/samples/framework-config-kb.yaml`.
   - Routes & Nav: `/trainer/knowledge-bases`, `/trainer/add-knowledge`, `/knowledge-bases`, `/knowledge-configurator`, and the Trainer sidebar entry.
2. **XML Batch Imports:**
   - Components: `trainer-batch-history.component.*` (including spec), `xml-one-click-import.component.*`, `batch-status-badge.component.ts`, `diagnostics-table.component.ts`.
   - Service/Model/Util: `xml-knowledge-batch.service.ts`, `xml-knowledge.models.ts`, `isXmlFile` from `format.util.ts`.
   - Routes & Nav: `/trainer/batch-imports` and the Trainer sidebar entry.
3. **Knowledge Explorer:**
   - Component: `knowledge-explorer.component.*` (including spec).
   - Service: `knowledge-explorer.service.ts`.
   - Routes & Nav: `/trainer/knowledge-explorer`, `/knowledge-explorer`, and the Trainer sidebar entry.
4. **Other Unrouted Legacy Artifacts:**
   - `features/dashboard/*`, `features/investigations/*`, `core/services/workspace-mode.service.ts`, and orphaned `features/settings/settings.component.{html,scss}` (replaced by inline template in `settings.component.ts`).

---

## 20. Current Limitations and Technical Debt

- **Retained legacy investigation reference fields:** `Investigation`, `CreateInvestigationRequest`, `ExecuteInferenceRequest`, `InferenceExecutionResult`, and `ReasoningTrace` in `api.models.ts` still carry `knowledgeBaseId` / `knowledgeBaseVersion` because the backend `/api/v1/investigations/**` API requires those foreign-key fields.
- **Starting new legacy investigations:** Because `/api/v1/knowledge-bases/**` is removed from the backend, `LearnerStartInvestigationComponent` directs learners primarily to **DebugSim Lab** and derives optional context options only from existing investigations returned by `GET /api/v1/investigations`. If zero retained investigations exist, learners cannot discover a legacy rule-based context from the UI.
- **In-memory inference executions:** `InferenceService` caches recent execution IDs in `sessionStorage` because the backend stores legacy inference executions in memory without a listing endpoint.
- **Bundle budget / Monaco assets:** Production builds should be monitored as `monaco-editor` and `chart.js` increase asset footprint.
- **Unused starter templates:** `src/app/app.html` and `src/app/app.scss` remain unused because `src/app/app.ts` uses an inline template.
- **Separate backend scope:** Backend removal of retired features is managed separately; this frontend no longer calls `/api/v1/knowledge-bases/**` or `/api/v1/knowledge-batches/**`.
