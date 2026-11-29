# MIRAGE 5-Minute Hackathon Demo Script

> **Mandatory Disclosure:** The investigation result is currently produced by our deterministic demo adapter (`engine_mode: demo`, `simulated: true`). The real XGBoost service is being integrated by another team member through the same typed contract.

## Startup Commands (Local Production)
```bash
# Terminal 1: FastAPI Core
cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2: Desktop Bridge
cd desktop-bridge && npm run build && npm start

# Terminal 3: Next.js Production UI (Standalone)
cd frontend && npm run build && npm start
```

## Timed Walkthrough (5:00)

### 0:00–0:30 — Problem & Local-First Workstation
- **Action:** Open `http://127.0.0.1:3000/`, click **System Status** (`/workspace/settings/system`) and **Enter Workspace** (`/workspace`).
- **Speaking Note:** "Financial fraud often hides across records, not inside one document. MIRAGE runs locally on loopback with separate Document Intelligence and Investigation modes—never sending private documents to the cloud and never altering model weights."

### 0:30–1:30 — Document Import & Extraction (No Fraud Scoring)
- **Action:** Open **Documents** (`/workspace/documents`), import `data/fixtures/documents/synthetic_payslip_and_statement.pdf`, open the processed document.
- **Expected Output:** 2 pages extracted (`pdf_text`), dates `2026-01-28` and `2026-03-01` and `3450.000 TND` with exact page/line anchors, **Local extractive summary** with clickable citations, and the explicit notice: *Document Intelligence — no investigation scoring*.
- **Fallback:** If PDF preview fails, open the pre-generated text fixture or show `expected_extraction.json`.

### 1:30–2:15 — Private Local Knowledge & Citations
- **Action:** Open **Knowledge** (`/workspace/knowledge`), click **Approve & Index**, ask `"What is the Net Salary for Atlas Tech Tunisia?"`, click the returned citation, then ask `"What is the nuclear reactor coolant temperature?"`.
- **Expected Output:** Retrieval mode `keyword_local` (SQLite FTS5), answer mode `extractive`, clickable citation jumping directly to page 1 `line:7`, and `Insufficient evidence` on the unsupported question.

### 2:15–2:45 — Safe Allowlisted Command Assistant & Desktop Shell
- **Action:** Open **Assistant** (`/workspace/assistant`) or `/desktop`, type `"create folder HackathonCase"`, confirm the bounded write preview, then run `"open latest investigation"`.
- **Fallback:** Use typed `text_fallback` commands if microphone access or `local_whisper` is unavailable.

### 2:45–4:15 — Simulated Investigation, Graph, Timeline & Evidence
- **Action:** Inside `/workspace/investigations/inv-hero-001`, point out the persistent banner: **Simulated investigation result — XGBoost service is not connected.** Click **Run Analysis**, select finding `TEMP-001`, toggle **Graph** / **Timeline**, click `node-tx-001` and edge `CONTRADICTS`, and save a **Human Investigator Review** note.
- **Expected Output:** Salary deposit `2026-01-28` vs employment start `2026-03-01`, confidence `0.98`, heuristic priority index `39.2 / 100`, recommended verification action (no verdict).

### 4:15–4:45 — XGBoost Contract & Handoff
- **Speaking Note:** "The investigation result is currently produced by our deterministic demo adapter. The real XGBoost service is being integrated by another team member through the same contract (`docs/XGBOOST_INTEGRATION_HANDOFF.md`). Switching `INVESTIGATION_ENGINE_MODE=xgboost` without a live service returns an honest `503` unavailable error rather than faking results."

### 4:45–5:00 — Debian Workstation Vision & Close
- **Action:** Show `/desktop` with Files + Terminal + System Monitor or mention `deploy/debian/` systemd units.
- **Speaking Note:** "MIRAGE packages cleanly for standard Debian Stable with unprivileged systemd services and sandboxed workspace isolation. See beyond documents. Discover the hidden truth."
