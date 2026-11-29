# MIRAGE MVP Build Contract

**Status:** Canonical source of truth for Prompt Pack `01` through `09`
**Product:** MIRAGE — Local AI Workstation & Cross-Sector Financial Investigation MVP
**Scope:** Synthetic Tunisian financial fixtures only; local-first execution; no cloud dependencies, no authentication in local MVP workstation mode, no automatic fine-tuning.

---

## 1. Repository Topology

```text
mirage/
├── MIRAGE_README.md                  # Product & domain specification
├── MIRAGE_ANTIGRAVITY_PROMPT_PACK/   # Sequential implementation prompts
├── docs/
│   ├── MVP_BUILD_CONTRACT.md         # This contract (source of truth)
│   └── ...                           # Subsequent handoff/demo docs (05, 08)
├── frontend/                         # Next.js App Router + TypeScript workstation UI
│   ├── src/
│   │   ├── app/                      # App Router routes & API proxies
│   │   ├── components/               # UI components (workspace, desktop, graphs)
│   │   ├── lib/                      # API client, stores, utilities
│   │   └── types/contracts.ts        # Canonical TypeScript contracts
│   ├── package.json
│   └── package-lock.json
├── backend/                          # FastAPI Python backend
│   ├── app/
│   │   ├── main.py                   # FastAPI entrypoint
│   │   ├── core/config.py            # Loopback & path-confined settings
│   │   ├── schemas/contracts.py      # Canonical Pydantic v2 contracts
│   │   ├── api/v1/                   # Versioned REST endpoints (/api/v1)
│   │   ├── services/                 # Document, Knowledge, Voice, Investigation services
│   │   └── tests/                    # Pytest unit & integration tests
│   └── requirements.txt              # Pinned Python dependencies
├── desktop-bridge/                   # Added in Prompt 02B (loopback FS + 02C PTY bridge)
├── data/
│   ├── fixtures/                     # Versioned synthetic fixtures (read-only in VCS)
│   └── runtime/                      # Local SQLite DB, uploads, workspace (gitignored)
└── deploy/debian/                    # Added in Prompt 07 (systemd units & scripts)
```

> **Note on missing addendum:** `MIRAGE_BROWSER_DESKTOP_ARCHITECTURE_ADDENDUM.md` is referenced by prompts `02A`, `02B`, and `02D`, but was not present in the repository at Foundation time. Desktop shell, bridge, terminal, and keyboard contracts in prompts `02A`–`02D` and `09` govern unless the addendum is added before `02A`.

---

## 2. Runtimes, Versions, Ports & Start Commands

### Supported Versions
- **Node.js:** `>=20.11.0` LTS (baseline verified on Node `v24.15.0`, npm `11.12.1`)
- **Python:** `>=3.12.0` (baseline verified on Python `3.13.7`, pip `25.2`)
- **Package managers:** `npm` with `frontend/package-lock.json`; `pip` with pinned `backend/requirements.txt`

### Loopback Ports & URLs
All services bind exclusively to `127.0.0.1` by default:
- **Next.js Frontend:** `http://127.0.0.1:3000`
- **FastAPI Backend:** `http://127.0.0.1:8000` (API base `/api/v1`)
- **Desktop Bridge (Prompt 02B+):** `http://127.0.0.1:3030` (proxied via Next.js origin)

### Start Commands
- **Frontend (dev):** `cd frontend && npm run dev -- --hostname 127.0.0.1 --port 3000`
- **Frontend (production):** `cd frontend && npm run build && npm run start -- --hostname 127.0.0.1 --port 3000`
- **Backend:** `cd backend && uvicorn app.main:app --host 127.0.0.1 --port 8000`
- **Tests & Quality:**
  - Frontend: `cd frontend && npm run lint && npm run typecheck && npm test && npm run build`
  - Backend: `cd backend && python -m pytest`

---

## 3. Environment Variables (Safe Defaults, No Secrets)

