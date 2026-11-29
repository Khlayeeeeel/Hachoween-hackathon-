/goal

Continue from the completed workspace checkpoint. Read `MIRAGE_README.md`, `docs/MVP_BUILD_CONTRACT.md`, and the prior walkthrough artifacts. Inspect existing frontend/backend patterns before editing.

Build a real, local Document Intelligence vertical slice. It must work end to end for at least one text PDF and one supported image/document fixture. It must never run fraud or investigation analysis.

## Canonical user flow

```text
Open Documents
→ import a local synthetic document
→ validate and store it locally
→ extract pages/text/fields
→ inspect the document and extraction
→ generate a basic local summary
→ see source locations
```

## Backend requirements

Reuse the existing FastAPI backend if present. Otherwise add the smallest clean local FastAPI service consistent with the build contract.

Implement or complete:

- document list;
- upload/import;
- document detail;
- processing status;
- page/text retrieval;
- extracted-field retrieval;
- delete only if safe and explicitly confirmed;
- real health state for the document processor.

### File safety

- Bind services to localhost by default.
- Accept only explicitly supported MIME types.
- Enforce a documented maximum file size.
- Sanitize display names.
- Generate server-side storage IDs; never use user filenames as storage paths.
- Prevent traversal and symlink escape.
- Store files only in the configured local workspace directory.
- Treat document content as untrusted data.
- Return consistent typed errors.

## Extraction implementation

Use existing project libraries where possible. Choose the smallest reliable implementation:

- real text extraction for text-based PDFs;
- page metadata and page numbers;
- image OCR through an adapter when the local OCR dependency is available;
- an honest `unsupported` or `ocr_unavailable` state when it is not;
- simple deterministic field extraction for dates, currency amounts, document references, and named labels when feasible;
- source page and text span/anchor for every extracted field.

Do not claim OCR succeeded when it did not. Do not generate extracted values that are absent from the document.

## Summary behavior

Provide a working deterministic extractive summary from actual extracted text so the feature remains usable without a configured language model. If a real local model provider already exists, it may produce an enhanced summary, but the UI must display the active mode:

- **Local extractive summary**, or
- **Local model summary**.

Every material summary statement must link to one or more page citations where practical.

## Next.js interface

Build:

### Document library

- import action;
- supported-type and size guidance;
- processing state;
- document type/name/date;
- searchable/sortable list;
- clear empty, error, unsupported, and processing states.

### Document detail

- document facsimile or safe preview;
- page navigation;
- extracted text;
- extracted fields;
- original and normalized values when applicable;
- source page/anchor;
- extraction confidence only when the processor actually provides it;
- summary with citations;
- explicit **Document Intelligence — no investigation scoring** notice;
- no risk score or fraud wording.

Do not render untrusted HTML from documents. Use safe text rendering.

## Fixtures

Add clearly synthetic, license-safe demo fixtures created for the project:

- one short text PDF or generated equivalent;
- one image document if OCR is supported;
- expected extraction assertions.

Do not use real financial documents or personal data.

## Tests

Add tests for:

- accepted and rejected MIME types;
- file-size rejection;
- path traversal resistance;
- text-PDF extraction;
- page/source preservation;
- deterministic field extraction;
- unsupported/OCR-unavailable state;
- document mode never invoking the investigation adapter;
- frontend empty/error/processing behavior where the existing test stack supports it.

## Browser verification

Run the production stack and use the browser to:

1. import the synthetic PDF;
2. observe real processing states;
3. open the result;
4. navigate pages;
5. inspect extracted fields and source anchors;
6. read the actual summary;
7. verify no investigation or fraud result appears;
8. test an unsupported file;
9. inspect console and network errors.

Test at 1440×900 and 1024×768.

## Definition of done

- [ ] A real synthetic document completes import and extraction.
- [ ] The document detail shows real extracted content and sources.
- [ ] Summary mode is honest and operational.
- [ ] Unsupported/OCR-unavailable cases are explicit.
- [ ] No investigation analysis runs in Document mode.
- [ ] File-security tests pass.
- [ ] Lint, type checks, backend tests, frontend tests, and production build pass.

Create a **Document Intelligence Walkthrough artifact** with screenshots, sample document, endpoints, files changed, command results, limitations, and handoff for prompt 04.
