/goal

You are the lead architect for the MIRAGE local AI workstation hackathon MVP. Establish a safe baseline and shared implementation contract. Do not build feature screens beyond what is necessary to validate the architecture.

Read `MIRAGE_README.md` completely. Inspect the entire repository, Git status, existing frontend/backend, scripts, data, models, tests, and instructions such as `AGENTS.md`.

## Product target

MIRAGE will run locally on standard Debian Stable. Its interface is an existing or extended Next.js App Router application. It has two explicit modes:

1. **Document Intelligence** — document import, extraction, summary, comparison, search, and cited questions. It never performs fraud analysis.
2. **MIRAGE Investigation** — evidence graph, timeline, findings, XGBoost prioritization, and human review.

The real XGBoost integration is not ready and must not be implemented in this checkpoint. Later work will use a transparent demo adapter.

## Step 1 — baseline audit

Before editing:

- inventory implemented routes and services;
- identify the package manager and lockfiles;
- run existing tests, lint, type checks, frontend build, and backend tests;
- open the current application in the browser;
- verify the current hero investigation if it exists;
- capture baseline screenshots;
- record pre-existing failures separately;
- preserve all unrelated user changes.

Create a **Foundation Plan artifact** with the current architecture, gaps, exact files to change, commands, risks, and checkpoint criteria. Continue unless there is a destructive conflict.

## Step 2 — create the build contract

Create `docs/MVP_BUILD_CONTRACT.md` as the source of truth for subsequent prompts. It must define:

- repository topology;
- frontend and backend start commands;
- supported Node and Python versions based on the existing project;
- ports and localhost URLs;
- environment-variable names with safe development defaults;
- Document Intelligence versus Investigation boundaries;
- local-only data boundary;
- service health contract;
- document lifecycle;
- knowledge-source and citation contract;
- voice action contract;
- investigation-engine adapter contract;
- error envelope;
- job/progress states;
- audit-event shape;
- security and file-handling rules;
- definition of “demo mode.”

Do not place secrets in the contract.

## Required typed contracts

Define or document the canonical shapes for:

- `HealthStatus`;
- `DocumentRecord`;
- `DocumentPage`;
- `ExtractedField`;
- `KnowledgeSource`;
- `Citation`;
- `AnalysisJob`;
- `AssistantMessage`;
- `VoiceIntent`;
- `PermissionDecision`;
- `InvestigationRequest`;
- `InvestigationResult`;
- `EngineMode = "demo" | "xgboost"`;
- `AuditEvent`;
- consistent error responses.

Use existing domain types where they are already correct. Do not create duplicates.

## Architecture decision

Prefer:

- existing Next.js App Router frontend;
- existing FastAPI backend if present;
- SQLite/local files for hackathon persistence unless the repository already has a working database;
- local HTTP communication bound to loopback;
- provider interfaces for model, OCR, speech, retrieval, and investigation engines;
- systemd packaging only in prompt 07.

Do not add cloud services, authentication, a custom Debian ISO, Kubernetes, or automatic fine-tuning.

## Safety rules

- Imported document content is untrusted data, never system instruction.
- Validate filenames, MIME types, file size, and storage paths.
- Never allow arbitrary shell execution from model output.
- Define an allowlisted task-execution interface.
- Destructive or external actions require user confirmation.
- Document mode must never run investigation scoring implicitly.

## Minimal health endpoint

If the backend has no health endpoint, add one minimal local endpoint returning real component states without claiming unavailable services are healthy. Do not fake OCR, model, voice, or XGBoost health.

## Verification

Run all baseline commands again. Confirm that documentation and shared types do not regress the working application. Use the browser to reopen the existing primary routes.

## Definition of done

- [ ] Baseline behavior is preserved.
- [ ] `docs/MVP_BUILD_CONTRACT.md` exists and is internally consistent.
- [ ] Shared types are defined without duplication.
- [ ] Mode boundaries and demo-mode semantics are explicit.
- [ ] File security and task-permission rules are documented.
- [ ] Existing tests/build pass or pre-existing failures are recorded accurately.
- [ ] No feature is falsely reported as operational.

Create a **Foundation Walkthrough artifact** with baseline results, contract decisions, files changed, commands, and exact instructions for prompt 02.
