# MIRAGE --- Cross-Sector Financial Intelligence & Investigation Platform

> **See beyond documents. Discover the hidden truth.**

MIRAGE is an explainable financial investigation platform designed to
help banking and insurance investigators identify inconsistencies that
may remain invisible when financial documents, transactions, policies,
and claims are reviewed independently.

It combines document intelligence, financial identity reconstruction, a
temporal evidence engine, cross-sector relationship analysis, and
human-reviewed investigation workflows.

**Hackathon implementation:** a working, end-to-end MVP using synthetic
Tunisian financial data, Next.js, FastAPI, PostgreSQL, NetworkX, and
modular AI components.

------------------------------------------------------------------------

## Table of contents

1.  [Vision and problem](#1-vision-and-problem)
2.  [Product principles](#2-product-principles)
3.  [Scope and MVP priorities](#3-scope-and-mvp-priorities)
4.  [System architecture](#4-system-architecture)
5.  [End-to-end workflow](#5-end-to-end-workflow)
6.  [Frontend architecture](#6-frontend-architecture)
7.  [Graph experience and interaction
    design](#7-graph-experience-and-interaction-design)
8.  [Backend architecture](#8-backend-architecture)
9.  [Database design](#9-database-design)
10. [Financial Identity Graph model](#10-financial-identity-graph-model)
11. [AI and intelligence components](#11-ai-and-intelligence-components)
12. [Reasoning and investigation
    engine](#12-reasoning-and-investigation-engine)
13. [Risk and confidence
    methodology](#13-risk-and-confidence-methodology)
14. [REST API specification](#14-rest-api-specification)
15. [Synthetic data ecosystem](#15-synthetic-data-ecosystem)
16. [Investigation reports](#16-investigation-reports)
17. [Security, privacy, and
    governance](#17-security-privacy-and-governance)
18. [Testing and evaluation](#18-testing-and-evaluation)
19. [Technology stack](#19-technology-stack)
20. [Repository structure](#20-repository-structure)
21. [Local development and
    deployment](#21-local-development-and-deployment)
22. [48-hour hackathon roadmap](#22-48-hour-hackathon-roadmap)
23. [Definition of done](#23-definition-of-done)
24. [Limitations and future roadmap](#24-limitations-and-future-roadmap)
25. [Product positioning](#25-product-positioning)

------------------------------------------------------------------------

# 1. Vision and problem

## 1.1 The problem

Financial institutions process large volumes of documents and records:

-   Payslips and employment certificates.
-   Bank statements and transaction histories.
-   Loan applications and repayment schedules.
-   Vehicle ownership documents.
-   Insurance policies and endorsements.
-   Insurance claims and incident reports.

These records are often examined in separate workflows. A document can
appear internally consistent while contradicting another document, a
transaction, an employment timeline, or an insurance record.

The problem is not limited to detecting a forged document. It is also
about understanding the relationships and chronology connecting multiple
pieces of evidence.

## 1.2 The MIRAGE solution

MIRAGE reconstructs a customer's financial identity from available
records and creates a connected, time-aware representation of their
financial history.

The platform:

1.  Ingests documents and structured financial records.
2.  Extracts and normalizes relevant information.
3.  Connects people, employers, accounts, transactions, loans, vehicles,
    policies, claims, institutions, and documents.
4.  Reconstructs a chronological financial timeline.
5.  Runs financial, temporal, graph, and cross-sector consistency
    checks.
6.  Produces evidence-backed findings with explanations and source
    references.
7.  Presents the case to a human investigator for review.

MIRAGE is an investigation-support system. It does not automatically
declare a person fraudulent, reject a loan, or deny an insurance claim.

## 1.3 Target users

### Primary users

-   Banking fraud investigators.
-   Credit and loan risk analysts.
-   Insurance claims adjusters.
-   Insurance investigation teams.
-   Financial compliance and internal control teams.

### Potential institutional customers

-   Banks.
-   Insurance companies.
-   Financial service providers.
-   Organizations operating both banking and insurance services.

The hackathon MVP uses synthetic data only. Institutional integrations
are future work and must require authorization, legal review, and
appropriate security controls.

------------------------------------------------------------------------

# 2. Product principles

MIRAGE is built around the following principles.

  -----------------------------------------------------------------------
  Principle                           Product implication
  ----------------------------------- -----------------------------------
  Evidence first                      Every finding must point to
                                      supporting records.

  Explainability                      Investigators can understand why a
                                      rule was triggered.

  Temporal awareness                  Events are evaluated in their
                                      chronological context.

  Relationship intelligence           Records are connected instead of
                                      analyzed only in isolation.

  Human oversight                     Findings support an investigator;
                                      they do not replace one.

  Uncertainty awareness               Missing or low-quality data is not
                                      automatically suspicious.

  Reproducibility                     The same dataset and rule version
                                      should produce reproducible
                                      results.

  Privacy by design                   The hackathon uses fictional data
                                      and synthetic identifiers.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 3. Scope and MVP priorities

## 3.1 Core MVP

The MVP focuses on four capabilities:

1.  **Document intelligence:** upload, classify, extract, normalize, and
    validate financial information.
2.  **Financial Identity Graph:** reconstruct connected entities and
    relationships.
3.  **Temporal and cross-sector reasoning:** identify contradictions
    across time and banking/insurance records.
4.  **Explainable investigation:** show findings, evidence, uncertainty,
    and recommended verification actions.

## 3.2 Feature priority

  Feature                                  MVP priority Implementation
  -------------------------------------- -------------- -----------------------------
  Synthetic data generator                           P0 Real
  Document upload and processing                     P0 Real
  OCR and field extraction                           P0 Real pipeline
  Financial Identity Graph                           P0 Real
  Temporal reasoning                                 P0 Real deterministic rules
  Cross-sector reasoning                             P0 Real deterministic rules
  Evidence provenance                                P0 Real
  Investigation dashboard                            P0 Real
  Interactive graph and timeline                     P0 Real
  Investigation report                               P0 Real
  Entity resolution                                  P1 Controlled matching
  ML anomaly detection                               P1 Experimental baseline
  LLM-generated explanations                         P1 Optional, evidence-grounded
  Advanced graph ML                                  P2 Future
  Federated institutional intelligence               P2 Future

Do not present a planned feature as implemented. The demo must
distinguish completed capabilities from roadmap items.

------------------------------------------------------------------------

# 4. System architecture

## 4.1 High-level architecture

``` mermaid
flowchart TD
    U[Investigator] --> FE[Next.js Web Application]
    FE --> API[FastAPI REST API]

    API --> AUTH[Authentication and RBAC]
    API --> DOC[Document Service]
    API --> ID[Identity Service]
    API --> INV[Investigation Service]

    DOC --> STORE[File Storage]
    DOC --> OCR[OCR and Document Extraction]
    OCR --> NORM[Normalization and Validation]
    NORM --> DB[(PostgreSQL)]

    ID --> DB
    INV --> DB
    INV --> GRAPH[NetworkX Graph Builder]
    GRAPH --> GA[Graph Analysis]

    INV --> FIN[Financial Rules]
    INV --> TEMP[Temporal Reasoning]
    INV --> CROSS[Cross-Sector Rules]
    INV --> ANOM[Optional Anomaly Detection]

    GA --> AGG[Evidence Aggregation]
    FIN --> AGG
    TEMP --> AGG
    CROSS --> AGG
    ANOM --> AGG

    AGG --> FIND[Findings and Risk Index]
    FIND --> EXPLAIN[Evidence-Grounded Explanation]
    EXPLAIN --> DB
    DB --> REPORT[Report Generator]
    REPORT --> FE
```

## 4.2 Main architectural layers

### Presentation layer

Next.js application for investigators. It displays cases, documents,
graphs, timelines, findings, and reports.

### API layer

FastAPI exposes versioned REST endpoints, validates requests, enforces
authorization, and coordinates services.

### Intelligence layer

Contains OCR processing, field extraction, normalization, entity
resolution, graph construction, anomaly detection, and reasoning
modules.

### Persistence layer

PostgreSQL stores canonical entities, financial records, evidence,
investigations, findings, audit events, and model/rule versions.

### File storage layer

Uploaded documents are stored outside the relational database. The
database stores controlled references and metadata. Local development
may use a protected local volume; production should use private object
storage.

## 4.3 Architecture decisions

-   PostgreSQL is the canonical source of truth.
-   NetworkX builds investigation graphs from canonical database
    records.
-   The graph is not a replacement for the relational database.
-   The LLM is not the fraud decision engine.
-   Deterministic rules are the primary MVP reasoning method.
-   Long-running document processing can move to background jobs if
    needed.
-   The initial MVP should avoid unnecessary infrastructure such as a
    separate graph database, Kafka, or distributed services.

------------------------------------------------------------------------

# 5. End-to-end workflow

## 5.1 Investigation lifecycle

``` mermaid
sequenceDiagram
    actor Investigator
    participant UI as Next.js
    participant API as FastAPI
    participant DB as PostgreSQL
    participant AI as Document Intelligence
    participant Engine as Reasoning Engine
    participant Graph as Graph Builder

    Investigator->>UI: Create investigation
    UI->>API: POST /investigations
    API->>DB: Create investigation
    Investigator->>UI: Upload financial documents
    UI->>API: POST /documents/upload
    API->>AI: Extract document information
    AI->>DB: Save extracted fields and provenance
    API->>DB: Link records to identity
    API->>Graph: Build identity graph
    Graph->>DB: Read canonical records
    Graph-->>Engine: Graph and relationships
    API->>Engine: Run investigation
    Engine->>DB: Read financial and temporal records
    Engine->>Engine: Execute rules and aggregate evidence
    Engine->>DB: Save findings and score
    API-->>UI: Investigation result
    Investigator->>UI: Review evidence and findings
    UI->>API: Submit human review
    API->>DB: Save review and audit event
```

## 5.2 Processing stages

1.  Create or select a synthetic identity.
2.  Create an investigation with banking and insurance scope.
3.  Upload documents or load a predefined synthetic case.
4.  Classify each document.
5.  Extract fields and preserve source locations.
6.  Normalize dates, currencies, identifiers, and amounts.
7.  Validate extracted fields and flag low-confidence values.
8.  Link records to the relevant identity.
9.  Build the identity graph.
10. Construct a chronological event timeline.
11. Execute financial, temporal, graph, and cross-sector rules.
12. Aggregate findings without double-counting correlated evidence.
13. Calculate an explainable risk index.
14. Generate an evidence-grounded report.
15. Allow a human investigator to review and record a decision.

------------------------------------------------------------------------

# 6. Frontend architecture

## 6.1 Technology

-   Next.js with App Router.
-   React and TypeScript.
-   Tailwind CSS.
-   shadcn/ui.
-   React Flow for interactive node-edge experiences.
-   Recharts for charts.
-   TanStack Query for API state and caching.
-   React Hook Form and Zod for forms and validation.
-   Framer Motion for restrained transitions.
-   Lucide icons.

## 6.2 Application navigation

The application should have a persistent navigation system:

-   Command Center.
-   Investigations.
-   Identities.
-   Documents.
-   Financial Graph.
-   Analytics.
-   Settings and audit history.

## 6.3 Main screens

### A. Command Center

Purpose: provide a fast overview of the investigation workload.

Components:

-   Total investigations.
-   Investigations awaiting review.
-   Completed investigations.
-   Findings by severity.
-   Banking versus insurance case distribution.
-   Recent activity.
-   Recent investigations.
-   Processing status and system health.

All displayed statistics must come from API responses, not hardcoded
demo values.

### B. Investigation list

Features:

-   Search by synthetic identity reference or investigation ID.
-   Filter by status, scope, risk band, and creation date.
-   Sort by newest, oldest, or risk index.
-   Display review status separately from risk indicators.
-   Open an investigation workspace.

### C. Document workspace

Features:

-   Drag-and-drop upload.
-   File type and size validation.
-   Document preview.
-   Extraction progress.
-   Document classification.
-   Extracted fields with confidence.
-   Page number and source location.
-   Original versus normalized value.
-   Manual correction workflow.
-   Reprocessing action.

A correction must preserve the original extracted value and record who
changed the normalized value and why.

### D. Identity profile

Displays:

-   Synthetic identity reference.
-   Linked employment records.
-   Bank accounts.
-   Transactions.
-   Loans.
-   Vehicles.
-   Insurance policies.
-   Claims.
-   Documents.
-   Related investigations.
-   Financial timeline.

### E. Financial Identity Graph

Displays an identity-centered network of all known entities and
relationships. See the dedicated graph design section below.

### F. Investigation Room

The main analytical workspace.

Suggested layout:

-   Header: investigation ID, identity reference, status, scope.
-   Left panel: graph and timeline navigation.
-   Center: graph or timeline visualization.
-   Right panel: selected node, edge, finding, or evidence details.
-   Bottom or secondary tab: findings, documents, and audit trail.

The investigator should be able to move between graph, timeline,
evidence, and findings without losing the selected investigation
context.

### G. Findings workspace

Each finding displays:

-   Finding title.
-   Rule ID and rule version.
-   Category.
-   Severity.
-   Confidence and its meaning.
-   Status: pass, warning, fail, or unknown.
-   Explanation.
-   Supporting evidence.
-   Related entities and graph relationships.
-   Recommended verification action.
-   Human review state.

### H. Investigation report

Features:

-   Preview.
-   Export PDF.
-   Investigation metadata.
-   Evidence references.
-   Rule results.
-   Risk index methodology.
-   Uncertainties and missing information.
-   Human review and reviewer notes.

### I. Analytics

For the MVP:

-   Investigation volume.
-   Findings by category.
-   Findings by severity.
-   Rule-level precision and recall from benchmark data.
-   Extraction performance.
-   Processing duration.
-   Baseline versus MIRAGE comparison.

Avoid presenting synthetic benchmark metrics as real-world institutional
performance.

## 6.4 Frontend design system

The interface should feel like a professional financial investigation
workspace rather than a generic AI chatbot.

Suggested visual direction:

-   Dark charcoal or deep navy surfaces.
-   Ivory primary text.
-   Neutral gray secondary text.
-   Blue for neutral relationships and selected elements.
-   Amber for warnings.
-   Red for critical findings.
-   Green for validated consistency.
-   Consistent spacing, typography, and iconography.
-   High information density without visual clutter.
-   Subtle transitions; no distracting animations.

Use color together with labels and icons so that meaning is not
communicated by color alone.

------------------------------------------------------------------------

# 7. Graph experience and interaction design

This is one of MIRAGE's most important product differentiators.

The graph must be an investigative instrument, not a decorative network
diagram.

## 7.1 Two graph modes

### Mode 1 --- Financial Identity Graph

Purpose: show the financial ecosystem connected to one identity.

The central person node connects to:

-   Employers.
-   Bank accounts.
-   Transactions.
-   Loans.
-   Vehicles.
-   Insurance policies.
-   Claims.
-   Institutions.
-   Documents.

The investigator can explore the identity's known relationships and move
from a high-level view to individual evidence.

### Mode 2 --- Investigation Graph

Purpose: show why a specific investigation produced its findings.

This is not simply the identity graph with a different title. It is a
focused, evidence-aware subgraph containing:

-   The identity under investigation.
-   Relevant financial entities.
-   Relevant events.
-   The specific relationships used by triggered rules.
-   The source documents and extracted fields supporting those
    relationships.
-   Finding nodes that connect the evidence to the rule result.

The Investigation Graph answers:

> Which entities, events, relationships, and source records contributed
> to this finding?

## 7.2 Graph node taxonomy

  Node type      Example                             Suggested visual treatment
  -------------- ----------------------------------- ----------------------------
  Person         Synthetic customer                  Person icon
  Employer       Fictional company                   Building icon
  Institution    Fictional bank or insurer           Landmark icon
  Bank account   Synthetic account reference         Wallet icon
  Transaction    Salary deposit                      Arrow/transaction icon
  Loan           Vehicle financing                   Hand-coins icon
  Vehicle        Synthetic vehicle                   Car icon
  Policy         Insurance policy                    Shield icon
  Claim          Insurance claim                     File-warning icon
  Document       Payslip or statement                File-text icon
  Event          Employment start or incident date   Calendar icon
  Finding        Temporal inconsistency              Alert icon

Node styling must include a visible type label. Do not rely on shape or
color alone.

## 7.3 Edge taxonomy

  Relationship   Meaning
  -------------- ---------------------------------------------------
  WORKS_FOR      Person works for employer
  OWNS_ACCOUNT   Person owns bank account
  RECEIVED       Account received transaction
  APPLIED_FOR    Person applied for loan
  OWNS_VEHICLE   Person owns vehicle
  INSURED_BY     Vehicle is covered by policy
  FILED_CLAIM    Person filed claim
  ISSUED_BY      Institution issued a financial product
  SUPPORTED_BY   Record is supported by document
  OCCURRED_AT    Event occurred on a date
  CONTRADICTS    Two evidence records conflict
  TRIGGERED      Evidence or relationship contributed to a finding

Every edge should carry metadata where relevant:

-   Relationship type.
-   Source record.
-   Evidence reference.
-   Valid-from and valid-to dates.
-   Relationship confidence.
-   Creation method: extracted, imported, or inferred.
-   Whether it is confirmed, provisional, or disputed.

## 7.4 The core graph interaction trick: evidence-first exploration

The key interaction is a coordinated graph, timeline, and evidence
panel.

### Interaction 1 --- Click a node

When the investigator selects a node:

1.  Highlight the selected node.
2.  Highlight its directly connected edges.
3.  Dim unrelated nodes without removing them.
4.  Open a contextual detail panel.
5.  Display its attributes and source records.
6.  Show related findings.
7.  Offer an action to focus the graph on this entity.

Example: selecting a vehicle displays its synthetic registration
reference, ownership evidence, linked loan, insurance policy, claims,
and relevant dates.

### Interaction 2 --- Click an edge

An edge is a first-class investigative object.

When selected, display:

-   Relationship label.
-   Source and target.
-   Supporting document or record.
-   Validity period.
-   Extraction or matching confidence.
-   Relationship origin.
-   Related findings.

This prevents the graph from showing unexplained connections.

### Interaction 3 --- Finding-to-evidence tracing

When the investigator clicks a finding:

1.  The graph switches to Investigation Graph mode.
2.  Relevant nodes and edges are highlighted.
3.  The source documents are highlighted in the evidence panel.
4.  The timeline jumps to the related events.
5.  The finding explanation is displayed.

This creates a traceable path from rule result to source evidence.

### Interaction 4 --- Evidence-to-graph navigation

When an investigator selects an extracted field in a document:

-   Identify the entity or event to which the field belongs.
-   Highlight its graph node.
-   Highlight the relationship created or supported by the field.
-   Show any findings that use it.

This creates navigation in both directions: finding to evidence and
evidence to graph.

### Interaction 5 --- Expand and collapse

The graph should initially show a manageable neighborhood.

-   Expand a node to reveal its next-level relationships.
-   Collapse a branch to reduce clutter.
-   Expand only selected entity types.
-   Set a maximum expansion depth.
-   Avoid rendering the entire ecosystem at once.

### Interaction 6 --- Relationship path tracing

Allow the investigator to select two entities and request the shortest
supported relationship path.

Example:

Person → Vehicle → Insurance Policy → Claim.

The path should display the evidence associated with each edge. A path
is a relationship explanation, not proof of wrongdoing.

### Interaction 7 --- Time filtering

A timeline range filter controls which time-bound relationships and
events are visible.

-   Before a selected date.
-   Between two dates.
-   After a selected date.
-   All available time.

When the time range changes, update the graph and timeline together.

### Interaction 8 --- Filters and search

Filters:

-   Entity type.
-   Relationship type.
-   Institution type.
-   Evidence source.
-   Finding category.
-   Severity.
-   Date range.
-   Confirmed versus provisional relationships.

Search should locate nodes by label, synthetic reference, or entity
type.

## 7.5 Investigation Graph visual logic

Use visual encodings consistently:

-   Neutral entities: standard node appearance.
-   Selected entity: strong outline.
-   Evidence-backed relationship: solid edge.
-   Inferred or provisional relationship: dashed edge.
-   Relationship involved in a finding: highlighted edge.
-   Unrelated context: dimmed, not deleted.
-   Finding node: alert-style node with text label.

Do not use a red edge to imply fraud automatically. Red should indicate
a specific warning or critical finding association, not a generic
relationship.

## 7.6 Graph layout and usability

Recommended implementation:

-   React Flow for the interactive canvas.
-   Custom node components.
-   Custom edge components.
-   Dagre or ELK for initial directed layout where appropriate.
-   Manual dragging for investigator exploration.
-   Fit-to-view and center-selected controls.
-   Minimap for larger graphs.
-   Zoom and pan.
-   Search and focus.
-   Legend and filter panel.
-   Keyboard-accessible controls where possible.

For the MVP, begin with a deterministic hierarchical layout. Avoid
complex force simulations that make the same graph rearrange
unpredictably on every render.

## 7.7 Coordinated graph and timeline

The graph and timeline should share selection state.

When a user selects an event:

-   Highlight the event's entity node.
-   Highlight the relevant edge.
-   Show its date and source.
-   Display related findings.

When a user selects a graph entity:

-   Show its relevant events in the timeline.
-   Allow jumping to a particular event.

This coordinated experience is a core MIRAGE interaction, not just a
visual enhancement.

## 7.8 Performance rules

-   Render only the active investigation subgraph.
-   Use pagination or lazy expansion for large neighborhoods.
-   Keep stable node and edge IDs.
-   Memoize custom node and edge components.
-   Avoid rebuilding the full graph on every UI state change.
-   Separate graph data from visual state.
-   Provide a clear empty state when no relationships are available.

------------------------------------------------------------------------

# 8. Backend architecture

## 8.1 Technology

-   Python 3.12+ (or the supported Python version selected by the
    deployment environment).
-   FastAPI.
-   Pydantic.
-   SQLAlchemy 2.x.
-   Alembic.
-   PostgreSQL.
-   NetworkX.
-   Pytest.
-   Pandas for offline evaluation and data analysis where useful.

## 8.2 Backend modules

### API layer

Receives and validates HTTP requests, enforces authentication and
authorization, and returns typed responses.

### Core layer

Contains configuration, logging, authentication, authorization, error
handling, and shared dependencies.

### Models layer

Contains SQLAlchemy database models.

### Schemas layer

Contains Pydantic request and response schemas. Keep API schemas
separate from ORM models.

### Services layer

Coordinates application workflows such as document processing, identity
management, investigations, and reports.

### Intelligence layer

Contains OCR, extraction, normalization, entity resolution, graph
building, reasoning, scoring, and explanations.

### Repository/data access layer

Encapsulates database queries and transactions where this separation
improves testability.

## 8.3 Backend processing services

  Service                   Responsibility
  ------------------------- -----------------------------------------------
  DocumentService           Upload, store, classify, process documents
  ExtractionService         OCR and field extraction
  NormalizationService      Normalize dates, money, names, and references
  IdentityService           Create and retrieve identity records
  EntityResolutionService   Match records with controlled confidence
  GraphService              Build and query graph structures
  TimelineService           Build chronological event sequences
  InvestigationService      Orchestrate analysis
  ReasoningService          Execute rules and collect results
  ScoringService            Aggregate findings into a risk index
  ExplanationService        Produce evidence-grounded explanations
  ReportService             Generate investigation reports
  AuditService              Record important user and system actions

## 8.4 Background processing

For the first MVP, synchronous processing is acceptable for small
synthetic cases.

If processing time grows:

-   Add a background task queue.
-   Store job status in the database.
-   Return a processing identifier.
-   Expose a status endpoint.
-   Make processing idempotent.
-   Retry transient failures safely.

Do not introduce a distributed task system unless the measured workload
requires it.

------------------------------------------------------------------------

# 9. Database design

## 9.1 Database choice

PostgreSQL is the canonical data store.

Reasons:

-   Relational integrity.
-   Transactions.
-   Foreign keys.
-   Indexing.
-   JSONB for flexible metadata.
-   Strong support for structured financial records.
-   Straightforward integration with SQLAlchemy and FastAPI.

Use UUID primary keys. Store monetary amounts with `NUMERIC`, never
binary floating point.

Use `DATE` for date-only financial events and `TIMESTAMPTZ` for system
event timestamps.

Store currency explicitly, with `TND` as the default currency for the
Tunisian synthetic demo. Do not assume every future institution or
dataset uses the same currency.

## 9.2 Entity relationship overview

``` mermaid
erDiagram
    INSTITUTIONS ||--o{ BANK_ACCOUNTS : maintains
    INSTITUTIONS ||--o{ LOANS : issues
    INSTITUTIONS ||--o{ POLICIES : issues

    IDENTITIES ||--o{ DOCUMENTS : provides
    IDENTITIES ||--o{ EMPLOYMENTS : has
    EMPLOYERS ||--o{ EMPLOYMENTS : employs
    IDENTITIES ||--o{ BANK_ACCOUNTS : owns
    BANK_ACCOUNTS ||--o{ TRANSACTIONS : contains
    IDENTITIES ||--o{ LOANS : applies
    IDENTITIES ||--o{ VEHICLES : owns
    VEHICLES ||--o{ POLICIES : covered_by
    POLICIES ||--o{ CLAIMS : receives

    DOCUMENTS ||--o{ EXTRACTED_FIELDS : contains
    IDENTITIES ||--o{ INVESTIGATIONS : investigated
    INVESTIGATIONS ||--o{ FINDINGS : produces
    FINDINGS ||--o{ EVIDENCE_LINKS : supported_by
    DOCUMENTS ||--o{ EVIDENCE_LINKS : referenced_by
    EXTRACTED_FIELDS ||--o{ EVIDENCE_LINKS : referenced_by
    INVESTIGATIONS ||--o{ REVIEW_DECISIONS : reviewed_by
```

## 9.3 Core tables

### users

-   `id UUID PRIMARY KEY`
-   `email VARCHAR UNIQUE NOT NULL`
-   `password_hash TEXT NOT NULL`
-   `full_name VARCHAR`
-   `role VARCHAR NOT NULL`
-   `is_active BOOLEAN`
-   `created_at TIMESTAMPTZ`

Roles for the MVP: `admin`, `investigator`, `reviewer`.

### institutions

-   `id UUID PRIMARY KEY`
-   `name VARCHAR NOT NULL`
-   `institution_type VARCHAR NOT NULL` --- `bank` or `insurance`
-   `synthetic_ref VARCHAR UNIQUE`
-   `metadata JSONB`
-   `created_at TIMESTAMPTZ`

### identities

-   `id UUID PRIMARY KEY`
-   `synthetic_ref VARCHAR UNIQUE NOT NULL`
-   `display_name VARCHAR NOT NULL`
-   `metadata JSONB`
-   `created_at TIMESTAMPTZ`

All demo identity records must be fictional.

### employers

-   `id UUID PRIMARY KEY`
-   `synthetic_ref VARCHAR UNIQUE`
-   `name VARCHAR NOT NULL`
-   `metadata JSONB`

### employments

-   `id UUID PRIMARY KEY`
-   `identity_id UUID REFERENCES identities`
-   `employer_id UUID REFERENCES employers`
-   `start_date DATE`
-   `end_date DATE NULL`
-   `job_title VARCHAR`
-   `gross_salary NUMERIC(14,3)`
-   `net_salary NUMERIC(14,3)`
-   `currency CHAR(3)`
-   `source_document_id UUID REFERENCES documents`
-   `created_at TIMESTAMPTZ`

### documents

-   `id UUID PRIMARY KEY`
-   `identity_id UUID REFERENCES identities`
-   `document_type VARCHAR NOT NULL`
-   `original_filename VARCHAR`
-   `storage_key TEXT NOT NULL`
-   `mime_type VARCHAR`
-   `file_size BIGINT`
-   `language VARCHAR`
-   `processing_status VARCHAR`
-   `document_date DATE NULL`
-   `uploaded_by UUID REFERENCES users`
-   `created_at TIMESTAMPTZ`

Suggested processing states: `uploaded`, `queued`, `processing`,
`completed`, `needs_review`, `failed`.

### extracted_fields

-   `id UUID PRIMARY KEY`
-   `document_id UUID REFERENCES documents`
-   `field_name VARCHAR NOT NULL`
-   `original_value TEXT`
-   `normalized_value JSONB`
-   `confidence NUMERIC(5,4)`
-   `page_number INTEGER`
-   `bounding_box JSONB`
-   `extraction_method VARCHAR`
-   `model_version VARCHAR`
-   `validation_status VARCHAR`
-   `created_at TIMESTAMPTZ`

### bank_accounts

-   `id UUID PRIMARY KEY`
-   `identity_id UUID REFERENCES identities`
-   `institution_id UUID REFERENCES institutions`
-   `account_ref VARCHAR NOT NULL`
-   `currency CHAR(3)`
-   `source_document_id UUID REFERENCES documents`
-   `created_at TIMESTAMPTZ`

Use synthetic account references, never real account numbers.

### transactions

-   `id UUID PRIMARY KEY`
-   `account_id UUID REFERENCES bank_accounts`
-   `transaction_ref VARCHAR`
-   `transaction_date DATE NOT NULL`
-   `amount NUMERIC(14,3) NOT NULL`
-   `currency CHAR(3) NOT NULL`
-   `transaction_type VARCHAR`
-   `description TEXT`
-   `source_document_id UUID REFERENCES documents`
-   `created_at TIMESTAMPTZ`

### loans

-   `id UUID PRIMARY KEY`
-   `identity_id UUID REFERENCES identities`
-   `institution_id UUID REFERENCES institutions`
-   `loan_ref VARCHAR UNIQUE`
-   `loan_type VARCHAR`
-   `requested_amount NUMERIC(14,3)`
-   `approved_amount NUMERIC(14,3) NULL`
-   `currency CHAR(3)`
-   `application_date DATE`
-   `status VARCHAR`
-   `vehicle_id UUID REFERENCES vehicles NULL`
-   `source_document_id UUID REFERENCES documents`
-   `created_at TIMESTAMPTZ`

### vehicles

-   `id UUID PRIMARY KEY`
-   `identity_id UUID REFERENCES identities`
-   `registration_ref VARCHAR`
-   `vehicle_type VARCHAR`
-   `manufacturer VARCHAR`
-   `model VARCHAR`
-   `source_document_id UUID REFERENCES documents`
-   `created_at TIMESTAMPTZ`

### policies

-   `id UUID PRIMARY KEY`
-   `identity_id UUID REFERENCES identities`
-   `vehicle_id UUID REFERENCES vehicles NULL`
-   `institution_id UUID REFERENCES institutions`
-   `policy_ref VARCHAR UNIQUE`
-   `policy_start DATE`
-   `policy_end DATE`
-   `coverage_type VARCHAR`
-   `premium_amount NUMERIC(14,3)`
-   `currency CHAR(3)`
-   `source_document_id UUID REFERENCES documents`
-   `created_at TIMESTAMPTZ`

### claims

-   `id UUID PRIMARY KEY`
-   `policy_id UUID REFERENCES policies`
-   `claim_ref VARCHAR UNIQUE`
-   `incident_date DATE`
-   `claim_date DATE`
-   `claim_amount NUMERIC(14,3)`
-   `currency CHAR(3)`
-   `claim_status VARCHAR`
-   `description TEXT`
-   `source_document_id UUID REFERENCES documents`
-   `created_at TIMESTAMPTZ`

### investigations

-   `id UUID PRIMARY KEY`
-   `identity_id UUID REFERENCES identities`
-   `created_by UUID REFERENCES users`
-   `status VARCHAR NOT NULL`
-   `scope JSONB`
-   `risk_index NUMERIC(5,2) NULL`
-   `risk_band VARCHAR NULL`
-   `rule_set_version VARCHAR`
-   `model_versions JSONB`
-   `started_at TIMESTAMPTZ`
-   `completed_at TIMESTAMPTZ`
-   `created_at TIMESTAMPTZ`

### findings

-   `id UUID PRIMARY KEY`
-   `investigation_id UUID REFERENCES investigations`
-   `rule_id VARCHAR NOT NULL`
-   `rule_version VARCHAR`
-   `category VARCHAR`
-   `severity VARCHAR`
-   `status VARCHAR`
-   `confidence NUMERIC(5,4) NULL`
-   `title VARCHAR`
-   `explanation TEXT`
-   `recommended_action TEXT`
-   `related_entity_ids JSONB`
-   `deduplication_key VARCHAR`
-   `created_at TIMESTAMPTZ`

### evidence_links

-   `id UUID PRIMARY KEY`
-   `finding_id UUID REFERENCES findings`
-   `document_id UUID REFERENCES documents NULL`
-   `extracted_field_id UUID REFERENCES extracted_fields NULL`
-   `record_type VARCHAR`
-   `record_id UUID NULL`
-   `relationship_description TEXT`
-   `created_at TIMESTAMPTZ`

At least one valid evidence reference or structured record reference
should be required by application validation for evidence-backed
findings.

### review_decisions

-   `id UUID PRIMARY KEY`
-   `investigation_id UUID REFERENCES investigations`
-   `reviewer_id UUID REFERENCES users`
-   `decision VARCHAR`
-   `notes TEXT`
-   `created_at TIMESTAMPTZ`

### audit_logs

-   `id UUID PRIMARY KEY`
-   `user_id UUID REFERENCES users NULL`
-   `action VARCHAR NOT NULL`
-   `entity_type VARCHAR`
-   `entity_id UUID NULL`
-   `metadata JSONB`
-   `created_at TIMESTAMPTZ`

### model_registry

-   `id UUID PRIMARY KEY`
-   `model_name VARCHAR NOT NULL`
-   `model_version VARCHAR NOT NULL`
-   `model_type VARCHAR`
-   `artifact_reference TEXT`
-   `configuration JSONB`
-   `created_at TIMESTAMPTZ`

## 9.4 Database constraints and indexes

Recommended:

-   Foreign keys on all entity relationships.
-   Unique constraints on synthetic references.
-   Check constraints for non-negative financial amounts where
    appropriate.
-   Check constraints for valid date ranges.
-   Indexes on identity IDs, investigation IDs, document IDs, and event
    dates.
-   Composite indexes for common investigation queries.
-   Unique deduplication keys per investigation where applicable.
-   Explicit deletion and retention policies.
-   Alembic migrations for schema changes.

Do not store the entire graph as an unstructured JSON blob. Store
canonical entities and relationships in structured records, then
construct graph views from them.

------------------------------------------------------------------------

# 10. Financial Identity Graph model

## 10.1 Graph representation

MIRAGE uses a directed, attributed multigraph.

A multigraph is useful because two entities can have multiple
relationships supported by different records or valid during different
periods.

### Nodes

-   Person.
-   Employer.
-   Institution.
-   BankAccount.
-   Transaction.
-   Loan.
-   Vehicle.
-   InsurancePolicy.
-   Claim.
-   Document.
-   Event.
-   Finding.

### Edges

-   `WORKS_FOR`
-   `OWNS_ACCOUNT`
-   `RECEIVED`
-   `APPLIED_FOR`
-   `OWNS_VEHICLE`
-   `INSURED_BY`
-   `FILED_CLAIM`
-   `ISSUED_BY`
-   `SUPPORTED_BY`
-   `OCCURRED_AT`
-   `CONTRADICTS`
-   `TRIGGERED`

## 10.2 Graph construction

1.  Load canonical database records for the identity and investigation.
2.  Create stable node IDs based on entity type and database UUID.
3.  Create nodes with normalized attributes.
4.  Create relationships from foreign keys and validated evidence links.
5.  Attach provenance and date metadata to edges.
6.  Add finding nodes and finding-related edges for the Investigation
    Graph.
7.  Return a serializable graph response for the frontend.

## 10.3 Entity resolution

The MVP should begin with deterministic identity references and explicit
foreign keys.

Later matching can combine:

-   Exact synthetic reference matches.
-   Normalized names.
-   Date of birth in a properly authorized dataset.
-   Account or policy reference matches.
-   Employer and transaction relationships.
-   Document-supported identifiers.

Never merge identities solely because their names are similar.

Entity resolution should return:

-   Candidate entities.
-   Matching signals.
-   Confidence.
-   Supporting sources.
-   Decision state: confirmed, candidate, rejected, or needs review.

## 10.4 Graph analysis

MVP graph analysis:

-   Direct-neighbor exploration.
-   Shortest supported path between two entities.
-   Shared entity detection.
-   Relationship counts.
-   Connected components.
-   Finding-to-evidence subgraph extraction.
-   Date-aware relationship filtering.

Future graph analysis:

-   Community detection.
-   Temporal graph analysis.
-   Graph embeddings.
-   Graph neural networks, only if enough suitable labeled data becomes
    available.

Graph connectivity alone is not evidence of fraud.

------------------------------------------------------------------------

# 11. AI and intelligence components

MIRAGE should develop a modular intelligence pipeline rather than one
monolithic fraud model.

## 11.1 Component overview

  -----------------------------------------------------------------------
  Component               Approach                MVP status
  ----------------------- ----------------------- -----------------------
  Document classification Pretrained model or     Implement
                          lightweight classifier  

  OCR                     Existing OCR engine     Integrate

  Financial field         OCR + schemas +         Implement
  extraction              validation              

  Field normalization     Deterministic parsing   Implement
                          and validation          

  Entity resolution       Rules first, ML later   Basic MVP

  Temporal reasoning      Deterministic           Implement
                          constraints             

  Cross-sector reasoning  Graph queries and       Implement
                          deterministic rules     

  Anomaly detection       Isolation Forest        Optional MVP
                          baseline                

  Graph anomaly analysis  NetworkX features and   Basic MVP
                          rules                   

  Explanation generation  Templates first;        Optional MVP
                          optional LLM            

  Risk aggregation        Explainable rule-based  Implement
                          aggregation             
  -----------------------------------------------------------------------

## 11.2 Document classification model

### Goal

Identify the type of uploaded document.

Initial classes:

-   Payslip.
-   Bank statement.
-   Employment certificate.
-   Loan application.
-   Loan statement.
-   Vehicle registration document.
-   Insurance policy.
-   Insurance claim document.
-   Other / unknown.

### Approach

Start with a pretrained text or document classifier, or a lightweight
TF-IDF + linear classifier baseline on synthetic examples.

Potential future model families:

-   Layout-aware document models.
-   Transformer-based text classifiers.
-   Fine-tuned multilingual document classifiers.

The classifier must return a class, confidence, and an `unknown` outcome
when confidence is insufficient.

## 11.3 OCR and document understanding

### Goal

Extract readable text and preserve where each value came from.

Possible OCR engines:

-   PaddleOCR.
-   Tesseract.
-   A suitable multilingual OCR service if explicitly approved.

The system should be tested on French and Arabic document layouts used
in the synthetic dataset.

### Extraction fields

Payslip:

-   Employee name.
-   Employer name.
-   Pay period.
-   Gross salary.
-   Deductions.
-   Net salary.
-   Currency.

Bank statement:

-   Account reference.
-   Statement period.
-   Transaction date.
-   Transaction description.
-   Debit.
-   Credit.
-   Balance.
-   Currency.

Employment certificate:

-   Employee name.
-   Employer.
-   Job title.
-   Start date.
-   End date if present.

Insurance policy:

-   Policy reference.
-   Insured person.
-   Vehicle reference.
-   Coverage start and end dates.
-   Premium.
-   Institution.

Insurance claim:

-   Claim reference.
-   Policy reference.
-   Incident date.
-   Claim date.
-   Claimed amount.
-   Claim description.

### Extraction strategy

1.  Detect document type.
2.  Run OCR.
3.  Parse text and layout.
4.  Extract candidate fields.
5.  Normalize values.
6.  Validate field formats and cross-field constraints.
7.  Store raw and normalized values.
8.  Preserve page and bounding-box provenance.
9.  Send low-confidence fields for human review.

Do not treat OCR confidence as fraud confidence.

## 11.4 Financial field normalization

Normalization is a critical intelligence component.

Examples:

-   Convert date formats into ISO dates.
-   Normalize decimal separators.
-   Preserve currency.
-   Normalize whitespace and name formatting.
-   Standardize transaction types.
-   Preserve original text alongside normalized values.
-   Validate amount and date ranges.

Every normalization operation should be deterministic and testable.

## 11.5 Entity resolution model

### MVP

Use deterministic matching on synthetic IDs and explicit source
references.

### Future

Develop a pairwise entity-matching model using features such as:

-   Name similarity.
-   Reference similarity.
-   Employer consistency.
-   Account relationships.
-   Policy references.
-   Temporal consistency.
-   Source quality.

Potential models:

-   Logistic regression baseline.
-   Gradient-boosted trees.
-   Siamese text encoders for name/entity matching, if sufficient
    training data exists.

The output is a match likelihood or candidate ranking, not a final
identity decision. Thresholds should be evaluated on a held-out dataset
and ambiguous matches should go to human review.

## 11.6 Anomaly detection model

### MVP baseline

Isolation Forest can be tested on synthetic financial features.

Potential features:

-   Transaction amount deviation.
-   Salary-to-transaction consistency.
-   Frequency of repeated transactions.
-   Loan-to-income ratio.
-   Policy and claim timing features.
-   Number of linked records.
-   Unusual changes across a synthetic timeline.

Use robust feature engineering and separate training from test data.

### Important limitation

An anomaly is not fraud. An unusual but legitimate transaction must not
automatically become a high-severity finding.

## 11.7 Temporal reasoning engine

This is primarily a deterministic constraint engine, not an LLM task.

Examples:

-   Salary payment predates recorded employment start.
-   Claim incident predates policy start.
-   Claim incident occurs after policy expiry.
-   Documented event dates conflict.
-   A transaction is outside the stated statement period.
-   A loan event appears before the application date.

Every temporal rule must define:

-   Required input fields.
-   Date semantics.
-   Allowed tolerances.
-   Missing-data behavior.
-   Result status.
-   Evidence references.
-   Explanation template.

## 11.8 Cross-sector intelligence engine

Connect banking and insurance information through validated identity and
entity relationships.

Examples:

-   A vehicle associated with a loan is linked to an insurance policy.
-   Vehicle references conflict between loan and insurance documents.
-   A claim is associated with a policy outside its stated validity
    period.
-   A customer has multiple records whose dates or identifiers disagree.
-   The same synthetic reference appears in multiple independent source
    records.

A shared employer, institution, vehicle, or address is not inherently
suspicious. Rules must identify a meaningful contradiction or validated
anomaly.

## 11.9 Graph intelligence

MVP:

-   Build NetworkX graph.
-   Calculate neighborhoods and paths.
-   Identify shared entities.
-   Extract evidence subgraphs.
-   Filter relationships by time.
-   Calculate basic structural features.

Future:

-   Graph embeddings.
-   Link prediction.
-   Temporal graph learning.
-   Graph neural networks.

Advanced graph models require sufficient labeled, representative data
and rigorous evaluation. They are not a prerequisite for the hackathon
MVP.

## 11.10 LLM explanation layer

The LLM is optional and downstream of the reasoning engine.

Input:

-   Finding IDs.
-   Rule descriptions.
-   Structured evidence.
-   Source references.
-   Confidence and uncertainty metadata.
-   Allowed recommendation templates.

Output:

-   Human-readable explanation.
-   Concise investigation summary.
-   Suggested verification questions.

Constraints:

-   The LLM cannot create findings.
-   The LLM cannot modify risk scores.
-   The LLM cannot invent source records.
-   The LLM cannot turn unknown into suspicious.
-   Every factual statement must map to structured evidence.
-   The system must have a deterministic template fallback.
-   Generated text should be validated before saving.

For the MVP, a template-based explanation engine is sufficient and more
reliable. A hosted LLM may be added only if the team has approved access
and the data-handling policy permits it. Never send real personal
financial data to an external model without authorization and
appropriate safeguards.

------------------------------------------------------------------------

# 12. Reasoning and investigation engine

## 12.1 Rule engine structure

Each rule should be a separately testable module.

Suggested rule contract:

``` python
class RuleResult:
    rule_id: str
    rule_version: str
    status: str
    severity: str
    confidence: float | None
    title: str
    explanation: str
    evidence_refs: list
    related_entity_ids: list
    recommended_action: str | None
```

Suggested statuses:

-   `pass`: required consistency checks passed.
-   `warning`: an inconsistency needs review.
-   `fail`: a defined constraint was violated.
-   `unknown`: evidence is missing or insufficient.
-   `not_applicable`: rule does not apply to this case.

A rule should not return `pass` if required data is missing.

## 12.2 Financial rule examples

  -----------------------------------------------------------------------
  Rule ID                 Rule                    Example
  ----------------------- ----------------------- -----------------------
  FIN-001                 Salary reconciliation   Gross minus known
                                                  deductions does not
                                                  reconcile with declared
                                                  net salary.

  FIN-002                 Salary deposit          Observed salary deposit
                          consistency             differs from expected
                                                  net salary beyond
                                                  configured tolerance.

  FIN-003                 Duplicate transaction   Same transaction
                                                  reference or duplicate
                                                  pattern appears more
                                                  than once.

  FIN-004                 Amount contradiction    Same financial amount
                                                  is represented
                                                  differently across
                                                  source records.

  FIN-005                 Currency consistency    Currency information
                                                  conflicts across linked
                                                  records.
  -----------------------------------------------------------------------

Financial rules must account for legitimate allowances, deductions,
fees, rounding, payment schedules, and data quality. Do not apply a
universal payroll formula without defining its assumptions.

## 12.3 Temporal rule examples

  -----------------------------------------------------------------------
  Rule ID                 Rule                    Example
  ----------------------- ----------------------- -----------------------
  TEMP-001                Salary before           Salary transaction
                          employment              predates recorded
                                                  employment start.

  TEMP-002                Claim before policy     Incident date predates
                                                  policy inception.

  TEMP-003                Claim after expiry      Incident date falls
                                                  after policy expiry.

  TEMP-004                Document period         Event date is outside
                          conflict                the document's declared
                                                  period.

  TEMP-005                Event ordering conflict Related event dates
                                                  contradict the required
                                                  chronology.
  -----------------------------------------------------------------------

## 12.4 Cross-sector rule examples

  -----------------------------------------------------------------------
  Rule ID                 Rule                    Example
  ----------------------- ----------------------- -----------------------
  CROSS-001               Vehicle reference       Vehicle reference
                          conflict                differs across loan and
                                                  insurance records.

  CROSS-002               Policy validity         Claim incident is
                          conflict                outside the linked
                                                  policy's validity
                                                  period.

  CROSS-003               Identity evidence       Banking and insurance
                          conflict                records contain
                                                  conflicting identity
                                                  evidence.

  CROSS-004               Shared reference review A reference is shared
                                                  across records and
                                                  needs source
                                                  verification.
  -----------------------------------------------------------------------

A connection between a loan and an insurance policy may be normal. The
system should distinguish an informative relationship from an
inconsistency.

## 12.5 Investigation orchestration

The investigation service should:

1.  Load the identity and linked records.
2.  Validate record completeness.
3.  Build or retrieve the identity graph.
4.  Build the chronological event sequence.
5.  Run applicable financial rules.
6.  Run temporal rules.
7.  Run graph and cross-sector rules.
8.  Run optional anomaly models.
9.  Deduplicate correlated findings.
10. Attach source evidence.
11. Aggregate severity and confidence.
12. Calculate the risk index.
13. Generate explanations.
14. Persist the result with rule and model versions.

The analysis must be reproducible for the same input snapshot and rule
versions.

------------------------------------------------------------------------

# 13. Risk and confidence methodology

## 13.1 Separate concepts

MIRAGE must not confuse:

-   **Extraction confidence:** how confident the document extraction
    component is about a field.
-   **Entity-match confidence:** how confident the system is that two
    records refer to the same entity.
-   **Rule confidence:** how reliable the evidence and rule inputs are
    for a finding.
-   **Severity:** how important the identified inconsistency is.
-   **Risk index:** a prioritization signal based on the findings.

None of these values is automatically a calibrated probability of fraud.

## 13.2 Initial risk aggregation

For a simple MVP, define provisional severity weights:

  Severity          Initial weight
  --------------- ----------------
  Informational                  0
  Low                           10
  Medium                        25
  High                          40
  Critical                      60

A simple prototype aggregation is:

`risk_index = min(100, sum(severity_weight × evidence_confidence))`

This is a prioritization heuristic, not a validated fraud probability.

Before using it, the implementation must:

-   Deduplicate repeated findings.
-   Group correlated rules.
-   Avoid counting the same source evidence multiple times.
-   Handle missing confidence values.
-   Record the scoring configuration version.
-   Validate the score against synthetic ground truth.
-   Display the methodology to investigators.

Suggested provisional bands:

-   0--19: Low indicators.
-   20--39: Limited indicators.
-   40--59: Moderate concern.
-   60--79: High concern.
-   80--100: Critical concern.

These bands are configuration defaults for the demo and require
calibration.

## 13.3 Human review

The investigator can:

-   Confirm a finding as relevant.
-   Mark a finding as explained or not relevant.
-   Request additional evidence.
-   Add notes.
-   Escalate a case.
-   Close an investigation.

A human decision must not erase the original machine finding or source
evidence. Store the review as a separate event.

------------------------------------------------------------------------

# 14. REST API specification

Base URL:

`/api/v1`

All endpoints should use typed Pydantic schemas, consistent error
responses, pagination where appropriate, and authorization checks.

## 14.1 Authentication

  Method   Endpoint          Purpose
  -------- ----------------- ----------------------
  POST     `/auth/login`     Authenticate user
  POST     `/auth/refresh`   Refresh access token
  GET      `/auth/me`        Current user

## 14.2 Documents

  ----------------------------------------------------------------------------------------------
  Method                  Endpoint                                       Purpose
  ----------------------- ---------------------------------------------- -----------------------
  POST                    `/documents/upload`                            Upload a document

  GET                     `/documents`                                   List documents

  GET                     `/documents/{document_id}`                     Document details

  GET                     `/documents/{document_id}/extraction`          Extracted fields

  POST                    `/documents/{document_id}/extract`             Start/retry extraction

  POST                    `/documents/{document_id}/validate`            Validate extracted data

  PATCH                   `/documents/{document_id}/fields/{field_id}`   Correct normalized
                                                                         field
  ----------------------------------------------------------------------------------------------

## 14.3 Identities

  Method   Endpoint                               Purpose
  -------- -------------------------------------- -------------------
  POST     `/identities`                          Create identity
  GET      `/identities`                          List identities
  GET      `/identities/{identity_id}`            Identity details
  GET      `/identities/{identity_id}/timeline`   Identity timeline
  GET      `/identities/{identity_id}/graph`      Identity graph

## 14.4 Investigations

  -------------------------------------------------------------------------------------------------
  Method                  Endpoint                                          Purpose
  ----------------------- ------------------------------------------------- -----------------------
  POST                    `/investigations`                                 Create investigation

  GET                     `/investigations`                                 List investigations

  GET                     `/investigations/{investigation_id}`              Investigation details

  POST                    `/investigations/{investigation_id}/analyze`      Execute analysis

  GET                     `/investigations/{investigation_id}/status`       Processing status

  GET                     `/investigations/{investigation_id}/findings`     Findings

  GET                     `/investigations/{investigation_id}/graph`        Investigation graph

  GET                     `/investigations/{investigation_id}/timeline`     Investigation timeline

  POST                    `/investigations/{investigation_id}/review`       Save human review

  GET                     `/investigations/{investigation_id}/report`       Report data

  GET                     `/investigations/{investigation_id}/report.pdf`   PDF export
  -------------------------------------------------------------------------------------------------

## 14.5 Graph

  Method   Endpoint                                  Purpose
  -------- ----------------------------------------- --------------------------------------
  GET      `/graph/entities/{entity_id}/neighbors`   Expand neighborhood
  GET      `/graph/paths`                            Find supported path between entities
  GET      `/graph/entities/{entity_id}`             Entity details
  GET      `/graph/edges/{edge_id}`                  Relationship and provenance details

## 14.6 Analytics

  Method   Endpoint                         Purpose
  -------- -------------------------------- -----------------------------
  GET      `/analytics/overview`            Dashboard metrics
  GET      `/analytics/risk-distribution`   Risk bands
  GET      `/analytics/findings`            Finding statistics
  GET      `/analytics/benchmark`           Synthetic benchmark results

## 14.7 Example: create investigation

Request:

``` http
POST /api/v1/investigations
Content-Type: application/json
```

``` json
{
  "identity_id": "7a1d0a00-0000-4000-8000-000000000001",
  "scope": ["banking", "insurance"],
  "analysis_options": {
    "financial_rules": true,
    "temporal_reasoning": true,
    "graph_analysis": true,
    "cross_sector_analysis": true,
    "anomaly_detection": false
  }
}
```

Response:

``` json
{
  "investigation_id": "7a1d0a00-0000-4000-8000-000000000099",
  "status": "queued",
  "message": "Investigation created."
}
```

The status may be `completed` for a synchronous implementation. Do not
return `completed` before the analysis actually finishes.

## 14.8 Example: finding response

``` json
{
  "id": "finding-001",
  "rule_id": "TEMP-001",
  "rule_version": "1.0.0",
  "category": "temporal",
  "severity": "high",
  "status": "warning",
  "confidence": 0.98,
  "title": "Employment timeline inconsistency",
  "explanation": "A salary transaction predates the recorded employment start date.",
  "evidence": [
    {
      "document_id": "document-001",
      "field": "transaction_date",
      "value": "2026-01-28",
      "page_number": 2
    },
    {
      "document_id": "document-002",
      "field": "employment_start_date",
      "value": "2026-03-01",
      "page_number": 1
    }
  ],
  "recommended_action": "Verify the employment history and confirm whether the recorded start date is correct."
}
```

## 14.9 API conventions

-   Use UUIDs for resource IDs.
-   Use ISO 8601 dates.
-   Use explicit currency codes.
-   Paginate list endpoints.
-   Validate upload type and size.
-   Return consistent error structures.
-   Add request IDs for traceability.
-   Use idempotency for retried analysis jobs.
-   Enforce access control on every resource.
-   Never expose private file storage paths.

------------------------------------------------------------------------

# 15. Synthetic data ecosystem

## 15.1 Purpose

The hackathon uses a fictional Tunisian financial ecosystem.

The synthetic dataset must be coherent enough to test cross-document and
cross-sector reasoning.

It must not contain real customer information or copied personal
financial records.

## 15.2 Initial dataset

Suggested first benchmark:

  Profile group                      Count
  -------------------------------- -------
  Consistent legitimate profiles        50
  Document inconsistencies              15
  Temporal inconsistencies              15
  Cross-sector inconsistencies          15
  Mixed scenarios                        5
  Total                                100

These are development targets, not a representative sample of Tunisian
financial behavior.

## 15.3 Profile structure

Each synthetic profile may include:

-   Identity.
-   One or two employment records.
-   One or two bank accounts.
-   Six to twelve transactions.
-   Optional loan.
-   Optional vehicle.
-   Optional insurance policy.
-   Optional claim.
-   Three to six source documents.

## 15.4 Scenario library

  Scenario ID   Scenario
  ------------- ---------------------------------------
  S01           Fully consistent financial history
  S02           Salary does not reconcile
  S03           Salary predates employment
  S04           Conflicting employment information
  S05           Vehicle reference mismatch
  S06           Claim outside policy validity
  S07           Duplicate transaction pattern
  S08           Multiple independent inconsistencies
  S09           Missing or low-quality evidence
  S10           Legitimate unusual financial behavior
  S11           Ambiguous entity match
  S12           Cross-sector identity conflict

Include negative and ambiguous cases. The objective is not to make every
profile suspicious.

## 15.5 Ground truth

Store expected scenario labels and expected rule outcomes separately
from the production records.

The reasoning engine must not have access to ground-truth labels during
inference.

Use separate training, validation, and test splits for any learned
model. Avoid splitting individual documents from the same synthetic
identity across train and test because this can cause identity leakage.

## 15.6 Dataset generator

Suggested script:

`backend/app/scripts/generate_synthetic_data.py`

Responsibilities:

1.  Generate fictional identities.
2.  Generate employers and institutions.
3.  Generate employment records.
4.  Generate bank accounts and transactions.
5.  Generate loans.
6.  Generate vehicles and policies.
7.  Generate insurance claims.
8.  Generate source documents.
9.  Introduce controlled inconsistencies.
10. Write ground-truth labels separately.
11. Seed PostgreSQL.

The generator should support a fixed random seed so benchmark runs are
reproducible.

------------------------------------------------------------------------

# 16. Investigation reports

## 16.1 Report contents

Each investigation report should contain:

1.  MIRAGE report header.
2.  Investigation ID and creation date.
3.  Synthetic identity reference.
4.  Investigation scope.
5.  Executive summary.
6.  Risk index and its methodology.
7.  Findings grouped by category and severity.
8.  Evidence references.
9.  Relevant graph relationships.
10. Chronological event table.
11. Missing or uncertain information.
12. Recommended verification actions.
13. Human review status and notes.
14. Rule and model versions.

## 16.2 Report rules

-   Every factual finding must have evidence references.
-   Distinguish machine-generated findings from human conclusions.
-   Include uncertainty and missing information.
-   Never describe a risk index as a fraud probability unless it has
    been properly calibrated.
-   Preserve a copy or version of the report associated with the
    investigation state at generation time.

------------------------------------------------------------------------

# 17. Security, privacy, and governance

## 17.1 Authentication and authorization

Implement:

-   Secure password hashing.
-   JWT access tokens with appropriate expiry.
-   Refresh token handling.
-   Role-based access control.
-   Resource-level authorization.
-   Session invalidation where supported.

Roles:

-   Admin: user and system administration.
-   Investigator: create and review assigned investigations.
-   Reviewer: review findings and record decisions.

## 17.2 File security

-   Validate MIME type and file extension.
-   Enforce upload size limits.
-   Generate server-side storage names.
-   Store files outside public web directories.
-   Restrict access to authorized users.
-   Avoid serving uploaded files as trusted active content.
-   Scan files where suitable scanning infrastructure is available.
-   Do not expose filesystem paths in API responses.

## 17.3 Auditability

Log:

-   Authentication events.
-   Document uploads.
-   Field corrections.
-   Investigation creation.
-   Analysis execution.
-   Rule and model versions.
-   Finding review.
-   Report generation.
-   Access to sensitive investigation records.

Do not log passwords, tokens, or unnecessary personal financial details.

## 17.4 Synthetic data boundary

The hackathon demo uses fictional records only.

Before any real institutional pilot:

-   Obtain legal and institutional authorization.
-   Define a lawful processing basis.
-   Conduct privacy and security assessments.
-   Define retention and deletion rules.
-   Restrict access by role and purpose.
-   Review cross-institution data sharing.
-   Ensure model providers and infrastructure meet institutional
    requirements.

## 17.5 Human oversight

MIRAGE supports investigations. Final decisions remain with authorized
human professionals under their institution's policies and applicable
law.

------------------------------------------------------------------------

# 18. Testing and evaluation

## 18.1 Unit tests

Test:

-   Date normalization.
-   Currency and amount parsing.
-   Salary reconciliation.
-   Temporal constraints.
-   Policy validity.
-   Entity matching.
-   Graph construction.
-   Evidence linking.
-   Risk aggregation.
-   Finding deduplication.

## 18.2 Integration tests

Test:

-   Upload to extraction.
-   Extraction to normalized records.
-   Records to graph.
-   Graph and records to reasoning engine.
-   Findings to report.
-   Human review to audit log.

## 18.3 End-to-end tests

A complete test should:

1.  Load a synthetic profile.
2.  Upload or select its source documents.
3.  Run extraction.
4.  Build its graph.
5.  Run the investigation.
6.  Open a finding.
7.  Trace it to source evidence.
8.  Review the finding.
9.  Export the report.

## 18.4 Evaluation metrics

### Extraction

-   Field-level exact match.
-   Precision, recall, and F1 for extracted fields.
-   Document classification accuracy.
-   Missing-field rate.
-   Performance by language and document type.

### Reasoning

-   Rule-level precision and recall.
-   False positive rate.
-   False negative rate.
-   Finding evidence completeness.
-   Correct handling of unknown and missing fields.

### Risk prioritization

-   Precision at top K.
-   Recall at top K.
-   Calibration only if a probabilistic model is introduced and
    validated.

### System

-   Processing time.
-   API latency.
-   Graph rendering performance.
-   Failure rate.
-   Reproducibility.

## 18.5 Baseline experiment

Compare:

**Baseline:** isolated document extraction and individual document
checks.

**MIRAGE:** document extraction plus identity graph, timeline, and
cross-sector reasoning.

Measure whether MIRAGE discovers additional correctly labeled
inconsistencies while controlling false positives.

Do not claim that MIRAGE is more accurate until the benchmark
demonstrates it.

------------------------------------------------------------------------

# 19. Technology stack

  Layer              Technology               Purpose
  ------------------ ------------------------ ----------------------------------------
  Frontend           Next.js                  Web application
  Language           TypeScript               Frontend type safety
  Styling            Tailwind CSS             Design system
  Components         shadcn/ui                Reusable UI
  Graph UI           React Flow               Interactive investigation graph
  Graph layout       Dagre or ELK             Initial node positioning
  Charts             Recharts                 Analytics
  API                FastAPI                  Backend REST API
  Validation         Pydantic                 Request and response validation
  ORM                SQLAlchemy               Database access
  Migrations         Alembic                  Database schema evolution
  Database           PostgreSQL               Canonical structured data
  Graph analysis     NetworkX                 Identity graph and path analysis
  OCR                PaddleOCR or Tesseract   Text extraction
  ML baseline        scikit-learn             Classification and anomaly experiments
  Data processing    Pandas                   Dataset generation and evaluation
  Testing            Pytest                   Backend tests
  Frontend testing   Playwright               End-to-end UI tests
  Deployment         Docker Compose           Local multi-service setup
  Reports            ReportLab                PDF generation

Use only dependencies that are necessary for the current implementation.
Pin versions in dependency files and document model artifacts and
licenses.

------------------------------------------------------------------------

# 20. Repository structure

Suggested monorepo:

``` text
mirage/
│
├── frontend/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   ├── dashboard/
│   │   │   ├── page.tsx
│   │   │   ├── investigations/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [id]/
│   │   │   │       └── page.tsx
│   │   │   ├── identities/
│   │   │   ├── documents/
│   │   │   ├── graph/
│   │   │   └── analytics/
│   │   ├── upload/
│   │   ├── layout.tsx
│   │   └── globals.css
│   │
│   ├── components/
│   │   ├── dashboard/
│   │   ├── documents/
│   │   ├── graph/
│   │   │   ├── IdentityGraph.tsx
│   │   │   ├── InvestigationGraph.tsx
│   │   │   ├── GraphNode.tsx
│   │   │   ├── GraphEdge.tsx
│   │   │   ├── GraphToolbar.tsx
│   │   │   ├── GraphFilters.tsx
│   │   │   ├── GraphLegend.tsx
│   │   │   └── EvidenceDrawer.tsx
│   │   ├── timeline/
│   │   ├── investigation/
│   │   ├── findings/
│   │   ├── reports/
│   │   └── ui/
│   │
│   ├── hooks/
│   ├── lib/
│   │   ├── api.ts
│   │   ├── query-client.ts
│   │   └── utils.ts
│   ├── types/
│   ├── public/
│   ├── tests/
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── security.py
│   │   │   ├── logging.py
│   │   │   └── exceptions.py
│   │   │
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── auth.py
│   │   │       ├── documents.py
│   │   │       ├── identities.py
│   │   │       ├── investigations.py
│   │   │       ├── graph.py
│   │   │       ├── findings.py
│   │   │       ├── analytics.py
│   │   │       └── reports.py
│   │   │
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   ├── institution.py
│   │   │   ├── identity.py
│   │   │   ├── employer.py
│   │   │   ├── document.py
│   │   │   ├── extracted_field.py
│   │   │   ├── employment.py
│   │   │   ├── bank_account.py
│   │   │   ├── transaction.py
│   │   │   ├── loan.py
│   │   │   ├── vehicle.py
│   │   │   ├── policy.py
│   │   │   ├── claim.py
│   │   │   ├── investigation.py
│   │   │   ├── finding.py
│   │   │   ├── evidence_link.py
│   │   │   ├── review_decision.py
│   │   │   └── audit_log.py
│   │   │
│   │   ├── schemas/
│   │   ├── repositories/
│   │   ├── services/
│   │   ├── db/
│   │   │   ├── base.py
│   │   │   └── session.py
│   │   │
│   │   ├── intelligence/
│   │   │   ├── extraction/
│   │   │   │   ├── classifier.py
│   │   │   │   ├── ocr.py
│   │   │   │   ├── field_extractor.py
│   │   │   │   ├── normalizer.py
│   │   │   │   └── validators.py
│   │   │   ├── entity_resolution/
│   │   │   │   ├── matcher.py
│   │   │   │   └── features.py
│   │   │   ├── graph/
│   │   │   │   ├── builder.py
│   │   │   │   ├── analyzer.py
│   │   │   │   ├── paths.py
│   │   │   │   └── subgraph.py
│   │   │   ├── timeline/
│   │   │   │   └── builder.py
│   │   │   ├── reasoning/
│   │   │   │   ├── engine.py
│   │   │   │   ├── financial.py
│   │   │   │   ├── temporal.py
│   │   │   │   ├── cross_sector.py
│   │   │   │   ├── graph_rules.py
│   │   │   │   ├── rule_registry.py
│   │   │   │   └── deduplication.py
│   │   │   ├── models/
│   │   │   │   ├── anomaly_detector.py
│   │   │   │   └── model_registry.py
│   │   │   ├── scoring/
│   │   │   │   └── aggregator.py
│   │   │   └── explanation/
│   │   │       ├── templates.py
│   │   │       └── llm_explainer.py
│   │   │
│   │   ├── reports/
│   │   │   └── pdf_generator.py
│   │   └── tests/
│   │       ├── unit/
│   │       ├── integration/
│   │       └── e2e/
│   │
│   ├── alembic/
│   ├── scripts/
│   │   ├── generate_synthetic_data.py
│   │   ├── seed_database.py
│   │   └── run_benchmark.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── data/
│   ├── synthetic/
│   │   ├── legitimate/
│   │   ├── suspicious/
│   │   ├── cross_sector/
│   │   └── documents/
│   ├── ground_truth/
│   └── templates/
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── GRAPH_EXPERIENCE.md
│   ├── AI_MODELS.md
│   ├── SECURITY.md
│   └── DEMO_SCENARIO.md
│
├── docker-compose.yml
├── .env.example
├── .gitignore
├── README.md
└── LICENSE
```

------------------------------------------------------------------------

# 21. Local development and deployment

## 21.1 Prerequisites

-   Git.
-   Node.js LTS.
-   Python 3.12+ or the version pinned by the project.
-   Docker and Docker Compose.
-   PostgreSQL if running outside Docker.

## 21.2 Environment variables

Create `.env` from `.env.example`.

Example:

``` env
APP_ENV=development
APP_NAME=MIRAGE
API_V1_PREFIX=/api/v1

DATABASE_URL=postgresql+psycopg://mirage:mirage_dev@db:5432/mirage

JWT_SECRET_KEY=replace_with_a_long_random_secret
ACCESS_TOKEN_EXPIRE_MINUTES=30

UPLOAD_DIR=/app/storage/uploads
MAX_UPLOAD_SIZE_MB=15

FRONTEND_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1

OCR_ENGINE=paddleocr
LLM_ENABLED=false
```

Never commit real secrets. `.env.example` contains placeholders only.

## 21.3 Docker Compose services

Initial services:

-   `frontend`
-   `backend`
-   `db`

Optional future services:

-   `redis`
-   `worker`

Use persistent volumes for PostgreSQL and local document storage. Keep
development and production secrets separate.

## 21.4 Backend setup

``` bash
cd backend

python -m venv .venv

# Windows
.venv\Scripts\activate

# Linux/macOS
source .venv/bin/activate

pip install -r requirements.txt

alembic upgrade head

uvicorn app.main:app --reload --port 8000
```

FastAPI documentation should be available at:

`http://localhost:8000/docs`

## 21.5 Frontend setup

``` bash
cd frontend

npm install
npm run dev
```

Frontend:

`http://localhost:3000`

## 21.6 Database migrations

``` bash
alembic revision --autogenerate -m "initial schema"
alembic upgrade head
```

Review generated migrations before applying them. Never assume
autogenerated migrations are correct without inspection.

------------------------------------------------------------------------

# 22. 48-hour hackathon roadmap

The following is a suggested execution plan, not a guarantee that every
optional component can be completed in 48 hours.

  -----------------------------------------------------------------------
  Time                    Priority                Deliverable
  ----------------------- ----------------------- -----------------------
  0--3 h                  Foundation              Monorepo, Next.js,
                                                  FastAPI, PostgreSQL,
                                                  Docker

  3--8 h                  Data                    Synthetic generator, 10
                                                  initial connected
                                                  profiles, ground truth

  8--16 h                 Intelligence            Normalization, graph
                                                  builder, temporal and
                                                  cross-sector rules

  16--23 h                Backend                 APIs, findings,
                                                  evidence links, score
                                                  aggregation

  23--32 h                Frontend                Dashboard,
                                                  investigation room,
                                                  graph, timeline

  32--39 h                Integration             Full workflow,
                                                  extraction tests,
                                                  benchmark, bug fixes

  39--44 h                Demo                    Cross-sector scenario,
                                                  report, backup data

  44--48 h                Presentation            Pitch, architecture
                                                  explanation, metrics,
                                                  final rehearsal
  -----------------------------------------------------------------------

## 22.1 Recommended team split

For a four-person team:

  -----------------------------------------------------------------------
  Role                                Ownership
  ----------------------------------- -----------------------------------
  Backend engineer                    FastAPI, PostgreSQL, APIs,
                                      migrations

  AI/intelligence engineer            OCR, extraction, graph, rules,
                                      evaluation

  Frontend engineer                   Next.js, dashboard, graph
                                      interactions, timeline

  Integration/product engineer        Synthetic dataset, testing, report,
                                      demo, pitch
  -----------------------------------------------------------------------

All developers must agree on API contracts and shared data schemas
before parallel implementation.

## 22.2 Recommended build order

1.  Database and synthetic records.
2.  Financial Identity Graph.
3.  Temporal and cross-sector reasoning.
4.  Evidence provenance.
5.  Investigation APIs.
6.  Interactive graph and timeline.
7.  Document upload and OCR.
8.  Report generation.
9.  Benchmark and demo polish.

The graph and reasoning engine are the central differentiators. Do not
spend the first half of the hackathon polishing dashboard animations.

------------------------------------------------------------------------

# 23. Definition of done

The MVP is ready for demonstration when:

-   [ ] Next.js frontend runs.
-   [ ] FastAPI backend runs.
-   [ ] PostgreSQL migrations apply successfully.
-   [ ] Synthetic data generator creates reproducible profiles.
-   [ ] Documents can be uploaded or loaded from the synthetic case
    library.
-   [ ] OCR and extraction return structured fields.
-   [ ] Extracted fields retain source provenance.
-   [ ] Records are connected to a synthetic identity.
-   [ ] Financial Identity Graph is generated.
-   [ ] Investigation Graph is generated from relevant findings and
    evidence.
-   [ ] Timeline is reconstructed.
-   [ ] Temporal rules detect known test contradictions.
-   [ ] Cross-sector rules connect banking and insurance records.
-   [ ] Findings contain supporting evidence references.
-   [ ] Risk index methodology is visible.
-   [ ] Investigator can inspect nodes, edges, and evidence.
-   [ ] Selecting a finding highlights its graph evidence and timeline
    events.
-   [ ] Investigator can record a review decision.
-   [ ] Investigation report can be exported.
-   [ ] Baseline comparison is completed.
-   [ ] Full demo works from beginning to end.
-   [ ] Demo backup is available.

------------------------------------------------------------------------

# 24. Limitations and future roadmap

## Phase 1 --- Hackathon MVP

-   Synthetic Tunisian financial ecosystem.
-   Document extraction pipeline.
-   Identity graph.
-   Temporal and cross-sector rules.
-   Evidence-backed investigation.
-   Interactive graph and report.

## Phase 2 --- Improved intelligence

-   Better French and Arabic document extraction.
-   More document types.
-   Evaluated entity-resolution model.
-   Anomaly detection with stronger test coverage.
-   Rule calibration and false-positive reduction.
-   More complete audit and reviewer workflows.

## Phase 3 --- Institutional pilot

-   Authorized data integrations.
-   Institution-specific validation.
-   Security and privacy assessments.
-   Role and access governance.
-   Operational monitoring.
-   Human investigator feedback loops.

## Phase 4 --- Advanced graph intelligence

-   Temporal graph analytics.
-   Graph embeddings.
-   Link prediction.
-   Advanced anomaly detection.
-   Privacy-preserving cross-institution collaboration, subject to legal
    and technical feasibility.

Federated learning or shared intelligence is a future research
direction, not a feature claimed by the hackathon MVP.

------------------------------------------------------------------------

# 25. Product positioning

## 25.1 Core differentiator

Most basic document automation workflows focus on extracting or
validating one document at a time.

MIRAGE focuses on the connections between evidence:

-   Between a payslip and bank transactions.
-   Between employment records and salary chronology.
-   Between a loan and a financed vehicle.
-   Between a vehicle and an insurance policy.
-   Between an incident and a claim.
-   Between a finding and the source evidence that supports it.

The value is not simply displaying more information. It is
reconstructing a coherent financial story and exposing inconsistencies
that require human verification.

## 25.2 Demonstration narrative

A strong demo should use one fictional customer whose individual
documents appear plausible.

The demonstration:

1.  Introduce the fictional customer and the cross-sector case.
2.  Upload or load a payslip, bank statement, loan record, vehicle
    record, insurance policy, and claim.
3.  Show the extracted fields and their source locations.
4.  Open the Financial Identity Graph.
5.  Select the person and explore the bank, employer, loan, vehicle, and
    policy relationships.
6.  Open the timeline and show the chronological events.
7.  Run the investigation.
8.  Open a finding and show the exact evidence that triggered it.
9.  Switch to the Investigation Graph and highlight the relevant path.
10. Show the baseline comparison.
11. Export the investigation report.
12. Explain that the system recommends verification rather than making
    an automatic accusation.

## 25.3 Suggested pitch

> Financial fraud does not always hide inside a single document.
> Sometimes, it hides between documents, financial events, and
> institutional records.
>
> Today, financial information is often reviewed in separate workflows.
> MIRAGE reconstructs the financial identity behind those records,
> connects banking and insurance evidence, reasons over timelines, and
> identifies inconsistencies that deserve investigation.
>
> But MIRAGE does not simply produce a risk score. It shows
> investigators the relationships, the source evidence, the reasoning,
> and the uncertainty behind every finding.
>
> MIRAGE: See beyond documents. Discover the hidden truth.

------------------------------------------------------------------------

## Final engineering principle

**MIRAGE must be able to explain every important finding by tracing it
back to the exact records, fields, relationships, and dates that
produced it.**

The graph is not decoration. The AI is not a black box. The risk index
is not a verdict.

The product is an evidence-centered financial investigation platform.

------------------------------------------------------------------------

*Project status: Hackathon MVP specification. Features described as
future, optional, or planned must not be represented as already
implemented.*