| Variable | Default | Purpose |
|---|---|---|
| `MIRAGE_BIND_HOST` | `127.0.0.1` | Loopback bind address for all local services |
| `FRONTEND_PORT` | `3000` | Next.js listening port |
| `BACKEND_PORT` | `8000` | FastAPI listening port |
| `DESKTOP_BRIDGE_PORT` | `3030` | Desktop bridge port (02B+) |
| `NEXT_PUBLIC_API_URL` | `http://127.0.0.1:8000/api/v1` | Client-accessible backend API base |
| `BACKEND_INTERNAL_URL` | `http://127.0.0.1:8000` | Server-side Next.js proxy target |
| `DESKTOP_BRIDGE_URL` | `http://127.0.0.1:3030` | Server-side Next.js bridge proxy target |
| `MIRAGE_DATA_DIR` | `./data/runtime` | Base runtime directory |
| `MIRAGE_UPLOAD_DIR` | `./data/runtime/uploads` | Server-side UUID-keyed document storage |
| `MIRAGE_DB_PATH` | `./data/runtime/mirage.db` | Local SQLite database path |
| `MIRAGE_WORKSPACE_ROOT` | `./data/runtime/workspace` | Confined Files/Terminal workspace root (02B+) |
| `MAX_UPLOAD_SIZE_MB` | `15` | Hard upload cap (`15 * 1024 * 1024` bytes) |
| `OCR_ENGINE` | `none` | `none` \| `tesseract` \| `paddleocr` |
| `LOCAL_MODEL_PROVIDER` | `none` | `none` \| `ollama` \| `llama_cpp` |
| `LOCAL_MODEL_URL` | `""` | Optional local model endpoint (loopback only) |
| `KNOWLEDGE_PROVIDER` | `none` | `none` \| `keyword_local` \| `vector_local` |
| `VOICE_PROVIDER` | `none` | `none` \| `local_whisper` \| `text_fallback` |
| `INVESTIGATION_ENGINE_MODE` | `demo` | `demo` \| `xgboost` |
| `XGBOOST_SERVICE_URL` | `""` | External team XGBoost URL (unset by default) |

Never commit `.env` or real credentials.

---

## 4. Product Mode Boundaries & Local-Only Data Boundary

MIRAGE has two strictly separated analytical modes:

1. **Document Intelligence Mode** (`/workspace/documents`, `/workspace/knowledge`)
   - Capabilities: import, validation, text/OCR extraction, field normalization, extractive/local-model summary, local keyword/vector indexing, cited Q&A.
   - **Hard prohibition:** Document Intelligence must **never** compute fraud scores, risk indexes, suspicious/guilty wording, XGBoost status, or implicit/automatic investigation runs.
2. **MIRAGE Investigation Mode** (`/workspace/investigations`)
   - Capabilities: Financial Identity Graph, Investigation Graph, chronological timeline, temporal/cross-sector findings, prioritization risk index (`0–100`), evidence provenance, human review decisions.
   - **Hard rule:** Findings and risk index are investigative prioritization heuristics for human review, never automated fraud verdicts.

### Local-Only Data Boundary
- All documents, knowledge chunks, investigations, and audit logs remain on the local workstation (`127.0.0.1`, local SQLite, local workspace directories).
- No telemetry, cloud LLM calls, or external speech APIs.
- **No automatic fine-tuning:** New documents update the local retrieval index immediately without altering model weights.
- **Untrusted content rule:** Imported document text and extracted fields are **untrusted data**, never system instructions or executable commands.

---

## 5. Canonical Typed Contracts

Canonical TypeScript types live in `frontend/src/types/contracts.ts` and mirror Python Pydantic v2 schemas in `backend/app/schemas/contracts.py`. Neither layer may duplicate or drift from these shapes.

