/goal

Continue from the completed investigation-adapter checkpoint. Read `MIRAGE_README.md`, `docs/MVP_BUILD_CONTRACT.md`, and prior walkthroughs. Preserve the working Documents, Knowledge, and Investigations flows.

Build a safe local push-to-talk voice assistant for a small allowlist of product tasks. Do not create an always-listening assistant, unrestricted agent, or shell executor.

## Canonical flow

```text
Press and hold/tap Record
→ record locally
→ transcribe locally
→ show editable transcript
→ parse one allowlisted intent
→ preview intended action and scope
→ confirm if required
→ execute through typed application action
→ show visual result
→ optionally speak a short response
→ write local audit event
```

## Voice provider

Implement a typed provider interface with truthful modes:

- `local_whisper` when a real local whisper.cpp-compatible service/CLI is configured and healthy;
- `text_fallback` when voice transcription is unavailable.

Do not use browser/cloud speech recognition without explicit disclosure and approval. Do not label a typed transcript as speech recognition.

Provide setup documentation for the local speech model. Do not silently download a large model. If Antigravity has permission and a small supported local model is appropriate, install it reproducibly and record its checksum/source. Otherwise leave the voice service unavailable and ensure text commands work.

## Required intents

Implement these typed intents:

1. `open_application` — open Files, Terminal, Documents, Investigations, Assistant, System Monitor, or Settings.
2. `create_workspace_folder` — create a named folder under an approved workspace-relative path.
3. `open_workspace_path` — open a safe workspace folder or supported file.
4. `search_workspace` — search the restricted MIRAGE workspace.
5. `summarize_selected_document` — summarize the currently selected processed document.
6. `show_selected_finding_evidence` — focus evidence for the selected finding.
7. `open_latest_investigation` — open the latest local investigation.

Intent parsing must be deterministic and schema-constrained. Unknown commands return a helpful no-action response.

## No arbitrary execution

The model or transcript must never produce executable shell, SQL, filesystem, URL, or arbitrary tool commands.

Use an internal action registry:

```text
intent name
→ validated typed arguments
→ permission decision
→ application action
```

Only registered actions can execute.

## Permissions and confirmation

Most actions are read-only. `create_workspace_folder` is a bounded write action and must show the exact relative target path before execution. It must use the typed Files API, never a generated shell command.

Build the confirmation framework now for future sensitive actions, but do not add destructive actions.

## Next.js interface

Implement:

- microphone permission guidance;
- record/cancel control;
- visible recording duration;
- transcription state;
- editable transcript;
- recognized intent and arguments;
- action preview;
- execute/cancel;
- result;
- error/retry;
- active voice mode;
- keyboard/text-command alternative;
- recent local command history;
- clear privacy notice that audio remains local in local mode.

Do not design it as a generic chatbot. Voice is a command layer over the product.

## Audit events

Record locally:

- event ID;
- timestamp;
- provider mode;
- transcript or text command;
- parsed intent;
- validated arguments;
- permission decision;
- execution result;
- affected local resource IDs;
- error if any.

Do not store raw audio by default. If a temporary file is required, delete it after transcription and test cleanup.

## Tests

Test:

- each allowed intent;
- folder creation cannot escape the workspace root;
- application opening uses the app registry;
- voice never sends raw commands to the PTY;
- unknown intent produces no action;
- malformed arguments are rejected;
- attempts to request shell/file deletion are rejected;
- transcript cannot inject an unregistered tool;
- selected-resource requirements are enforced;
- audit event written for success, cancellation, rejection, and failure;
- temporary audio cleanup;
- text fallback works with voice unavailable.

Use a synthetic prerecorded audio fixture for automated local transcription testing if a real provider is configured. Do not use a real person’s private recording.

## Browser verification

In the production application:

1. test microphone permission and cancellation;
2. run at least three commands through real local transcription when available;
3. edit a transcript before execution;
4. test an unknown command;
5. attempt an unsafe command and verify rejection;
6. verify navigation/search results;
7. inspect command history and audit information;
8. disable the voice provider and verify text fallback;
9. check keyboard access, console, and network errors.

If hardware/browser microphone access cannot be automated, state that and provide an exact manual test. Do not claim microphone success from code inspection.

## Definition of done

- [ ] Seven allowlisted intents exist.
- [ ] At least text fallback works end to end.
- [ ] Local transcription works when configured and is labelled accurately.
- [ ] No arbitrary command execution path exists.
- [ ] Audit events cover all outcomes.
- [ ] Temporary audio is cleaned up.
- [ ] Tests and production build pass.

Create a **Voice Assistant Walkthrough artifact** with provider mode, successful/failed commands, safety evidence, screenshots, manual checks, and handoff for prompt 07.
