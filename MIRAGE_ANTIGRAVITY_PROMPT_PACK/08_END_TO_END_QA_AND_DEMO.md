/goal

This is the final integration and verification checkpoint for the MIRAGE local AI workstation hackathon MVP. Read `MIRAGE_README.md`, `docs/MVP_BUILD_CONTRACT.md`, every prior walkthrough, and the full current codebase.

Do not add new features. Audit, integrate, repair, simplify, and prove the complete MVP.

## Required complete workflow

The final product must support this canonical flow:

1. Open the local Next.js workspace.
2. Confirm real local service states.
3. Enter Document Intelligence mode.
4. Import the synthetic text PDF.
5. Complete real extraction.
6. Inspect extracted fields and source locations.
7. Generate an honest extractive or local-model summary.
8. Approve the document for local knowledge indexing.
9. Ask a supported question and open its exact citations.
10. Ask an unsupported question and receive insufficient evidence.
11. Use a safe voice or text command to search/open information.
12. Explicitly enter MIRAGE Investigation mode.
13. Run the deterministic demo investigation adapter.
14. See the persistent notice that XGBoost is not connected.
15. Inspect the temporal finding, graph, timeline, and exact evidence.
16. Record a separate local human review if that feature exists.
17. Return to the workspace without losing essential context.

## Integration audit

Check for and fix:

- duplicate types or incompatible contracts;
- inconsistent IDs and broken trace references;
- duplicated fixtures;
- accidental network/cloud calls;
- incorrect mode leakage;
- Document mode displaying investigation concepts;
- demo results presented as real XGBoost;
- broken Back/Forward navigation;
- stuck jobs or missing timeouts;
- inaccessible controls;
- console noise;
- dead placeholders;
- conflicting ports/environment variables;
- dev-only behavior in production;
- services or pages that claim Ready without a real health signal.

Remove unstable nonessential features rather than hiding failures.

## Automated verification

From a clean dependency state, run:

- frontend install using the lockfile;
- backend install using pinned dependencies;
- frontend lint;
- frontend type check;
- frontend unit/component tests;
- backend unit/integration tests;
- security-focused upload/path tests;
- knowledge retrieval/citation tests;
- demo-adapter honesty and trace tests;
- voice intent/permission tests;
- production frontend build;
- production service startup.

Fix all application-code failures. Record unavoidable external/tool warnings separately.

## Browser matrix

Use the Antigravity browser agent against the production build.

| Viewport | Coverage |
|---|---|
| 1440×900 | Complete canonical flow, all modes, graph/timeline/evidence, voice/text commands, status |
| 1024×768 | Workspace, document analysis, knowledge citations, Investigation Room and details |
| 390×844 | Landing, workspace orientation, document/case summary; provide intentional simplified alternatives for complex graph views |

Inspect application console errors and failed network requests on every primary route. Capture screenshots as artifacts.

## Failure-injection checks

Verify these cases without corrupting user data:

- unsupported upload;
- extraction failure;
- empty document;
- model unavailable;
- knowledge index unavailable;
- insufficient evidence;
- voice provider unavailable;
- unknown/unsafe voice command;
- XGBoost mode selected without a real service;
- demo mode restored explicitly;
- optional service restart;
- page reload during/after a job;
- backend unavailable and recovered.

The UI must distinguish failure, unavailable, degraded, demo, and ready states.

## Truthfulness audit

Search all user-visible copy and ensure:

- demo investigation results are labelled simulated;
- no screen claims the real XGBoost service ran;
- benchmark metrics are not attributed to the current demo run;
- keyword retrieval is not called semantic/vector retrieval;
- extractive summary is not called model-generated;
- typed command fallback is not called voice transcription;
- no production, enterprise, air-gap, or security claim is made without verification;
- risk is not described as a fraud probability or verdict.

## Demo data freeze

Create a versioned, reproducible hackathon demo package containing only synthetic data:

- input documents;
- expected extraction assertions;
- knowledge questions and expected citations;
- hero investigation request;
- deterministic demo result;
- voice/text command examples;
- fixture/version manifest.

Do not include secrets, real documents, machine-specific paths, or unnecessary model binaries in source control.

## Five-minute demo script

Create `docs/DEMO_SCRIPT.md` with exact actions, speaking notes, expected output, timing, fallback actions, and which features are simulated.

Recommended timing:

- 0:00–0:30 — problem and local-first proposition;
- 0:30–1:30 — document import and analysis;
- 1:30–2:15 — cited private knowledge question;
- 2:15–2:45 — safe voice/text command;
- 2:45–4:15 — simulated investigation, graph, timeline and evidence;
- 4:15–4:45 — XGBoost benchmark/adapter explanation;
- 4:45–5:00 — Debian vision and close.

Be explicit during the demo:

> The investigation result is currently produced by our deterministic demo adapter. The real XGBoost service is being integrated by another team member through the same contract.

## Backup plan

Prepare:

- a known-good frozen build;
- one-command or documented startup;
- synthetic data reset procedure;
- backup screenshots;
- a short screen recording;
- fallback text commands if microphone access fails;
- extractive mode if the local model fails;
- deterministic demo investigation if XGBoost is unavailable.

## Definition of done

- [ ] Canonical workflow passes end to end.
- [ ] Documents and Investigations remain explicitly separated.
- [ ] Extraction and citations use real local data.
- [ ] No automatic training exists.
- [ ] Voice/text actions are allowlisted and audited.
- [ ] Demo investigation is always labelled simulated.
- [ ] All trace references resolve.
- [ ] Degraded states work without misleading success.
- [ ] Automated checks and production build pass.
- [ ] Browser matrix passes without application console errors.
- [ ] Demo package, script, reset procedure and backup recording exist.
- [ ] No new feature work remains for this hackathon MVP.

Create a final **MIRAGE MVP Verification Walkthrough artifact** containing architecture, feature matrix, real versus simulated capabilities, commands, automated results, browser screenshots, failure tests, Debian verification status, limitations, and exact demo instructions.