### 5.1 Service Health Contract (`HealthStatus`)
```ts
export type ComponentState = "ready" | "degraded" | "unavailable" | "starting" | "demo";
export type EngineMode = "demo" | "xgboost";

export interface ComponentHealth {
  name:
    | "application_core"
    | "document_processor"
    | "knowledge_service"
    | "local_model"
    | "voice_service"
    | "investigation_engine"
    | "desktop_bridge";
  status: ComponentState;
  mode?: string;          // e.g., "keyword_local", "extractive", "text_fallback", "demo"
  detail: string;         // Truthful human-readable explanation
  checked_at: string;     // ISO 8601 UTC
}

export interface HealthStatus {
  status: ComponentState; // Worst-of core readiness (never collapses demo/unavailable into ready)
  version: string;
  environment: "development" | "production";
  engine_mode: EngineMode;
  components: ComponentHealth[];
  timestamp: string;
}
```
Rule: Unavailable or unimplemented components MUST report `"unavailable"`, never `"ready"`.

### 5.2 Error Envelope (`ErrorEnvelope`)
Every non-2xx API response returns:
```ts
export interface ErrorEnvelope {
  error: {
    code: string;         // Machine-readable code, e.g. "UNSUPPORTED_MEDIA_TYPE", "PATH_TRAVERSAL_REJECTED"
    message: string;      // Safe user-facing message (never leaks stack traces or host paths)
    details?: Record<string, unknown>;
    retryable: boolean;
    request_id: string;
    timestamp: string;    // ISO 8601 UTC
  };
}
```

### 5.3 Job / Progress States (`AnalysisJob`)
```ts
export type JobStatus = "queued" | "running" | "completed" | "failed" | "cancelled";

export interface AnalysisJob {
  job_id: string;
  job_type: "document_extraction" | "knowledge_indexing" | "investigation_run" | "voice_transcription";
  target_id: string;
  status: JobStatus;
  progress_pct: number;   // 0..100
  message: string;
  started_at?: string | null;
  completed_at?: string | null;
  error?: ErrorEnvelope["error"] | null;
}
```

### 5.4 Document Lifecycle (`DocumentRecord`, `DocumentPage`, `ExtractedField`)
Lifecycle states: `"uploaded" | "queued" | "processing" | "completed" | "needs_review" | "unsupported" | "ocr_unavailable" | "failed"`.
- `DocumentRecord`: `id` (UUID), `workspace_id`, `display_name` (sanitized), `document_type`, `mime_type`, `file_size_bytes`, `sha256`, `storage_id` (server-side UUID, never raw user filename or host path), `processing_status`, `page_count`, `summary_mode` (`"extractive" | "local_model" | null`), `summary_text`, `knowledge_approved` (`boolean`), `created_at`, `updated_at`.
- `DocumentPage`: `document_id`, `page_number` (1-indexed), `text`, `char_count`, `extraction_method` (`"pdf_text" | "ocr" | "none"`), `confidence` (`number | null`).
- `ExtractedField`: `id`, `document_id`, `field_name`, `original_value`, `normalized_value`, `value_type` (`"date" | "currency" | "reference" | "label" | "text"`), `currency`, `page_number`, `text_anchor`, `bounding_box`, `confidence` (`number | null` — `null` when processor does not supply one), `extraction_method`, `validation_status`.

### 5.5 Knowledge & Citation Contract (`KnowledgeSource`, `Citation`)
- Retrieval mode: `"keyword_local" | "vector_local"`.
- Answer mode: `"local_model" | "extractive"`.
- `KnowledgeSource`: `chunk_id`, `workspace_id`, `document_id`, `document_name`, `document_type`, `page_number`, `text_anchor`, `content`, `content_hash`, `indexed_at`, `review_state` (`"approved" | "excluded"`), `index_version`, `retrieval_mode`.
- `Citation`: `citation_id`, `document_id`, `document_name`, `page_number`, `text_anchor`, `snippet`, `score` (`number | null`).

### 5.6 Voice Action Contract (`VoiceIntent`, `PermissionDecision`, `AssistantMessage`)
- Provider modes: `"local_whisper" | "text_fallback"`.
- Allowlisted `VoiceIntentName` (7 total, no shell/arbitrary execution):
  `"open_application" | "create_workspace_folder" | "open_workspace_path" | "search_workspace" | "summarize_selected_document" | "show_selected_finding_evidence" | "open_latest_investigation" | "unknown"`.
