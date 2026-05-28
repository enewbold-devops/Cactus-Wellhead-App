# Cactus Wellhead MTR Portal
### E-Newbold Technologies - developer@e-newbold.com

> **Full-stack Mill Test Report intake, CMS validation, and approved provider correlation portal.**  
> Built on React 18 + Vite (client) · Express.js (server) · Azure Functions (backend API) · Azure App Service (Windows, Node.js).

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Business Context](#2-business-context)
3. [MTR Intake SOP — Gate Framework](#3-mtr-intake-sop--gate-framework)
4. [Architecture](#4-architecture)
5. [Project Structure](#5-project-structure)
6. [Technology Decisions](#6-technology-decisions)
7. [Azure Functions API Reference](#7-azure-functions-api-reference)
8. [Component & Module Reference](#8-component--module-reference)
9. [Bug Fixes Applied](#9-bug-fixes-applied)
10. [Local Development](#10-local-development)
11. [Production Build](#11-production-build)
12. [Azure App Service Deployment](#12-azure-app-service-deployment)
13. [Environment Variables](#13-environment-variables)
14. [Known Gaps & Future Iteration](#14-known-gaps--future-iteration)

---

## 1. Project Overview

The Cactus Wellhead MTR Portal is a production-grade web application that operationalizes the MTR (Mill Test Report) intake and CMS (Cactus Master Specification) validation workflow. It provides field quality engineers and quality assurance personnel with a single interface to:

- **Submit** MTR documents (PDF, DOCX, XLSX, JPG, PNG, TIF) for automated processing
- **Track** case status in real-time through the multi-stage Azure Functions processing pipeline
- **Review** gate-by-gate validation results against applicable CMS specifications
- **Browse** the Approved Provider List (APL) and CMS-to-process-code crosswalk matrix

The application was migrated during the March 5, 2026 design session from a standalone vanilla JavaScript SPA to a full-stack monorepo with a React client and an Express.js server proxy, targeting Azure App Service (Windows, Node.js).

---

## 2. Business Context

**Cactus Wellhead (Cactus, Inc. / NYSE: WHD)** is a surface pressure control equipment and field services company covering the full well lifecycle — drilling, completion, and production. Core product lines include:

| Product / Service | Description |
|---|---|
| SafeDrill® wellhead systems | Surface pressure control for drilling operations |
| Frac equipment | Frac stacks, zipper manifolds |
| Production trees | Surface equipment for production phase |
| FlexSteel® | Spoolable pipe technologies |
| Field Services | Installation, maintenance, frac operations support |

As of **January 1, 2026**, Cactus completed the acquisition of 65% of Baker Hughes' surface pressure control business, forming **Cactus International** with expanded Middle East NOC/IOC aftermarket exposure.

### Why MTR Validation Matters

All pressure-bearing material at Cactus is governed by **Cactus Master Specifications (CMS)**. Every material shipment must be accompanied by a Mill Test Report attesting to five critical-to-quality (CTQ) characteristics:

| CTQ | Governed By |
|---|---|
| Chemical composition | CMS chemistry tables by grade |
| Mechanical properties (UTS, YS, elongation) | CMS mechanical limits |
| Charpy/CVN impact energy | CMS-004 |
| Heat treatment traceability | Material-specific CMS (e.g., CMS-107, CMS-118) |
| Hardness | CMS base requirements (CMS-002) |

Failure to validate these properties against the applicable CMS stack before material enters the manufacturing or field service flow creates safety and regulatory risk in a high-pressure wellbore environment.

---

## 3. MTR Intake SOP — Gate Framework

The intake workflow is organized as a **five-gate sequential model**. Each gate must pass before the next is evaluated. Gates can yield four result states: `pass`, `fail`, `pending`, or `open`.

```
┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐
│  Gate 0 │ → │  Gate 1 │ → │  Gate 2 │ → │  Gate 3 │ → │  Gate 4 │
│Complete-│    │Identity │    │Technical│    │Provider │    │ Record  │
│  ness   │    │Traceabil│    │  CTQ    │    │  Match  │    │  Lock   │
└─────────┘    └─────────┘    └─────────┘    └─────────┘    └─────────┘
```

### Gate 0 — Packet Completeness

Validates that all minimum required data elements are present before technical review begins.

**Required fields (all sources):**
- Heat number / lot number
- PO number / line reference
- Material specification and revision
- Chemistry table (all required elements)
- Mechanical test results (UTS, YS, elongation, RA)
- Hardness values
- Test lab / provider identification

**Conditional fields (triggered by material type / service class):**
- Charpy/CVN impact test results
- Heat treatment certification
- NDT report

> If Gate 0 fails, a specific punch list of missing fields is returned. The case is held; technical validation does not begin until the packet is complete.

---

### Gate 1 — Identity and Traceability

Confirms that the heat number on the MTR physically matches the PO, the receiving record, and the physical tag on the material.

**API fields populated on pass:**
| Field | Description |
|---|---|
| `heat_number` | Extracted heat/lot identifier |
| `po_reference` | Matched PO number/line (note: field is `po_reference`, not `po_number`) |

> Any identity break triggers a Quality hold and stops all downstream processing.

---

### Gate 2 — Technical CTQ Validation

Chemistry, mechanical properties, Charpy results, heat treatment traceability, and hardness are checked against CMS limits and flowdown triggers for the resolved CMS stack.

**This gate may return `pending`** during the Azure Functions asynchronous processing pipeline (vectorization + LLM-based classification). The UI surfaces this state; operators should wait for polling to resolve it.

**Primary CMS specifications:**

| Spec | Scope |
|---|---|
| CMS-002 | Base requirements — forgings and wrought products |
| CMS-004 | Charpy / CVN impact framework |
| CMS-107 | 4140 low-alloy steel |
| CMS-118 | 4340 low-alloy steel |
| CMS-303 | 17-4PH precipitation hardening stainless — NACE route |
| CMS-305 | Alloy 718 / API 6ACRA / NACE route |
| COATING_PLATING | Surface treatment requirements |

---

### Gate 3 — Approved Provider Correlation

The named test lab or process provider is validated against the **Approved Provider List (APL)** at site level.

**Validation must confirm:**
1. Provider is `Active` (not `Inactive`)
2. Process code on the MTR matches an approved process code for that site
3. Approval is for the specific **site/facility** — not just the corporate entity

**Risk escalation conditions:**

| Condition | Disposition |
|---|---|
| `"ADDRESS NEEDS MANUAL REVIEW"` | Quality hold → manual review queue |
| `"SINGLE SOURCE — risk review required"` | Risk queue → Procurement + Quality notified |
| Provider not found in APL | `Needs Review` — **do not auto-reject**; human judgment required |

---

### Gate 4 — Record Lock and Disposition

Accepted cases are locked to an immutable quality record. Lock fields include:

- CMS revision and effective date
- Matched provider IDs (APL entry reference)
- Heat / lot number and PO line
- Dispositioner identity and date

> **Current status:** Gate 4 disposition is a backend operation. A human disposition UI (SDR workflow) is identified as a future iteration item — see [Section 14](#14-known-gaps--future-iteration).

---

### SOP Status → Processing Pipeline Mapping

| API Status | Pipeline Stage | Gate Stage |
|---|---|---|
| `queued` | Queued in Azure Storage Queue | Pre-Gate 0 |
| `processing` | Docling document extraction running | Pre-Gate 0 |
| `complete` | Extraction done, vectorization pending | Pre-Gate 0 |
| `vectorizing` | LanceDB embedding running | Pre-Gate 0 |
| `validation_ready` | All gates evaluated — awaiting review | Gates 1–3 done |
| `under_review` | In human review queue | Gate 3 escalation |
| `accepted` | Gate 4 complete | Gate 4 done |
| `accepted_with_conditions` | SDR issued | Gate 4 conditional |
| `rejected` | Formally rejected | Gate 4 fail |
| `deviation_required` | SDR required before acceptance | Gate 4 hold |
| `failed` | Pipeline error — Docling failure | — |
| `vectorize_failed` | Pipeline error — LanceDB failure | — |
| `queue_error` | Queue submission degraded | — |

---

## 4. Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                        Browser (React 18)                          │
│   SubmitMtr │ CaseStatus │ CmsLookup │ History                     │
└──────────────────────┬─────────────────────────────────────────────┘
                       │  /api/* (relative)
                       │  Dev: Vite proxy → :8080
                       │  Prod: same origin
                       ▼
┌────────────────────────────────────────────────────────────────────┐
│               Express.js Server  (server/index.js)                 │
│                                                                     │
│   • Serves client/dist from server/public/ (static)               │
│   • SPA fallback: all non-/api/ routes → index.html               │
│   • /api/* → proxy → Azure Functions  (AZURE_FUNCTIONS_URL)       │
└──────────────────────┬─────────────────────────────────────────────┘
                       │  AZURE_FUNCTIONS_URL (server-side env var)
                       │  Never exposed to browser
                       ▼
┌────────────────────────────────────────────────────────────────────┐
│              Azure Functions  (function_app.py)                    │
│                                                                     │
│   GET  /api/cms/providers      Approved Provider List              │
│   GET  /api/cms/crosswalk      CMS–process crosswalk matrix        │
│   GET  /api/cms/chunks         CMS spec text by number             │
│   POST /api/mtr/intake         MTR file upload → queue             │
│   GET  /api/mtr/{id}/status    Case status + gate results          │
│   GET  /api/mtr/{id}/validation Validation report + chunks          │
└──────┬───────────────────────────────────────────┬─────────────────┘
       │                                           │
       ▼                                           ▼
┌─────────────────────┐                ┌──────────────────────────┐
│   Azure Blob Storage │                │   LanceDB Vector Store   │
│   cactus-whd        │                │   vectordb_lancedb/      │
│   cactus-mtr        │                │   text-embedding-3-large │
└─────────────────────┘                │   3072 dims              │
                                        └──────────────────────────┘
```

### Request Flow — MTR Intake

```
User selects file
       │
       ▼
SubmitMtr.jsx validates extension + size (client-side)
       │
       ▼
POST /api/mtr/intake  (FormData, multipart)
       │
       ▼
Express proxy.js detects multipart → pipes raw stream to Azure Functions
       │
       ▼
Azure Functions saves raw file to cactus-mtr blob, enqueues case
       │
       ▼
Returns { case_id, status: "queued", ... }  → 202 Accepted
       │
       ▼
React navigates to /status/:caseId
usePolling() starts 5-second interval
       │
       ▼
Azure Queue trigger: Docling extraction → vectorization → validation
       │
       ▼
GET /api/mtr/{id}/status polled every 5s
       │
       ▼
When status ∈ VALIDATION_SHOW_STATUSES:
  getMtrValidation() called once (ref-gated)
  GateGrid + ValidationDetail rendered
```

---

## 5. Project Structure

```
cactus-wellhead-app/                    ← workspace root
│
├── package.json                        ← npm workspaces, dev/build/start scripts
├── .env                                ← local environment (gitignored)
├── .env.example                        ← template — copy to .env
├── .gitignore
├── web.config                          ← Azure App Service IIS → Node.js bridge
│
├── client/                             ← Vite + React 18 workspace
│   ├── package.json
│   ├── vite.config.js                  ← dev proxy + build output config
│   ├── index.html                      ← Vite entry
│   └── src/
│       ├── main.jsx                    ← ReactDOM root, BrowserRouter, CSS import
│       ├── App.jsx                     ← Routes, history lift, ToastProvider
│       ├── constants.js                ← STATUS_BADGE, TERMINAL_STATUSES, etc.
│       │
│       ├── api/
│       │   └── index.js                ← 5 Azure Function fetch wrappers
│       │
│       ├── styles/
│       │   └── globals.css             ← Full design token system + components
│       │
│       ├── utils/
│       │   └── format.js               ← formatBytes, formatDate, fileExt
│       │
│       ├── context/
│       │   └── ToastContext.jsx         ← Toast provider + useToast() hook
│       │
│       ├── hooks/
│       │   ├── useHistory.js           ← localStorage history, useState-backed
│       │   └── usePolling.js           ← setInterval with caseId dep + cleanup
│       │
│       ├── components/                 ← Shared UI components
│       │   ├── NavBar/
│       │   │   └── NavBar.jsx          ← useLocation active tab highlighting
│       │   ├── StatusBadge/
│       │   │   └── StatusBadge.jsx     ← Badge from STATUS_BADGE map
│       │   ├── Stepper/
│       │   │   └── Stepper.jsx         ← 6-step process stepper
│       │   ├── GateGrid/
│       │   │   └── GateGrid.jsx        ← 5-gate validation grid ✓ (record.gates)
│       │   ├── ProviderTable/
│       │   │   └── ProviderTable.jsx   ← Filter + risk row highlighting
│       │   └── CrosswalkGrid/
│       │       └── CrosswalkGrid.jsx   ← Card grid ✓ (material_scope)
│       │
│       └── pages/
│           ├── SubmitMtr/
│           │   └── SubmitMtr.jsx       ← Drag-and-drop, 50MB cap, file preview
│           ├── CaseStatus/
│           │   └── CaseStatus.jsx      ← URL params, one-time validation fetch
│           ├── CmsLookup/
│           │   └── CmsLookup.jsx       ← Lazy sub-tab loading
│           └── History/
│               └── History.jsx         ← Throttled status refresh (batches of 5)
│
├── server/                             ← Express.js workspace
│   ├── package.json
│   ├── index.js                        ← Express entry, static, SPA fallback
│   ├── routes/
│   │   └── proxy.js                    ← /api/* forwarder (multipart-safe)
│   └── public/                         ← Built React client (vite build output)
│       ├── index.html
│       └── assets/
│           ├── index-*.js
│           └── index-*.css
│
└── context/                            ← Project discovery and design documents
    ├── 0 - Discovery/
    │   ├── cactus_whd_function_api_guide.txt
    │   └── cactus_whd_mtr_sop.txt
    ├── 1 - Prompts/
    └── 2 - Design/
        └── cactus_whd_design_session.txt
```

---

## 6. Technology Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Frontend framework | **React 18** | Component model, hooks, ecosystem |
| Build tool | **Vite 5** | Faster HMR than CRA; CRA is unmaintained |
| Server | **Express.js** | Proxy + static serve in <50 lines |
| API call pattern | **Express proxy** | Azure Functions URL stays server-side; no CORS config needed on Function App |
| CSS approach | **Single global CSS file** | Existing 659-line design system migrated verbatim; no added dependencies |
| State management | **React built-ins only** | useState, useEffect, useContext sufficient for current feature scope |
| Routing | **React Router v6** | URL params enable shareable case links (`/status/:caseId`) |
| Deployment | **Azure App Service (Windows, Node.js)** | IIS httpPlatform handler, no additional npm packages required |
| History persistence | **localStorage** | Session-scoped, no backend required, 50-entry cap |

---

## 7. Azure Functions API Reference

All routes are prefixed `/api`. The Express proxy forwards them to `AZURE_FUNCTIONS_URL/api/*`.

### `GET /api/cms/providers`

Returns the full Approved Provider List (APL).

**Response:** Array of provider objects.

```json
[
  {
    "supplier_name": "Acme Heat Treat Co.",
    "site_city": "Houston",
    "site_state": "TX",
    "process_code": "HT-4140",
    "process_category": "Heat Treatment",
    "approval_status": "Active",
    "last_audit_date": "2025-08-12",
    "notes": "SINGLE SOURCE — risk review required"
  }
]
```

**Risk flags in `notes` field:**
- `"MANUAL REVIEW"` → row highlighted amber; Manual Review pill shown
- `"SINGLE SOURCE"` → row highlighted red; Single Source pill shown

---

### `GET /api/cms/crosswalk`

Returns the CMS-to-process-code crosswalk matrix.

**Response:** Array of crosswalk entries.

```json
[
  {
    "cms_spec": "CMS-107",
    "material_scope": "4140 Low-Alloy Steel — standard and NACE service",
    "mandatory_process_codes": ["CHEM-CERT", "MECH-TEST", "HT-4140"],
    "conditional_process_codes": ["CVN-IMPACT", "NDT-UT"],
    "sop_notes": ["HT-4140 provider must be site-approved, not just corporate-approved"]
  }
]
```

> **Field note:** Scope is `material_scope` — not `scope`. This was a bug in the original static app.

---

### `POST /api/mtr/intake`

Submits an MTR file for processing.

**Request:** `multipart/form-data` with field `file`.

**Accepted formats:** `.pdf`, `.docx`, `.xlsx`, `.jpg`, `.jpeg`, `.png`, `.tif`, `.tiff`

**Response (202 Accepted):**
```json
{
  "case_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "filename": "heat-12345-mtr.pdf",
  "status": "queued",
  "submitted_at": "2026-03-05T14:22:00Z"
}
```

**Note on proxy handling:** The Express proxy detects `multipart/form-data` in the Content-Type header and pipes the raw request stream to node-fetch, preserving the multipart boundary. This is critical — parsing and re-serializing the body would corrupt the boundary.

---

### `GET /api/mtr/{caseId}/status`

Returns current case status, gate results, and artifact paths.

**Response:**
```json
{
  "case_id": "3fa85f64-...",
  "filename": "heat-12345-mtr.pdf",
  "status": "validation_ready",
  "submitted_at": "2026-03-05T14:22:00Z",
  "completed_at": "2026-03-05T14:24:11Z",
  "vectorized_at": "2026-03-05T14:24:05Z",
  "chunk_count": 42,
  "lancedb_table": "mtr_3fa85f64",
  "resolved_cms_set": ["CMS-002", "CMS-107"],
  "review_flags": ["chemistry_margin_narrow", "hardness_near_limit"],
  "gates": {
    "gate_0": { "result": "pass", "missing_fields": [] },
    "gate_1": { "result": "pass", "heat_number": "H-12345", "po_reference": "PO-88221-L3" },
    "gate_2": { "result": "pass" },
    "gate_3": { "result": "pass" },
    "gate_4": { "result": "open" }
  },
  "artifacts": {
    "raw": "cactus-mtr/3fa85f64/raw.pdf",
    "markdown": "cactus-mtr/3fa85f64/extracted.md",
    "chunks_jsonl": "cactus-mtr/3fa85f64/chunks.jsonl",
    "structured_json": "cactus-mtr/3fa85f64/structured.json",
    "validation_json": "cactus-mtr/3fa85f64/validation.json"
  }
}
```

> **Critical field notes:**
> - Gate results are in `gates` — **not** `gate_results` (original static app bug)
> - PO field is `po_reference` — **not** `po_number` (original static app bug)
> - `review_flags` is an array of **strings** — **not** objects (original static app bug)

---

### `GET /api/mtr/{caseId}/validation`

Returns the full validation report including chunk-level classifications.

**Response:**
```json
{
  "case_id": "3fa85f64-...",
  "chunk_classifications": [
    { "chunk_index": 0, "semantic_class": "chemistry_table", "confidence": 0.97 },
    { "chunk_index": 1, "semantic_class": "mechanical_test", "confidence": 0.94 }
  ]
}
```

> This endpoint is called **once** when the case first enters a terminal show-state. It is not re-fetched on every poll tick (original static app bug).

---

### `GET /api/cms/chunks?cms_number=<CMS-XXX>`

Returns vectorized text chunks for a given CMS specification.

> **Status: Not yet implemented in client.** Identified as future iteration item. See [Section 14](#14-known-gaps--future-iteration).

---

## 8. Component & Module Reference

### `api/index.js`

All fetch wrappers use a relative base URL `/api`. In development, Vite proxies `/api` to the Express server on `:8080`. In production, the React client and Express server share the same origin, so no proxy configuration is needed.

```js
// All functions return: { ok: boolean, status: number, body: object }
submitMtr(file)              // POST /api/mtr/intake
getMtrStatus(caseId)         // GET  /api/mtr/{caseId}/status
getMtrValidation(caseId)     // GET  /api/mtr/{caseId}/validation
getProviders()               // GET  /api/cms/providers
getCrosswalk()               // GET  /api/cms/crosswalk
```

---

### `hooks/usePolling.js`

Manages the `setInterval` lifecycle for status polling.

```js
usePolling(caseId, onResult)
```

| Behavior | Implementation |
|---|---|
| Starts polling immediately on mount | First `tick()` called before first interval |
| Stops on terminal status | `clearInterval` inside the polling callback |
| Restarts on `caseId` change | `caseId` is a `useEffect` dependency |
| Cleans up on unmount | `useEffect` cleanup function; `cancelled` ref prevents late state updates |
| Does not double-fire on StrictMode remount | `cancelled` flag gates all callbacks |

---

### `hooks/useHistory.js`

localStorage-backed case history with React `useState`.

```js
const { entries, add, updateStatus, clear } = useHistory();
```

- Max 50 entries (HISTORY_MAX constant)
- `add()` deduplicates by `case_id` before prepending
- `updateStatus()` used by `onStatusUpdate` callback from `CaseStatus` on every poll tick

---

### `context/ToastContext.jsx`

```jsx
// Provider — wraps the entire app in App.jsx
<ToastProvider>...</ToastProvider>

// Consumer — in any component
const showToast = useToast();
showToast('Message text', 'success' | 'error' | 'default', durationMs);
```

Toast auto-dismisses after `duration` ms (default 4000). Timer is reset if a new toast fires before the previous one dismisses.

---

### `components/GateGrid/GateGrid.jsx`

Renders the 5-gate validation grid from `record.gates`.

```jsx
<GateGrid gates={record.gates} />
```

Gate result states and their visual styling:

| Result | Border | Background | Badge |
|---|---|---|---|
| `pass` | green | `#f0fdf4` | Emerald |
| `fail` | red-100 | red-50 | Red |
| `pending` | amber-100 | amber-50 | Amber |
| `open` | gray-200 | gray-50 | Gray |

---

### `components/ProviderTable/ProviderTable.jsx`

Stateful filter component. Filters are maintained in component-local `useState` (no lift needed — filters are ephemeral UI state).

```jsx
<ProviderTable providers={providersArray} />
```

Filter controls: process code text search + approval status dropdown. Record count label updates reactively.

Row risk highlighting:

| Condition | Row Style |
|---|---|
| `notes` contains `"MANUAL REVIEW"` | Amber background; Manual Review pill |
| `notes` contains `"SINGLE SOURCE"` | Red background; Single Source pill |

---

### `pages/CaseStatus/CaseStatus.jsx`

Reads `caseId` from the URL param (`useParams`) so navigating directly to `/status/3fa85f64-...` works without manual lookup.

```
URL: /status/:caseId?
```

Key state:
- `activeCaseId` — drives `usePolling`; set from URL param on mount, updated on manual lookup
- `record` — latest API status body
- `validationDetail` — validation.json body (fetched once, ref-gated)
- `validationFetched` (ref) — prevents re-fetch on subsequent poll ticks

---

### `server/routes/proxy.js`

The proxy correctly handles both JSON and multipart requests:

```
Multipart detected  → pipe raw req stream to node-fetch
                       (preserves Content-Type boundary)
JSON body           → re-serialize and set Content-Type: application/json
GET / HEAD          → no body forwarded
```

Upstream status codes and Content-Type headers are relayed to the client without modification. A `502 Bad Gateway` is returned if the Azure Functions host is unreachable.

---

## 9. Bug Fixes Applied

The following bugs from the original static web app were identified and corrected during the React migration. All fixes are present in the committed code.

| # | Location (static app) | Bug | Fix | Location (React app) |
|---|---|---|---|---|
| 1 | `_renderGateGrid()` | Reads `record.gate_results` — field does not exist | Reads `record.gates` | `GateGrid.jsx`, `CaseStatus.jsx` |
| 2 | `_renderValidationDetail()` | Reads `gate1.po_number` — field is `po_reference` | Reads `gate1.po_reference` | `CaseStatus.jsx` |
| 3 | `_renderValidationDetail()` | Maps `review_flags` as objects (`f.semantic_class`) — flags are strings | Maps flags as strings directly | `CaseStatus.jsx` |
| 4 | `_renderCrosswalk()` | Reads `entry.scope` — field is `material_scope` | Reads `entry.material_scope` | `CrosswalkGrid.jsx` |
| 5 | `_updateValidationPanel()` | Calls `getMtrValidation()` on every 5s poll tick | Fetches once on first terminal status, gated by `useRef` | `CaseStatus.jsx` |
| 6 | `Views.status` / `App._navigate()` | Poll timer cancelled on nav-away; not restarted on return | `usePolling` with `caseId` dep auto-restarts on remount | `usePolling.js` |
| 7 | `history._refreshStatuses()` | All non-terminal cases refreshed in parallel, no concurrency limit | Batched in groups of 5 with `async` loop | `History.jsx` |

---

## 10. Local Development

### Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 20.x LTS |
| npm | 10.x (bundled with Node 20) |
| Azure Functions Core Tools | v4 |
| Azurite | Latest (storage emulator) |

### First-Time Setup

```powershell
# 1. Clone the repo and navigate to workspace root
cd "Cactus Wellhead App"

# 2. Copy env template
Copy-Item .env.example .env
# Default values work for local dev — no changes needed

# 3. Install all workspace dependencies
npm install
```

### Start Development

```powershell
npm run dev
```

This starts **two processes concurrently** via `concurrently`:

| Process | URL | Description |
|---|---|---|
| Vite dev server | `http://localhost:5173` | React client with HMR |
| Express server | `http://localhost:8080` | API proxy to Azure Functions |

Open `http://localhost:5173` in a browser.

> **Request flow in dev:**  
> Browser → Vite (`:5173`) → proxy `/api` → Express (`:8080`) → proxy `/api` → Azure Functions (`:7071`)

### Start Azure Functions Separately

```powershell
# In a separate terminal, from the function app directory:
func start
```

Azurite should be running before starting the function app:
```powershell
azurite --silent --location .azurite
```

---

## 11. Production Build

```powershell
# From workspace root
npm run build
```

This runs `vite build` in the `client` workspace. Output is written to `server/public/`:

```
server/public/
├── index.html               (SPA entry)
└── assets/
    ├── index-[hash].js      (bundled React app)
    └── index-[hash].css     (extracted styles)
```

### Serve Production Build Locally

```powershell
# Ensure .env has correct values, then:
npm run start
# Express listens on http://localhost:8080
```

---

## 12. Azure App Service Deployment

### App Service Configuration

| Setting | Value |
|---|---|
| OS | Windows |
| Runtime stack | Node.js 20 LTS |
| Startup command | *(leave blank — handled by web.config)* |

### IIS Bridge — `web.config`

The `web.config` at the project root instructs IIS to start the Express process and forward all traffic to it via the `httpPlatform` handler:

```xml
<httpPlatform
  processPath="%PROGRAMFILES%\nodejs\node.exe"
  arguments="server\index.js"
  startupTimeLimit="60"
  requestTimeout="00:04:00">
  <environmentVariables>
    <environmentVariable name="PORT" value="%HTTP_PLATFORM_PORT%" />
    <environmentVariable name="NODE_ENV" value="production" />
  </environmentVariables>
</httpPlatform>
```

IIS assigns a random port via `%HTTP_PLATFORM_PORT%`, which is mapped to `PORT` env var. Express reads `process.env.PORT` and listens on it. All IIS traffic is then forwarded to Express.

The `requestLimits.maxAllowedContentLength` is set to `52428800` (50 MB) to allow large MTR file uploads.

### Required Application Settings

In **App Service → Configuration → Application Settings**, add:

| Name | Value | Notes |
|---|---|---|
| `AZURE_FUNCTIONS_URL` | `https://<your-function-app>.azurewebsites.net` | No trailing slash |

Do **not** set `PORT` — Azure injects it automatically.

### Deployment Steps

```powershell
# Option A: Zip deploy (simplest)
npm run build                          # build client → server/public/
Compress-Archive -Path . -DestinationPath deploy.zip -Force
az webapp deploy --resource-group <rg> --name <app-name> --src-path deploy.zip

# Option B: GitHub Actions (recommended for CI/CD)
# Configure workflow with:
#   - npm ci
#   - npm run build
#   - az webapp deploy
```

### Startup Sequence on App Service

```
App Service start
  └─ IIS reads web.config
      └─ httpPlatform starts node.exe server/index.js on PORT=%HTTP_PLATFORM_PORT%
          └─ Express reads PORT → listens
          └─ Express reads AZURE_FUNCTIONS_URL → configures proxy
          └─ IIS forwards all HTTP traffic to Express
              ├─ /api/* → proxied to Azure Functions
              └─ everything else → server/public/index.html (SPA)
```

---

## 13. Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `AZURE_FUNCTIONS_URL` | **Yes** | — | Azure Functions host URL. No trailing slash. Dev: `http://localhost:7071`. Prod: `https://<app>.azurewebsites.net` |
| `PORT` | No | `8080` | Express listen port. Set automatically by Azure App Service. Do not set in production. |
| `NODE_ENV` | No | `development` | Set to `production` by `web.config` in App Service. Controls Express error verbosity. |

---

## 14. Known Gaps & Future Iteration

The following capabilities are deferred from the current implementation. They are organized by priority.

### High Priority

#### `GET /api/cms/chunks` — CMS Spec Text Viewer

The third sub-tab in **CMS Lookup** is not yet implemented. The route exists in the Azure Functions backend but is not called from the client.

**Planned implementation:** Add a "CMS Specs" sub-tab to `CmsLookup` with a spec number selector (dropdown populated from crosswalk entries) and a scrollable text/chunk viewer panel.

---

#### Gate 2 / Gate 3 Pending State — Contextual UX

When `gate_2` or `gate_3` returns `result: "pending"`, the gate grid shows a Pending badge but provides no explanation.

**Planned implementation:** Add a callout below the gate grid when any gate is pending, explaining that the async processing pipeline is still evaluating and polling will continue.

---

### Medium Priority

#### Gate 4 Disposition Workflow

No human disposition interface exists. Operators cannot formally lock a case, assign a dispositioner, or initiate an SDR from the UI.

**Planned implementation:** A **Disposition Panel** that appears when `status` is `validation_ready` or `under_review`, allowing an authorized operator to:
- Accept
- Accept with conditions (triggers SDR reference input)
- Reject (requires rejection reason)

Calls a new `POST /api/mtr/{id}/disposition` endpoint (to be added to Function App).

---

#### Provider Table Enhancements

Two fields available in the API are not exposed in the current `ProviderTable`:
- Supplier **name search** (text filter)
- **`last_audit_date`** column

**Planned implementation:** Add a name search input to the filter row and a `Last Audit` column to the provider table header and rows.

---

#### History Per-Entry Delete

Users can clear all history but cannot remove individual rows.

**Planned implementation:** Add a × icon button per history row that removes only that entry from localStorage.

---

### Low Priority

#### `202 queue_error` Distinct UX Treatment

When intake returns `202` with `status: "queue_error"` (degraded — file saved but queue submission failed), the UI navigates to Case Status as if submission was fully successful.

**Planned implementation:** Detect `queue_error` in the intake response body and surface a distinct amber warning banner before navigating to status, informing the operator that the case may require manual queue resubmission.

---

#### Logo Asset

The NavBar has a commented-out `<img>` placeholder for the Business logo (`/logo.png`). When the asset is available, uncomment and provide the correct `src` path.

```jsx
// client/src/components/NavBar/NavBar.jsx
{/* <img src="/logo.png" alt="Business Logo" /> */}
```

Place the logo file in `client/public/logo.png` and it will be served as a static asset at `/logo.png`.

---

#### Supplier Performance Dashboard

No UI exists for tracking supplier MTR rejection rates, first-pass yield, or APL audit history over time.

**Planned implementation:** A dedicated Supplier Performance view (5th nav tab) with time-series charts per supplier and per process code.

---

## Design Session Record

Full narrative analysis and design documentation for this session is available at:

```
context/2 - Design/cactus_whd_design_session.txt
```

Covers: SOP gate analysis, static app assessment (all bugs catalogued), technology decision rationale, monorepo design, polling architecture, proxy multipart handling, and App Service deployment design.

---

*Cactus Wellhead MTR Portal — Powered by   · Session: 2026-03-05*
