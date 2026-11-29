/goal

Continue from the completed private-knowledge checkpoint. Read `MIRAGE_README.md`, `docs/MVP_BUILD_CONTRACT.md`, and previous walkthroughs. Inspect the existing MIRAGE investigation UI, local fixtures, graph, timeline, findings, and any unfinished model integration.

The real XGBoost investigation service belongs to another team member and is not ready. Build a transparent deterministic demo adapter so the full investigation workflow functions without falsely claiming real XGBoost execution.

## Non-negotiable honesty rule

Every demo result must include:

```json
{
  "engine_mode": "demo",
  "simulated": true
}
```

Every screen displaying the result must show a persistent visible notice:

> **Simulated investigation result — XGBoost service is not connected.**

Do not use hidden tooltips, console-only notices, or ambiguous labels. Do not display “XGBoost completed successfully” in demo mode.

## Engine abstraction

Implement a typed adapter interface such as:

```text
InvestigationEngine
  health()
  run(request)
  get_result(investigation_id)
```

Provide:

1. `DemoInvestigationEngine` — implemented now.
2. `XGBoostInvestigationEngine` — only a contract/client boundary, disabled unless a real service URL and explicit engine mode are configured later.

Configuration:

```text
INVESTIGATION_ENGINE_MODE=demo|xgboost
XGBOOST_SERVICE_URL=<unset by default>
```

If `xgboost` is selected without a healthy configured service, return an honest unavailable error. Never silently fall back to demo results while labeling them XGBoost.

## Typed request/response contract

Align with existing README/domain types and your friend’s expected interface if it is documented. Preserve:

- investigation ID;
- synthetic identity ID;
- input document/record references;
- engine mode;
- job/result status;
- started/completed timestamps;
- model/rule version field;
- risk index as a prioritization indicator;
- findings;
- evidence references;
- graph nodes/edges;
- timeline events;
- confidence and uncertainty;
- human-review state;
- error information.

Create an example JSON fixture and contract documentation your friend can implement against.

## Deterministic demo result

Use the existing synthetic hero case. The demo adapter must derive or load one canonical result containing:

- salary transaction dated `2026-01-28`;
- recorded employment start dated `2026-03-01`;
- high-severity temporal inconsistency;
- confidence `0.98` only if already present in canonical project data;
- exact supporting document/field/page references;
- relevant graph nodes and edges;
- relevant timeline events;
- recommended action to verify employment history and the recorded start date;
- no automatic fraud verdict.

The same input must return the same result. Do not use randomness. Validate that every evidence, node, edge, and event reference resolves.

The adapter may calculate the risk index using the existing documented demo configuration. Do not invent model probability. Label the score as a prioritization heuristic.

## UI behavior

Preserve or complete:

- investigation creation/opening;
- run-analysis action;
- completed result state;
- graph;
- timeline;
- findings;
- evidence details;
- separate human review state.

Add:

- engine-mode banner;
- engine state in system status;
- “Demo result” badge beside run metadata;
- technical disclosure showing `engine_mode`, adapter version, and fixture ID;
- clear unavailable state for real XGBoost mode.

Do not show production benchmark metrics as if they were produced by the current demo run. If team-provided metrics already exist, label them separately as benchmark information with their dataset/source.

## Replacement readiness

The frontend must depend only on the shared `InvestigationResult` contract, never directly on demo fixture structure. The real engine should later be replaceable through configuration and one adapter implementation without rewriting pages, graph, timeline, or findings.

Add `docs/XGBOOST_INTEGRATION_HANDOFF.md` containing:

- endpoint/method expectations;
- request/response examples;
- health behavior;
- timeout and error behavior;
- version fields;
- how to activate real mode;
- integration test checklist;
- statement that the current adapter is simulated.

## Tests

Test:

- deterministic demo response;
- `engine_mode=demo` and `simulated=true` cannot be omitted;
- all trace references resolve;
- risk/finding language contains no verdict;
- frontend always renders the simulation notice in demo mode;
- XGBoost mode with no service returns unavailable, not demo success;
- adapter replacement does not change shared result types;
- Document Intelligence never invokes the investigation engine.

## Browser verification

Run the production stack and:

1. explicitly enter Investigation mode;
2. open/create the hero investigation;
3. run the demo analysis;
4. confirm the visible simulation notice before and after completion;
5. inspect the finding, graph, timeline, and evidence;
6. confirm every trace reference works;
7. switch configuration to unavailable XGBoost mode in a controlled test and verify the honest error;
8. restore demo configuration;
9. inspect console and network errors.

## Definition of done

- [ ] The complete investigation journey works with deterministic demo data.
- [ ] The UI never implies real XGBoost execution.
- [ ] Demo and real engine modes are technically and visually distinct.
- [ ] Your friend has a clear integration contract.
- [ ] The real adapter can replace the demo adapter without page rewrites.
- [ ] Tests and production build pass.

Create an **Investigation Adapter Walkthrough artifact** with demo screenshots, contract, test evidence, files changed, and handoff for prompt 06.
