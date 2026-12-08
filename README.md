# BriefReady

**The brief that shows its receipts.**

BriefReady is an evidence-grounded AI requirement intelligence system. Paste one client project request and get back an editable **draft brief**, a **deliverables checklist**, and a short list of **prioritised client questions** — where every line marked *confirmed* is backed by a verbatim quotation from the client's own words.

It does not silently invent requirements. If the client never said it, BriefReady says so.

<p>
  <img alt="Node.js" src="https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black" />
  <img alt="Express" src="https://img.shields.io/badge/express-4-000000?logo=express&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-vitest-6E9F18?logo=vitest&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-blue.svg" />
</p>

---

## Table of contents

- [The problem](#the-problem)
- [What BriefReady does](#what-briefready-does)
- [The four states](#the-four-states)
- [Core guarantees](#core-guarantees)
- [Feature highlights](#feature-highlights)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Available scripts](#available-scripts)
- [API at a glance](#api-at-a-glance)
- [Privacy, security, and trust boundaries](#privacy-security-and-trust-boundaries)
- [Testing](#testing)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Documentation](#documentation)
- [Team](#team)
- [License](#license)

---

## The problem

Client requirements arrive as a paragraph in an email or a rushed chat message:

> "We need a modern website built quickly for our bakery. We definitely need Home, Menu, and Contact pages with a contact form. We do not need a blog or online payments right now. Our designer will send the logo by Friday, and we want to launch by 15 March if all copy is ready on time."

Hidden inside that message are confirmed deliverables, explicit exclusions, a conditional deadline, a client-side dependency, two missing budget decisions, and the vague words *modern* and *quickly*. Most tools summarise this text and quietly fill the gaps with assumptions. The freelancer then quotes the wrong scope and discovers the gap weeks later.

BriefReady's job is to **separate what the client confirmed, what they said vaguely, and what they never decided** — and to keep that separation visible all the way into the final brief.

## What BriefReady does

| Stage | Output |
| :--- | :--- |
| **Understand** | Detects the project domain(s), project shape, and delivery model, then extracts candidate requirements with exact character offsets. |
| **Verify** | Runs every candidate through a layered set of deterministic and semantic evidence gates. Anything unverified is demoted, never promoted. |
| **Classify** | Sorts every item into `Confirmed`, `Unclear`, `Missing`, or `User-confirmed`, each with a machine-readable reason code. |
| **Decide** | Finds essential decisions the client never made and ranks the questions worth asking, capped at 8. |
| **Deliver** | Compiles a deterministic brief, a deliverables checklist, and copy-ready client questions. |

## The four states

| State | Meaning | How it is produced |
| :--- | :--- | :--- |
| **Confirmed** | The client explicitly stated this, and the statement passed all verification gates. | Only by the deterministic rule table. |
| **Unclear** | It was mentioned, but it is vague, conditional, optional, contradicted, ungrounded, or unverified. | Any failed gate demotes the item here. |
| **Missing** | An essential decision that appears nowhere in the request. | Domain checklist absence detection (CAMRD). Always labelled *Not stated by client*. |
| **User-confirmed** | You edited or accepted something yourself. | Human edits are recorded in the Assumption Ledger and never inherit client authority. |

Every status is shown with an **icon + text label + colour**, so meaning never depends on colour alone.

## Core guarantees

These invariants are enforced by deterministic code, not by prompt wording:

1. **No `Confirmed` item without verified evidence.** The quotation must resolve to a real span of the original request and pass all gates.
2. **No `Confirmed` item contradicted by a negation or condition.** Exclusions become confirmed exclusions; conditions keep their condition.
3. **No system text inside a client quotation.** A `Client wrote:` block only ever renders a verbatim substring of `originalRequest`.
4. **No `Missing` item attributed to the client.** Missing items are labelled `Not stated by client`.
5. **A user edit never inherits client authority.** Edits become `User-confirmed` with `Edited by you` / `You added`.
6. **Insufficient evidence always resolves to `Unclear`.** Every gate can only demote an item, never promote it.

## Feature highlights

- **Evidence-first extraction** — each requirement carries a verbatim quote and UTF-16 start/end offsets.
- **Four-layer verification (EGRV)** — span resolution, polarity/condition analysis, an isolated adversarial semantic check, and numeric/actor grounding.
- **Deterministic rule table** — the model can propose, but only code can confirm.
- **Context-aware gap detection (CAMRD)** — versioned checklists for web, mobile, API/software, design, AI/ML, and general projects.
- **Question prioritisation (ICQP)** — seven weighted factors, deduplication, suppression of already-answered questions, dependency ordering, and a hard cap of 8.
- **Conflict detection** — catches contradictory quantities (for example "2 weeks" vs "6 weeks") within the same requirement category.
- **Deterministic brief compiler** — confirmed items only; unresolved fields render as `To be confirmed`.
- **Assumption Ledger** — every human decision requires a reason and is timestamped and traceable.
- **One-click evidence highlighting** — jump from a claim to the exact sentence in the original request.
- **Copy-ready output** — clean Markdown/plain text for the brief, checklist, and client questions, with a selectable fallback if clipboard access is denied.
- **Privacy by default** — no database, no request logging, no persistence. An opt-in local draft is the only storage.
- **Graceful degradation** — if AI providers fail, the app falls back to a deterministic rules-only mode and clearly says so.
- **Responsive workspace** — a two-pane desktop review view and a segmented mobile view.

## How it works

```
Browser (React 19 + Vite)
   │  POST /api/analyze  { requestText }
   ▼
Express API (server/index.js)
   │
   ├─ inputGuard ......... rate limit · length · control characters · SHA-256 hash
   │
   ├─ pipeline.js
   │    ├─ Call 1 ....... context + candidate extraction        (Gemini / OpenAI)
   │    ├─ EGRV ......... L0 span → L1 polarity → L2 semantic → L3 grounding
   │    │                  (L2 is a second, isolated model call)
   │    ├─ rule table ... four-state classification + reason codes
   │    ├─ CAMRD ........ missing-requirement detection
   │    ├─ Call 3 ....... optional rephrasing of gap questions   (Gemini / OpenAI)
   │    ├─ ICQP ......... scoring, dedupe, suppression, ranking
   │    └─ compiler ..... brief + deliverables checklist + Markdown
   │
   └─ serves client/dist in production
```

A normal analysis performs **3 logical model calls**: extraction, adversarial verification, and gap contextualisation. Each call can be retried once for schema repair and failed over to a second provider if both keys are configured, so the worst case uses more network attempts. If no provider is available or all calls fail, the pipeline switches to **degraded rules-only mode** and confirms nothing.

### Verification gates

| Gate | Layer | What it checks | Result on failure |
| :--- | :--- | :--- | :--- |
| **A** | Schema and range | Strict Ajv validation, closed enums, `0 ≤ start < end ≤ length`, quote length ≥ 4. | Repair once, then fall back; never coerce. |
| **B** | L0 — span resolution | Exact offset match → document-wide exact match → whitespace/Unicode-normalised match → token-anchored fuzzy match (Jaccard ≥ 0.90, ≥ 6 tokens, sentence-aligned). | `UNLOCATED` → `Unclear`; the quote is hidden. |
| **C** | L1 — polarity and modality | Deterministic lexicons for negation, conditions, optionality, and quantifiers. | `NEGATED_OR_QUALIFIED` / `OPTIONAL_FEATURE` → `Unclear`. |
| **D** | L2 — semantic entailment | An isolated model call sees only the quote and the claim. It must answer `entails` with **zero** added content. | `PARTIAL_SUPPORT` / `CONTRADICTED_BY_QUOTE` / `UNSUPPORTED_BY_QUOTE` → `Unclear`. |
| **E** | L3 — grounding | Numbers, dates, actors, and deliverable nouns in the claim must appear in the quote or a small reviewed synonym table. | `MISSING_GROUNDING` → `Unclear`. |
| **F** | Ambiguity | Vague qualifiers such as *modern*, *simple*, *ASAP*, *scalable*, or *etc.* | `AMBIGUOUS_QUALIFIER` → `Unclear`, with an actionable prompt. |

L2 is never shown the original request, only the verified quotation — so it cannot be talked into confirming invented scope.

### The three technical improvements

| ID | Name | Purpose |
| :--- | :--- | :--- |
| **IMP-1** | Evidence-Grounded Requirement Verification (EGRV) | Guarantees every confirmation is traceable to real client text through independent deterministic and semantic layers. |
| **IMP-2** | Context-Aware Missing Requirement Detection (CAMRD) | Selects the right domain checklists, respects explicit exclusions and delegation, and triages gaps into essential/recommended/optional. |
| **IMP-3** | Intelligent Client Question Prioritisation (ICQP) | Ranks only the questions that change scope, cost, or delivery, removes duplicates and already-answered questions, and caps the list at 8. |

## Tech stack

| Layer | Technology | Why |
| :--- | :--- | :--- |
| Frontend | React 19, Vite, lucide-react | Fast two-pane review workspace with no heavy UI framework. |
| Styling | Plain CSS (neo-brutalist design system) | Zero build complexity; status always encoded by icon + label + colour. |
| Backend | Node.js, Express 4 | Single deployable service that keeps API keys server-side. |
| Validation | Ajv + JSON Schema | Strict validation at both the AI boundary and the HTTP boundary. |
| AI providers | Google Gemini and/or OpenAI | JSON-schema structured output at `temperature: 0`, no tools, no browsing. |
| Testing | Vitest, Supertest | Unit, invariant, pipeline, and API integration tests. |
| Persistence | None (opt-in `localStorage` only) | Privacy: client request text is never stored server-side. |

## Project structure

```
.
├── client/                     React single-page application
│   ├── index.html
│   ├── vite.config.js          Dev server on :3000, proxies /api → :3001
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx             Workspace, tabs, ledger, highlighting, copy
│   │   ├── utils/
│   │   │   └── briefHelpers.js Client-side brief compiler and copy formatters
│   │   └── styles/
│   │       └── neoBrutalism.css
│   └── dist/                   Production build (generated)
│
├── server/                     Express API and deterministic core
│   ├── index.js                App factory, routes, security headers, static serving
│   ├── inputGuard.js           Validation, rate limiting, hashing, input freeze
│   ├── pipeline.js             15-step orchestration
│   ├── aiProvider.js           Gemini/OpenAI adapters, repair, retry, fallback
│   ├── rulesFallbackExtractor.js Degraded-mode sentence extractor
│   ├── verification/
│   │   └── egrv.js             L0/L1/L3 checks, ambiguity detection, rule table
│   ├── camrd.js                Context-aware missing-requirement detection
│   ├── icqp.js                 Question scoring and prioritisation
│   ├── conflictDetector.js     Quantity conflict detection
│   └── briefCompiler.js        Deterministic brief and checklist compiler
│
├── shared/                     Code shared by client, server, and tests
│   ├── schemas.js              Ajv schemas for every AI call and API input
│   ├── domainTemplates.js      Versioned domain checklists and ICQP weights
│   ├── reasonCodes.js          Status, category, domain, and reason enums
│   └── lexicons.js             Negation, condition, optionality, vagueness lexicons
│
├── tests/                      Vitest + Supertest suites
│   ├── api.test.js
│   ├── egrv.test.js
│   └── camrd_icqp.test.js
│
├── docs/                       Extended documentation
│   ├── ARCHITECTURE.md
│   └── API.md
│
├── .env.example
├── package.json
├── vitest.config.js
├── PROJECT_BUILD_PLAN.md       Original engineering blueprint
├── LICENSE.md
└── README.md
```

## Getting started

### Prerequisites

- **Node.js 18 or newer** (Node 20+ recommended; developed on Node 22)
- **npm 9 or newer**
- Optional: a **Gemini** and/or **OpenAI** API key for AI-verified mode

> No API key? Continue anyway. BriefReady runs in **degraded rules-only mode**: the full UI, gap detection, prioritisation, brief, and checklist all work, but nothing is marked `Confirmed`. That behaviour is intentional and is exercised by the test suite.

### 1. Clone and install

```bash
git clone https://github.com/atharvrahate296/BriefReady.git
cd BriefReady
npm install
```

### 2. Create your `.env`

```bash
# macOS / Linux
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

A minimal development configuration:

```env
PORT=3001
NODE_ENV=development

PRIMARY_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-key-here
GEMINI_MODEL=gemini-2.5-flash
```

> **Why `PORT=3001`?** In development, Vite serves the UI on port **3000** and proxies `/api` requests to **3001**. If both processes try to use 3000, the dev server and API collide. In production (`npm start`), the Express server serves both the API and the built UI on `PORT`, so any free port works.

### 3. Run in development

```bash
npm run dev
```

| Service | URL |
| :--- | :--- |
| Web UI (Vite) | http://localhost:3000 |
| API (Express) | http://localhost:3001 |
| Health check | http://localhost:3001/api/health |

`npm run dev` starts both processes with colour-coded logs (`API` in cyan, `UI` in yellow). Edit files and both sides reload automatically.

### 4. Build and run for production

```bash
npm run build     # builds client/dist
npm start         # serves the API and the built UI from one Node process
```

Open `http://localhost:<PORT>` (default `3001` if `PORT` is unset). The Express server exposes the SPA for every non-`/api` route, so client-side navigation works on refresh.

### 5. Verify the installation

```bash
curl http://localhost:3001/api/health
```

```json
{ "status": "ok", "providerConfigured": true, "persistence": "none" }
```

If `providerConfigured` is `false`, the app will still run, but only in degraded mode.

## Environment variables

All variables are optional; the defaults below are the values the code falls back to.

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3001` | HTTP port for the Express server. Use `3001` in development. |
| `NODE_ENV` | — | Informational environment label. |
| `PRIMARY_PROVIDER` | `gemini` | `gemini` or `openai`. Determines provider order; the other configured provider becomes the fallback. |
| `GEMINI_API_KEY` | — | Enables the Gemini adapter. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID. Must support JSON-schema structured output. |
| `OPENAI_API_KEY` | — | Enables the OpenAI adapter. |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI model ID. Must support JSON-schema structured output. |
| `MAX_REQUEST_CHARS` | `25000` | Maximum accepted request length. |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate-limit window in milliseconds. |
| `RATE_LIMIT_MAX_REQUESTS` | `30` | Maximum analyses per IP per window. |
| `PROVIDER_TIMEOUT_MS` | `45000` | Hard timeout for a single provider call. |

> **Note:** the API input schema in `shared/schemas.js` also declares a 25,000-character maximum. If you raise `MAX_REQUEST_CHARS`, update that schema too.

At least one provider key enables **AI-verified mode**. With both keys set, the non-primary provider is used automatically if the primary fails.

## Available scripts

| Script | What it does |
| :--- | :--- |
| `npm run dev` | Runs the API and Vite dev server together. |
| `npm run dev:server` | Runs only the API with `node --watch`. |
| `npm run dev:client` | Runs only the Vite dev server. |
| `npm run build` | Builds the production client into `client/dist`. |
| `npm start` | Starts the Express server (serves the built client if present). |
| `npm test` | Runs the full Vitest suite once. |
| `npm run test:watch` | Runs tests in watch mode. |

## API at a glance

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service status, whether a provider is configured, and the persistence policy. |
| `GET` | `/api/example` | Returns the illustrative bakery request used by the "Load example" button. |
| `POST` | `/api/analyze` | Runs the full analysis pipeline and returns an `AnalysisResult`. |

```bash
curl -X POST http://localhost:3001/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "requestText": "We need a website with Home and Contact pages. No blog. Launch by 15 March."
  }'
```

The response contains the four-state items, conflicts, missing essentials, ranked questions, the compiled brief, the deliverables checklist, Markdown export, and stage timings. See **[docs/API.md](docs/API.md)** for the full request/response reference and error codes.

## Privacy, security, and trust boundaries

BriefReady is built around three zones with different trust levels.

| Zone | Trust | Controls |
| :--- | :--- | :--- |
| **Browser** | Untrusted | Holds no API keys or authority. Renders escaped text only (no `dangerouslySetInnerHTML`). Shows a pre-analysis disclosure that the request is sent to an external AI provider. |
| **Express server** | Trusted | The only zone with provider credentials. Enforces size limits, content type, control-character rejection, rate limiting, and request freezing. Never logs request text and never echoes input or stack traces in errors. |
| **AI provider** | Untrusted output | The client request is delimited as untrusted data inside `<CLIENT_REQUEST>` tags. The model has no tools and no browsing. Every response is schema-validated and gated by deterministic code. |

Additional measures:

- **No persistence.** Request text is never written to a database or file. Only a truncated SHA-256 hash and a random analysis ID are returned.
- **Opt-in local draft.** The browser can save the current request to `localStorage` only when you enable the toggle. A one-click clear removes it.
- **Rate limiting.** In-memory sliding windows per IP prevent abuse (`429` with `Retry-After` seconds in the message).
- **Security headers.** `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
- **Prompt-injection resistance.** Instructions inside the client request are treated as data, there are no tools to hijack, and the verification gates still require evidence before any confirmation.
- **Safe errors.** Malformed JSON, oversized bodies, empty input, and provider failures all return controlled messages while preserving the user's input in the UI.

## Testing

```bash
npm test
```

The suite runs with Vitest and covers:

- **API integration** (`tests/api.test.js`) — health, example, empty input, degraded end-to-end analysis, non-project detection, and prompt-injection resistance.
- **Verification invariants** (`tests/egrv.test.js`) — exact/normalised/fuzzy span resolution, fabricated quotes, negation mismatch, dropped conditions, optional features, ungrounded numbers and actors, and the rule that no item becomes `Confirmed` without passing every gate.
- **Gaps and questions** (`tests/camrd_icqp.test.js`) — exclusion handling, delegation questions, the 8-question cap, ranking, dependency ordering, and `To be confirmed` placeholders in the compiled brief.

Tests do not call external AI providers; pipeline tests use `forceDegraded: true`.

## Known limitations

- **Verification is deliberately conservative.** When in doubt, BriefReady says `Unclear` rather than guessing. Expect to resolve some items manually.
- **L2 depends on a provider.** Without an API key, semantic entailment cannot run, so nothing is confirmed in degraded mode.
- **Conflict detection is narrow.** It compares typed quantities within the same requirement category; it does not reason about arbitrary logical contradictions.
- **Rate limits are per process.** They live in memory and reset on restart; multi-instance deployments would need a shared store.
- **No authentication.** The app is designed as a single-user local or demo deployment.
- **Evaluation harness not included.** The build plan defines a 70-item synthetic benchmark and metrics (UCRR, EQVR, SESR, FCR); those are design targets, not scripts shipped in this repository.
- **Export formats.** Copy-to-clipboard and Markdown text are supported; PDF export and revision comparison are not implemented.
- **English-oriented lexicons.** Deterministic cue detection is tuned for English client requests.

## Roadmap

- PDF export and brief revision comparison.
- A reproducibility harness for the synthetic benchmark and public metric results.
- Optional multi-language cue lexicons.
- Streaming stage updates instead of timed loading labels.
- Shared (Redis) rate limiting for multi-instance deployment.
- Pluggable provider adapters beyond Gemini and OpenAI.
- Accessibility audit to WCAG 2.2 AA with automated checks in CI.

## Documentation

| Document | Contents |
| :--- | :--- |
| **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** | Module map, pipeline internals, verification gates, CAMRD taxonomy, ICQP scoring, frontend state, failure handling, and extension guides. |
| **[docs/API.md](docs/API.md)** | Endpoint reference, request/response schemas, field tables, example payloads, and error handling. |
| **[PROJECT_BUILD_PLAN.md](PROJECT_BUILD_PLAN.md)** | The original engineering blueprint, scope, invariants, and hackathon judging alignment. |
| **[LICENSE.md](LICENSE.md)** | MIT license. |

## Team

Built by **Team Wandenreich**:

| Member | Role |
| :--- | :--- |
| **Rohan Kokatare** | Team Lead — Product & Requirements |
| **Krushnansh Meher** | Frontend & UX Engineering |
| **Atharv Rahate** | Backend & AI Pipeline Engineering |

## License

Released under the [MIT License](LICENSE.md). You are free to use, modify, and distribute this software with attribution.

---

<p align="center"><em>BriefReady — because a brief without evidence is just a guess.</em></p>