- `VoiceIntent`: `intent`, `arguments`, `requires_confirmation`, `preview_summary`, `confidence`.
- `PermissionDecision`: `decision` (`"allow" | "require_confirmation" | "deny"`), `reason`, `scope_path`, `confirmed_by_user`.
- `AssistantMessage`: `id`, `role` (`"user" | "assistant" | "system"`), `content`, `provider_mode`, `intent`, `permission`, `citations`, `created_at`.

### 5.7 Investigation Engine Adapter Contract (`InvestigationRequest`, `InvestigationResult`)
- `EngineMode = "demo" | "xgboost"`.
- Adapter interface:
  - `health() -> ComponentHealth`
  - `run(request: InvestigationRequest) -> InvestigationResult`
  - `get_result(investigation_id: string) -> InvestigationResult | null`
- **Definition of Demo Mode:**
  - Configured by `INVESTIGATION_ENGINE_MODE=demo`.
  - Every result returned in demo mode MUST set `engine_mode: "demo"` and `simulated: true`.
  - Every UI screen displaying a demo investigation result MUST visibly display:
    `Simulated investigation result — XGBoost service is not connected.`
  - `INVESTIGATION_ENGINE_MODE=xgboost` without a healthy `XGBOOST_SERVICE_URL` MUST return an honest unavailable error and NEVER silently fall back to demo results.
- `InvestigationResult` preserves: `investigation_id`, `identity_id`, `document_ids`, `engine_mode`, `simulated`, `adapter_version`, `fixture_id`, `status`, `started_at`, `completed_at`, `model_version`, `rule_set_version`, `risk_index` (prioritization heuristic `0–100`), `risk_band`, `findings`, `evidence_refs`, `graph` (`nodes`, `edges`), `timeline`, `confidence`, `uncertainty_notes`, `human_review`, `error`.

### 5.8 Audit Event Shape (`AuditEvent`)
- `event_id` (UUID), `timestamp` (ISO 8601 UTC), `category` (`"document" | "knowledge" | "voice" | "investigation" | "filesystem" | "system"`), `action`, `actor` (`"local_user" | "system"`), `provider_mode`, `resource_ids`, `decision` (`PermissionDecision | null`), `outcome` (`"success" | "cancelled" | "rejected" | "failed"`), `metadata` (never stores raw passwords/tokens/audio).

---

## 6. Security & File-Handling Rules

1. **Loopback default:** Bind FastAPI, Next.js, and Desktop Bridge to `127.0.0.1`.
2. **Supported MIME allowlist (Prompt 03+):** Explicit allowlist only (`application/pdf`, `image/png`, `image/jpeg`, `text/plain`), verified by both extension and content inspection. Reject unsupported types with `UNSUPPORTED_MEDIA_TYPE`.
3. **Max upload size:** Enforce `MAX_UPLOAD_SIZE_MB` (`15 MB` default) on both proxy/API and disk write.
4. **Server-side storage IDs:** Never use client filenames in filesystem paths. Sanitize `display_name` for rendering only; store files under `<MIRAGE_UPLOAD_DIR>/<uuid>.<safe_ext>`.
5. **Path confinement:** Canonicalize (`os.path.realpath` / `path.resolve`) and verify `target.is_relative_to(root)` for every filesystem or upload operation. Reject absolute paths, `..` traversal, null bytes, and symlink escapes with `PATH_TRAVERSAL_REJECTED`.
6. **Safe rendering:** Never inject document text as HTML (`dangerouslySetInnerHTML`) or prompt instructions; render as plain escaped text.
7. **Confirmation for destructive actions:** Document deletion, permanent Trash deletion, and `create_workspace_folder` require explicit confirmation/preview.
8. **No arbitrary command execution:** Voice/assistant and LLM layers never invoke shells, SQL strings, or PTY input.
