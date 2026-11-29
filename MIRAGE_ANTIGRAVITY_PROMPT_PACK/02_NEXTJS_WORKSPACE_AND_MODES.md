/goal

Continue the MIRAGE MVP from the completed foundation checkpoint. Read `MIRAGE_README.md` and `docs/MVP_BUILD_CONTRACT.md`. Inspect the current code and the previous walkthrough before editing.

Build the coherent Next.js local-workstation shell and explicit product modes. Preserve all existing MIRAGE investigation functionality. Do not implement OCR, retrieval, voice transcription, XGBoost, or Debian packaging in this checkpoint.

## Required routes

Adapt to existing routes rather than duplicating them. The target information architecture is:

```text
/
/workspace
/workspace/documents
/workspace/documents/[documentId]
/workspace/knowledge
/workspace/investigations
/workspace/investigations/[investigationId]
/workspace/assistant
/workspace/settings/system
```

Use App Router route groups/layouts where helpful. Existing public or `/app` routes may be preserved with redirects only if the redirect does not break the demo or browser history.

## Workspace shell

Create a serious local workstation interface with:

- compact persistent navigation;
- clear current location;
- visible **Local workspace** status;
- explicit mode switch between **Documents** and **Investigations**;
- system/service status access;
- synthetic/demo badges where required;
- breadcrumbs for deep routes;
- keyboard navigation and focus states;
- responsive behavior at 1440×900 and 1024×768.

Avoid generic AI-dashboard aesthetics: no purple-blue gradient, glassmorphism, grids of identical rounded cards, glowing effects, AI-chat-first layout, filler copy, or fake live metrics.

## Workspace home

The `/workspace` page should answer:

- What can I do here?
- Which mode am I entering?
- What documents or investigations were used recently?
- Are required local services available?

Use two task-oriented entry points rather than decorative feature cards:

1. **Analyze documents** — summarize, compare, extract, and ask cited questions.
2. **Open an investigation** — inspect graph, timeline, evidence, and findings.

Unavailable services must show a truthful unavailable/configuration state.

## Mode boundaries

Document Intelligence pages must not display:

- fraud score;
- risk index;
- suspicious/fraud wording;
- XGBoost status;
- automatic investigation results.

Investigation pages may use the existing risk and finding UI, with human-review language and explicit demo state.

## State and data

- Reuse existing Zustand/query/data patterns.
- Store UI state, not duplicate canonical data.
- Preserve investigation selection across internal view changes.
- Implement loading, empty, error, unavailable, and planned states.
- Do not manufacture operational data.

## System status UI

Build the UI against the health contract from prompt 01. Show each component separately:

- application core;
- document processor;
- knowledge service;
- local model;
- voice service;
- investigation engine.

Use states such as Ready, Unavailable, Starting, Degraded, and Demo. Never collapse them into one misleading green indicator.

## Browser verification

Run tests, lint, type checks, and production build. Test in the production browser at 1440×900 and 1024×768:

- landing to workspace navigation;
- both mode entry points;
- persistent navigation;
- deep routes and Back/Forward;
- service-status states;
- keyboard navigation;
- existing investigation route regression;
- no console errors.

## Definition of done

- [ ] One coherent Next.js workspace shell exists.
- [ ] Documents and Investigations are clearly separated.
- [ ] Existing investigation functionality is preserved.
- [ ] Health states are truthful.
- [ ] No unavailable feature looks operational.
- [ ] Desktop and tablet layouts are usable.
- [ ] Tests and production build pass.

Create a **Workspace Walkthrough artifact** with route map, before/after screenshots, files changed, checks, limitations, and handoff instructions for prompt 03.
