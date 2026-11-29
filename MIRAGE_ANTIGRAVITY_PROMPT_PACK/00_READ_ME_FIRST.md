# MIRAGE Antigravity Prompt Pack

Run these prompts **in order** from the same repository root. Each prompt assumes the previous checkpoint passed.

## Order

1. `01_FOUNDATION_AND_CONTRACT.md`
2. `02_NEXTJS_WORKSPACE_AND_MODES.md`
3. `02A_DESKTOP_SHELL.md`
4. `02B_FILE_MANAGER_AND_BRIDGE.md`
5. `02C_SANDBOXED_TERMINAL.md`
6. `02D_KEYBOARD_AND_KIOSK.md`
7. `03_DOCUMENT_INTELLIGENCE.md`
8. `04_PRIVATE_KNOWLEDGE.md`
9. `05_INVESTIGATION_DEMO_ADAPTER.md`
10. `06_VOICE_ASSISTANT.md`
11. `07_DEBIAN_LOCAL_RUNTIME.md`
12. `08_END_TO_END_QA_AND_DEMO.md`
13. `09_DESKTOP_END_TO_END_QA.md`

## How to use

1. Open the existing MIRAGE repository in Antigravity.
2. Copy the complete contents of prompt 01 into a new Antigravity task.
3. Review its plan artifact and let it finish.
4. Confirm the checkpoint is green before pasting prompt 02.
5. Continue sequentially through prompt 08.

Do not run several implementation prompts concurrently. They deliberately modify shared routes, types, configuration, and runtime contracts. Read `MIRAGE_BROWSER_DESKTOP_ARCHITECTURE_ADDENDUM.md` before prompt 02A.

## Important XGBoost rule

The real XGBoost investigation engine belongs to another team member and is not ready.

Prompt 05 creates a transparent deterministic adapter with:

```text
engine_mode: demo
```

The UI must show:

> Simulated investigation result — XGBoost service is not connected.

This allows the complete workflow to run without falsely claiming that the real model integration succeeded. The real service can later replace the adapter through the same typed contract.

## Shared completion standard

Every prompt must:

- inspect existing work before editing;
- preserve correct behavior and unrelated changes;
- produce an implementation-plan artifact;
- implement directly in the repository;
- run relevant tests, lint, type checks, and production build;
- use the browser to test visible behavior;
- fix failures before finishing;
- produce a walkthrough/handoff artifact;
- state anything unverified honestly.
