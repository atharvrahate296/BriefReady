# BriefReady — Master Project Build Plan

**Team:** Team Wandenreich (Rohan Kokatare — Team Lead; Krushnansh Meher; Atharv Rahate)  
**Product:** BriefReady — *Evidence-Grounded AI Requirement Intelligence System* ("The brief that shows its receipts.")  
**Source Documents:**
- [BriefReady_Problem_Statement.pdf](file:///c:/Users/victus/Documents/Hackathons/Hackwithpune/BriefReady_Problem_Statement.pdf)
- [BriefReady_Round1_Proposal_submission.pdf](file:///c:/Users/victus/Documents/Hackathons/Hackwithpune/BriefReady_Round1_Proposal_submission.pdf)

> **Build-Window Compliance Note:** Per General Rules 1 & 4, no product source code is written before the official hackathon build window opens. This document is the actionable engineering blueprint to execute during the build window.

---

## 1. Core Product Mandate & Non-Negotiable Invariants

BriefReady turns **one pasted project request** into an **editable draft brief**, a **deliverables checklist**, and **prioritised client questions** — separating what the client confirmed, what they said vaguely, and what they never decided, without silently inventing requirements.

### Six System Invariants (Release Gate G2 / G3)
1. **No `Confirmed` item without verified evidence** (an exact or normalised/fuzzy-located span in `originalRequest` that passes all 4 verification layers).
2. **No `Confirmed` item contradicted by a negation or condition in the quote** (exclusions become confirmed exclusions; conditionals carry their condition).
3. **No system text inside a client quotation block** (`Client wrote:` only ever renders verbatim substrings of `originalRequest`).
4. **No `Missing` item attributed to the client** (`Missing` items are labelled `Not stated by client`).
5. **A user edit never inherits client authority** (human edits/acceptances become `User-confirmed` with `Edited by you` / `You added`, never `Confirmed`).
6. **Insufficient evidence always resolves to `Unclear`** (every verification gate A–D can only demote, never promote; `UCRR = 0.00` is a hard release gate).

---

## 2. Judging Alignment (Rounds 2 & 3)

| Round | Criterion | Points | How Our Build Satisfies It |
| :--- | :--- | :--- | :--- |
| **Round 2 (The Build)** | Core workflow runs end to end | 30 | All 15 steps (Paste → Context/Extract → L0–L3 Verify → Classify → Gaps → Questions → Brief/Checklist → Review/Ledger → Copy) working live. |
| | Technical depth and reliability | 25 | 4-layer EGRV pipeline, Ajv double schema validation, retry/secondary/degraded rules-only fallback, property tests on all 6 invariants. |
| | Progress against the plan | 20 | Clear commit history mapped to Round 1 ADRs, MoSCoW scope, and M1–M6 milestones. |
| | The three improvements you named | 15 | **IMP-1 EGRV**, **IMP-2 CAMRD**, **IMP-3 ICQP** implemented with measurable evaluation scripts/tables. |
| | Usability so far | 10 | 40/60 two-pane desktop workspace + 360px mobile segmented view, named loading stages, one-click evidence highlight, clean copy. |
| **Round 3 (The Finish)** | Completeness of the product | 25 | All `Must` requirements (FR-01 to FR-14) + key `Should` items (evidence highlighting, markdown export, opt-in local draft, contradiction detection). |
| | The three improvements delivered | 20 | Benchmark results (70-item synthetic suite + single-prompt baseline comparison) for EGRV, CAMRD, ICQP. |
| | Reliability under normal use | 20 | All 10 exception paths handled gracefully; explicit failure states; zero silent empty briefs. |
| | Usability and real-world fit | 20 | UAT (`n = 8`) task completion & handover read-through; Assumption Ledger (`1.00` traceability); WCAG 2.2 AA polish. |
| | Documentation and roadmap | 15 | Architecture, API/model disclosures, AI assistance log, known limitations, and realistic post-hackathon roadmap. |

---

## 3. Architecture & Tech Stack (Single-Service MERN)

| Layer | Choice | Purpose & Constraints |
| :--- | :--- | :--- |
| **Frontend** | React + Vite | Two-pane workspace (40/60 desktop `>1024px`, segmented control `<768px` down to `360px`). Static build served by Express. |
| **Styling** | CSS Modules + Plain CSS | Zero extra toolchain; WCAG 2.2 AA target; status always encoded by **icon + text label + colour**. |
| **Backend** | Node.js + Express | Single deployable service (ADR-01). Holds AI API keys server-side, enforces rate/length limits, runs deterministic core + LLM calls. |
| **Validation** | Ajv + JSON Schema | Strict schema validation at both AI provider output boundary and Express API boundary (ADR-05). Never coerce invalid payloads with defaults. |
| **Database** | MongoDB *(disabled for request text)* | Part of MERN stack, deliberately **not used** to store pasted client requests (ADR-04: privacy, zero retention). |
| **Persistence** | Opt-in `localStorage` only | Browser-local draft saving with explicit user toggle and one-click clear (ADR-08). |
| **AI Provider** | 1 Primary + 1 Optional Secondary | Gemini- or OpenAI-class model supporting JSON-Schema structured output, `temperature: 0`, **no tools, no browsing**. |
| **Testing** | Jest + Supertest + React Testing Library | Unit/property tests for deterministic core, contract tests with recorded provider responses, API & UI tests, security & accessibility checks. |
| **Deployment** | Render or Railway | Single Node service serving Express API + static Vite `dist/`. |

### Trust Boundaries & Security Controls
1. **Browser (Untrusted):** Holds no API keys or authority; renders escaped text only (no `dangerouslySetInnerHTML`); pre-analysis disclosure banner informs user that text is sent to an external AI provider.
2. **Express Server (Trusted):** Only zone holding provider credentials. Input guard enforces length, emptiness, content-type, rate limiting, and idempotency key. Never logs request text or echoes prompt/text in error responses.
3. **AI Provider (Untrusted Output):** Pasted request is strictly delimited as untrusted data. Model has zero tool/network access. All model output is validated by Ajv and gated by deterministic code.

---

## 4. End-to-End 15-Step Pipeline & Three Technical Improvements

### Normal Execution Path (3 LLM Calls, ≤ 4 with 1 Repair, ≤ 5 with Fallback)
1. **INPUT (Steps 1–4):** Paste request → validate (length, emptiness, encoding) → freeze `originalRequest` with UTF-16 offset base + hash.
2. **UNDERSTAND (Steps 5–8):**
   - **Call 1 (Context + Candidate Extraction):** Detect up to 3 domains (`web`, `mobile`, `software/API`, `design`, `AI/ML`, `general`), project shape (`new build`, `redesign`, `feature addition`, `maintenance`), delivery model, and extract candidate requirements (`id`, `category`, `description`, `evidence.quote`, `evidence.start`, `evidence.end`, `priority`).
   - **Gate A (Schema & Range):** Ajv validation, closed enums, `0 <= start < end <= length`, `quote.length >= 4`. (1 repair attempt with error paths on failure, then secondary provider, then degraded rules-only mode).
   - **IMP-1: Evidence-Grounded Requirement Verification (EGRV — Step 7):**
     - **L0 Span Resolution (Gate B):** Exact match at claimed offset → document-wide exact → whitespace/Unicode-normalised search with index map → token-anchored fuzzy alignment (`>= 0.90` similarity, `>= 6` tokens, sentence-aligned). Failure → `UNLOCATED` → `Unclear`.
     - **L1 Polarity, Condition & Modality (Gate C):** Deterministic cue lexicons for negation (`not`, `no`, `without`), conditions (`if`, `when`, `unless`, `provided that`), optionality (`ideally`, `nice to have`, `maybe`), and quantifiers. Signature mismatch → `Unclear` (`NEGATED_OR_QUALIFIED`).
     - **Call 2 — L2 Adversarial Semantic Verdict:** Isolated LLM call receiving **only** `evidence.quote` and `description`. Must return `entails | partial | contradicts | unsupported` + list of any added content. Anything other than clean `entails` with zero added content → `Unclear`.
     - **L3 Grounding (Gate D):** Numbers, dates, actors, and deliverable nouns in `description` must appear in `evidence.quote` (or small reviewed synonym table). Missing → `Unclear`.
   - **Rule-Table Classification (Step 8):** Deterministic mapping into the **4 states**: `Confirmed`, `Unclear`, `Missing`, `User-confirmed` + `reasonCode` / `reasonText`. Blocking ambiguity (vague terms like *modern*, *simple*, *ASAP*) downgrades to `Unclear` and links the vague term.
3. **DECIDE (Steps 9–11):**
   - **IMP-2: Context-Aware Missing Requirement Detection (CAMRD — Step 9):**
     - Filter versioned JSON domain checklists by detected context.
     - **Absence check:** Candidate only if neither `originalRequest` nor any `Confirmed` item (including explicit exclusions like *"no blog"*) addresses it. Delegation (*"you choose the pages"*) generates a narrower question.
     - **Triage:** `essential` → enters **Missing** section; `recommended` → collapsed under *"Other considerations"*; `optional` → suppressed.
     - **Call 3 (Gap Contextualisation):** Rephrase taxonomy questions for the specific project (plus up to 3 visually marked free-text suggestions; cannot invent new must-haves).
   - **IMP-3: Intelligent Client Question Prioritisation (ICQP — Steps 10–11):**
     - Score each question `0–3` across **7 factors** (scope, delivery dependency, acceptance, rework risk, budget, deadline, implementation uncertainty) with explicit weights.
     - **Dedupe** by canonical field ID + token Jaccard `>= 0.75` (keep highest score + union of linked items).
     - **Suppress** any question whose field ID/grounding is already `Confirmed`.
     - **Dependency order** (prerequisite first, dependent marked conditional) and **cap at ≤ 8 questions** (essentials guaranteed inclusion). Display dominant factor + reason.
4. **DELIVER (Steps 12–15):**
   - **Deterministic Brief & Checklist Compiler:** Compiles brief strictly from `Confirmed` items; unresolved fields explicitly marked `To be confirmed`. Deliverables checklist lists `Confirmed` deliverables vs provisional items.
   - **Review UI & Assumption Ledger:** Inline editing (`Edited by you` badge, client quote preserved), manual status correction (`Unclear` → `User-confirmed`), and the **Assumption Ledger** (records `field`, `value`, `reason`, `resolvedQuestionOrGapId`, `timestamp` — nothing pre-filled).
   - **Copy / Export:** Clean Markdown/plain-text copy for Brief, Checklist, and Client Questions (with fallback selectable textarea if clipboard permission is denied).

---

## 5. Exception & Degraded-Mode Matrix (Must Handle All 10)

| Condition | Required Behaviour |
| :--- | :--- |
| **Empty input** | Inline validation message; zero API calls. |
| **Extremely vague** (*"need a site fast"*) | Low-signal banner; brief mostly `To be confirmed` placeholders; gaps dominate. |
| **Already complete** | *"This request covers the essentials"* banner; `<= 2` gaps; no manufactured questions. |
| **Contradictory requirements** | Both items marked `Unclear`; side-by-side conflict card; 1 disambiguating question. |
| **Multiple project categories** | Union of domain templates, deduplicated by `fieldId`, grouped by workstream. |
| **Non-project input** (recipe, complaint) | *"This does not look like a project request"* notice with optional continue using `general` domain. |
| **Provider failure** | Retry → secondary provider → **degraded rules-only mode** (amber banner, fewer confirmations) → explicit error with input preserved. |
| **Invalid model output** | Ajv validation → 1 repair attempt with error paths → secondary provider → degraded mode. |
| **Unsupported quotation** | Downgrade to `Unclear`; hide unverified quote; show reason code. |
| **Prompt injection in request** | Delimited as untrusted data; no tools to hijack; schema + L0–L3 gates still enforce zero unverified confirmations. |

---

## 6. Phased Build Schedule & Workstreams

> **Rule:** Schedule the safety-critical verification & deterministic core **first** (70% planned work, 30% integration/failure-path buffer) so UI components bind to stable, tested contracts.

### Phase 1 — Repo, Contracts & Deterministic Core (Safety-Critical Path)
- [ ] **Scaffold monorepo / single-service layout:** `server/` (Express, Ajv, pipeline) + `client/` (React + Vite + CSS Modules) + `shared/` (JSON Schemas, domain templates, reason codes).
- [ ] **Define JSON Schemas & Reason Codes:** Extraction schema, L2 verdict schema, gap context schema, API request/response schemas.
- [ ] **Build Input Guard & Freeze:** Length/emptiness/encoding checks, rate limiter, `originalRequest` UTF-16 offset preservation.
- [ ] **Build IMP-1 Deterministic Layers (L0, L1, L3) & Rule Table:**
  - L0 span resolver (exact → normalised index map → token-anchored fuzzy `>= 0.90`, `>= 6` tokens).
  - L1 polarity/condition/optionality/quantifier cue lexicons & signature comparator.
  - L3 numeric/date/actor/deliverable grounding check.
  - Deterministic 4-state rule table + ambiguity detector (`modern`, `simple`, `ASAP`, etc.).
- [ ] **Build Versioned Domain Checklists & IMP-2 (CAMRD):** `web`, `mobile`, `software_api`, `design`, `ai_ml`, `general` JSON templates with `essential` / `recommended` / `optional` tiers, exclusion handling, and absence heuristics.
- [ ] **Build IMP-3 (ICQP) & Brief Compiler:** 7-factor weighted scorer, Jaccard `>= 0.75` dedupe, confirmed-set suppression, dependency ordering, 8-question cap, deterministic brief/checklist compiler (`To be confirmed` placeholders).
- [ ] **Write Property Tests for All 6 Invariants** before wiring LLMs.

### Phase 2 — AI Provider Abstraction & Pipeline Orchestration
- [ ] **Provider Registry:** Primary + optional secondary provider adapter (JSON-Schema mode, `temperature: 0`, 45s hard timeout, retry + repair loop).
- [ ] **Degraded Rules-Only Mode:** Fallback path when providers fail or time out.
- [ ] **3-Call Orchestrator:** Wire Call 1 (Context + Candidates) → Gate A → L0 → L1 → Call 2 (Isolated L2 Verdict) → L3 → Rule Table → CAMRD + Call 3 (Gap Context) → ICQP → Brief Compiler.
- [ ] **Contract & API Tests:** Jest + Supertest with recorded provider fixtures covering all 10 exception paths.

### Phase 3 — Frontend Workspace, Assumption Ledger & Accessibility
- [ ] **Pre-Analysis Disclosure & Input View:** Single textarea, example loader (clearly labelled), external-AI notice.
- [ ] **Named-Stage Loading & Error/Degraded Banners:** *"Reading the request… Checking quotations… Finding open decisions…"*
- [ ] **Two-Pane Workspace (40/60 Desktop, Segmented `<768px`):**
  - Left pane: Immutable `originalRequest` with interactive evidence highlighting + scroll-to-span (`Show in request`).
  - Right pane: 4 always-ordered sections (`Confirmed`, `Unclear`, `Missing`, `User-confirmed`), editable brief with `To be confirmed` placeholders, deliverables checklist, `<= 8` ranked questions with dominant-factor tags.
- [ ] **Assumption Ledger & Provenance:** Inline editing (`Edited by you`), manual status correction (`Unclear` → `User-confirmed`), Ledger panel requiring reason + recording timestamp + resolved gap/question ID.
- [ ] **Copy & Export:** Clean text/Markdown copy for Brief, Checklist, and Questions (+ selectable fallback); opt-in `localStorage` draft with clear button.
- [ ] **Accessibility & Security Pass:** Keyboard navigation, `aria-live` announcements, icon+text+colour status, 200% zoom reflow, CSP & HTML escaping.

### Phase 4 — Evaluation, Benchmarking & Submission Readiness
- [ ] **70-Item Synthetic Benchmark:** Author/label 70 requests across the 10 categories (clear, vague, missing budget, missing deadline, conditional, exclusions, conflicts, prompt injection, multi-deliverable, non-project).
- [ ] **Run Metrics & Single-Prompt Baseline Comparison:** Measure `UCRR` (must be `0.00`), `EQVR` (`>= 0.95`), `SESR` (`>= 0.90`), `FCR` (`<= 0.05`), CAMRD precision/recall, ICQP relevance/duplication/suppression.
- [ ] **Moderated UAT (`n = 8`):** Task completion, handover read-through, and assumption traceability (`1.00` target).
- [ ] **Deploy & Document:** Deploy single Node service to Render/Railway; prepare Round 2/3 evidence tables, contribution logs, and AI disclosure.

---

## 7. Team Role Allocation (During Build Window)

| Member | Role | Primary Ownership |
| :--- | :--- | :--- |
| **P1 — Rohan Kokatare** | Team Lead — Product & Requirements Lead | Domain checklists (CAMRD), ICQP factor weights, 70-item benchmark & UAT coordination, brief compiler rules, submission docs. |
| **P2 — Krushnansh Meher** | Frontend & UX Engineer | React + Vite two-pane workspace, evidence highlighting, inline brief editor, Assumption Ledger UI, copy/export, WCAG 2.2 AA & responsive CSS. |
| **P3 — Atharv Rahate** | Backend & AI Pipeline Engineer | Express API, input guard, Ajv schemas, provider registry & fallback/degraded mode, L0–L3 EGRV verification engine, Jest/Supertest & property tests. |

---

## 8. Explicit Cut List (If Time Runs Tight)

Cut in this exact order — **never** cut EGRV, the 4-state rule table, quotations, placeholders, ranked questions, or the Assumption Ledger:
1. `Could`: PDF export, brief revision comparison.
2. `Should`: Explainable readiness score (FR-16), contradiction detection (FR-15), Markdown file download (clipboard copy suffices), opt-in `localStorage` draft.
3. **Hard Floor (MVP):** One input, validated extraction, L0–L3 verification, 4 states, verbatim quotations, 6-field web/general checklist, editable brief with `To be confirmed`, confirmed-only checklist, `<= 8` ranked questions, Assumption Ledger, copy actions, and explicit failure states.
