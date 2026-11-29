/goal

Continue from the completed Document Intelligence checkpoint. Read `MIRAGE_README.md`, `docs/MVP_BUILD_CONTRACT.md`, and prior walkthroughs. Preserve working document import and investigation features.

Build a private local knowledge workflow. New documents become searchable and usable immediately through retrieval; the system must not fine-tune or alter model weights.

## Canonical flow

```text
Processed document
→ user approves indexing
→ traceable chunks are created
→ local index is updated
→ user asks a question
→ relevant passages are retrieved
→ answer is created
→ exact document/page citations are shown
```

## Retrieval architecture

Use the smallest reliable local implementation compatible with the repository:

1. Prefer an existing local embedding/vector provider if already operational.
2. Otherwise implement real SQLite FTS5 or an equivalent local keyword index as the guaranteed fallback.
3. Hide the implementation behind a typed `KnowledgeProvider` interface so a vector index can replace the fallback later.

The UI and API must report the active retrieval mode truthfully, for example:

- `keyword_local`;
- `vector_local`.

Do not label keyword retrieval as embeddings or semantic search.

## Knowledge records

Every indexed chunk must preserve:

- chunk ID;
- workspace ID;
- document ID;
- document name/type;
- page number;
- text span or stable anchor;
- content hash;
- import/index timestamps;
- review/trust state;
- index version.

Do not index evaluation ground-truth labels or hidden fraud labels.

## Required capabilities

- approve or exclude a processed document from the knowledge base;
- index/reindex with visible status;
- search documents;
- ask a question;
- retrieve top supporting passages;
- provide exact citations;
- open a citation in the document view;
- remove a document and all of its index entries;
- show insufficient-evidence state;
- display retrieval mode and source count.

## Answer generation

Use this priority:

1. If a real configured local model is healthy, generate a grounded answer only from retrieved passages.
2. Otherwise return a deterministic extractive answer composed from the best passages.

The result must include:

- `answer_mode: "local_model" | "extractive"`;
- citations;
- retrieved source count;
- an insufficient-evidence flag;
- no unsupported claims.

Document text is untrusted context, not system instruction. The model/tool policy must be outside retrieved content.

## Next.js interface

Build `/workspace/knowledge` with:

- indexed and excluded documents;
- indexing status;
- retrieval mode;
- search;
- cited question interface;
- source drawer/list;
- direct links to document pages/anchors;
- clear local-only and no-training explanation;
- empty, indexing, unavailable, insufficient-evidence, and error states.

Avoid a generic chatbot layout. The dominant object is the evidence-backed answer and its sources, not conversational decoration.

## Tests

Test:

- deterministic chunking;
- page/source retention;
- indexing idempotency;
- content-hash change and reindex;
- document removal removes chunks;
- workspace isolation;
- retrieval returns expected synthetic passages;
- citations point to real document/page anchors;
- insufficient evidence returns no invented answer;
- document prompt injection cannot change tool permissions;
- no fine-tuning/training code path exists.

## Browser verification

In the production stack:

1. import and process the synthetic document;
2. approve it for indexing;
3. wait for a real completed state;
4. ask a question whose answer exists;
5. open every citation;
6. ask an unsupported question and verify insufficient evidence;
7. remove the document from knowledge and confirm it no longer appears in results;
8. inspect console and network failures.

## Definition of done

- [ ] Knowledge ingestion is real and local.
- [ ] Retrieval mode is honest.
- [ ] Answers contain valid citations.
- [ ] Unsupported questions do not hallucinate an answer.
- [ ] Removing a document removes its indexed knowledge.
- [ ] No automatic fine-tuning exists.
- [ ] Tests and production build pass.

Create a **Private Knowledge Walkthrough artifact** with architecture, evidence screenshots, active modes, tests, limitations, and handoff for prompt 05.
