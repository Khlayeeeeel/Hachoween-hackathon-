# MIRAGE frontend integration documentation

This file is the implementation contract for a frontend developer or coding agent integrating with the MIRAGE backend. Read it before changing the frontend. It describes the routes and behavior that exist in the current branch; do not invent fields or merge the two model families described below.

## 1. What the backend contains

MIRAGE currently exposes two separate modeling contexts:

1. **Cross-sector banking/insurance models**
   - Persisted XGBoost fraud classifier.
   - Persisted Isolation Forest anomaly detector.
   - Uses the structured `TransactionInput` schema documented below.
   - The insurance ZIP/OCR workflow extracts this schema and calls both models.
   - Training data is synthetic. This workflow is suitable for a hackathon demonstration and research UI, not an automatic insurance decision.

2. **ULB real-data benchmark models**
   - Uses the anonymized ULB credit-card dataset with `Time`, `Amount`, and `V1`-`V28`.
   - Has its own XGBoost and optimized Isolation Forest artifacts.
   - Exists to demonstrate evaluation on real historical card transactions.
   - It is not an insurance model and must not receive insurance dossier fields.

The frontend must keep these contexts visually and technically separate. Do not display ULB metrics as the accuracy of the synthetic insurance model.

## 2. Repository map

```text
backend/
  app/
    api/routes/                 FastAPI endpoints
    api/schemas/transaction.py Exact structured input contract
    services/                   Artifact inference and dossier OCR orchestration
    models/                     Training, evaluation, and persisted-model prediction
  artifacts/                   Trusted local model artifacts and generated reports
  datasets/
    demo_insurance_dossiers/    Four generated sample folders
    demo_insurance_dossiers.zip Combined upload-ready example
  docs/
    INSURANCE_OCR.md            OCR-specific behavior and limitations
    REAL_DATA_BENCHMARK.md      ULB methodology and results
  frontend/                     Existing reference HTML/CSS/JavaScript implementation
  requirements.txt             Core backend dependencies
  requirements-ocr.txt         Core dependencies plus local OCR/PDF support
  scripts/
    create_insurance_demo_dossiers.py
    analyze_insurance_dossier.py
```

## 3. Run the backend

From `backend/`:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements-ocr.txt
python -m scripts.generate_data
python -m scripts.train_anomaly
python -m scripts.train_fraud
python -m scripts.create_insurance_demo_dossiers
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Useful URLs:

```text
API base:       http://127.0.0.1:8000/api/v1
OpenAPI:        http://127.0.0.1:8000/docs
OpenAPI JSON:   http://127.0.0.1:8000/openapi.json
Reference UI:   http://127.0.0.1:8000/demo/
```

The application loads trusted model artifacts once during startup. A missing artifact produces a `503`, not a fake prediction.

### CORS

The default allowed frontend origin is `http://localhost:3000`. For Vite or another port, configure the backend before starting it:

```powershell
$env:MIRAGE_CORS_ORIGINS="http://localhost:3000,http://localhost:5173"
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Environment variables use the `MIRAGE_` prefix. Important settings:

```text
MIRAGE_CORS_ORIGINS
MIRAGE_MAX_BATCH_SIZE                 default 1000
MIRAGE_MAX_DOSSIER_UPLOAD_BYTES       default 52428800 (50 MB)
MIRAGE_ARTIFACT_DIR
MIRAGE_ULB_DATASET_PATH
MIRAGE_ULB_ARTIFACT_DIR
```

## 4. API route summary

All JSON routes use the `/api/v1` prefix.

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Backend/model availability |
| POST | `/prediction/fraud` | One structured XGBoost prediction |
| POST | `/prediction/fraud/batch` | Batch XGBoost predictions |
| GET | `/prediction/model-info` | XGBoost metadata, thresholds, metrics |
| POST | `/anomaly/predict` | One structured Isolation Forest score |
| POST | `/anomaly/predict/batch` | Batch anomaly scores |
| GET | `/anomaly/model-info` | Isolation Forest metadata and threshold |
| GET | `/models/metrics` | Synthetic held-out metrics for both cross-sector models |
| GET | `/insurance/ocr-status` | OCR installation status and supported extensions |
| GET | `/insurance/demo-archive` | Download the generated four-dossier ZIP |
| POST | `/insurance/analyze-zip` | Upload raw ZIP bytes; OCR, validate, and score dossiers |
| GET | `/benchmark/ulb/info` | ULB dataset/model methodology and metrics |
| GET | `/benchmark/ulb/samples` | Sample rows from the chronological ULB test partition |
| GET | `/benchmark/ulb/predict/{row_index}` | Score one ULB test row with both benchmark artifacts |
| POST | `/data/generate` | Generate synthetic cross-sector data |
| GET | `/data/statistics` | Statistics for the generated dataset |

## 5. Health check

Call this before enabling prediction controls:

```http
GET /api/v1/health
```

Example:

```json
{
  "status": "ok",
  "models": {
    "anomaly": true,
    "fraud": true,
    "ulb_benchmark": true,
    "insurance_dossier_ocr": true
  }
}
```

`status` only becomes `ok` when the core anomaly and fraud artifacts are loaded. The frontend should inspect individual booleans before showing ULB or insurance-specific controls.

## 6. Insurance dossier ZIP integration

### 6.1 ZIP structure

Every top-level folder is treated as one claim dossier:

```text
claims.zip
  claim_001/
    claim_scan.pdf
    invoice.png
    context.json
  claim_002/
    claim_form.jpg
    history.csv
```

Files placed directly at ZIP root are grouped as one dossier named `uploaded_dossier`.

Supported extensions:

```text
.pdf .png .jpg .jpeg .json .csv .txt
```

Processing behavior:

- Digital PDFs use embedded text extraction.
- Image-only PDF pages are rendered and processed with RapidOCR.
- Images use RapidOCR directly.
- JSON root must be an object. If it is a list, only the first object is used.
- CSV must have a header and at least one row. Only the first row is used.
- Text from all documents in one dossier is combined before field parsing.
- Avoid contradictory duplicate model fields across documents. The first recognized value wins.
- Missing required fields return `INVALID`; the backend never invents values to force a prediction.

Safety limits:

```text
Maximum ZIP entries:          50
Maximum expanded ZIP size:    50 MB
Maximum individual file:      12 MB
Maximum PDF pages:            20
Encrypted ZIP entries:        rejected
Path traversal entries:       rejected
Unsupported extensions:       ignored
```

### 6.2 Upload request

This endpoint intentionally does **not** use multipart form data. Send the ZIP file itself as the HTTP body:

```http
POST /api/v1/insurance/analyze-zip
Content-Type: application/zip

<raw ZIP bytes>
```

Correct browser implementation:

```ts
async function analyzeInsuranceZip(file: File): Promise<InsuranceFolderReport> {
  const response = await fetch(`${API_BASE}/insurance/analyze-zip`, {
    method: "POST",
    headers: { "Content-Type": "application/zip" },
    body: file,
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.detail ?? `Analysis failed (${response.status})`);
  }
  return payload as InsuranceFolderReport;
}
```

Do not wrap the file in `FormData`; the endpoint expects raw ZIP bytes.

### 6.3 TypeScript response contract

```ts
type FolderVerdict = "CLEAN" | "SUSPICIOUS" | "HIGH_RISK" | "INVALID";
type DossierStatus = "SCORED" | "INVALID";

interface FraudPrediction {
  transaction_id: string;
  predicted_class: 0 | 1;
  fraud_probability: number; // uncalibrated model score in [0, 1]
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  model: "xgboost";
  model_version: string;
}

interface AnomalyPrediction {
  transaction_id: string;
  anomaly_score: number; // normalized anomaly score in [0, 1], not fraud probability
  is_anomalous: boolean;
  model: "isolation_forest";
  model_version: string;
  sector: string;
  amount: number;
}

interface InsuranceClaim {
  transaction_id: string;
  sector: "insurance";
  transaction_type: "insurance_claim";
  amount: number;
  currency: "TND" | "EUR" | "USD";
  account_age_days: number;
  customer_age_days: number;
  previous_transaction_count: number;
  average_transaction_amount: number;
  transaction_frequency_24h: number;
  transaction_velocity_1h: number;
  recipient_is_new: boolean;
  is_weekend: boolean;
  hour_of_day: number;
  claim_amount: number;
  claim_history_count: number;
}

interface ExtractedDocument {
  name: string;
  method: "rapidocr" | "pdf_text" | "pdf_text_and_ocr" | "json" | "csv" | "text";
  characters: number;
  ocr_confidence: number | null; // null means OCR was not used
}

interface ScoredDossier {
  dossier: string;
  status: "SCORED";
  verdict: "CLEAN" | "SUSPICIOUS" | "HIGH_RISK";
  claim: InsuranceClaim;
  xgboost: FraudPrediction;
  isolation_forest: AnomalyPrediction;
  risk_indicators: string[];
  documents: ExtractedDocument[];
  disclaimer: string;
}

interface InvalidDossier {
  dossier: string;
  status: "INVALID";
  missing_fields: string[];
  documents: ExtractedDocument[];
}

type InsuranceDossierResult = ScoredDossier | InvalidDossier;

interface InsuranceFolderReport {
  folder_verdict: FolderVerdict;
  dossier_count: number;
  counts: {
    CLEAN: number;
    SUSPICIOUS: number;
    HIGH_RISK: number;
    INVALID: number;
  };
  dossiers: InsuranceDossierResult[];
}
```

Always narrow the union using `status` before reading `verdict`, `claim`, or model results:

```ts
for (const dossier of report.dossiers) {
  if (dossier.status === "INVALID") {
    renderMissingFields(dossier.missing_fields);
    continue;
  }
  renderScoredDossier(dossier);
}
```

### 6.4 Verdict logic

Per dossier:

```text
XGBoost predicts fraud AND Isolation Forest is anomalous -> HIGH_RISK
only one model flags the claim                            -> SUSPICIOUS
neither model flags the claim                            -> CLEAN
required extracted fields missing                        -> INVALID
```

Folder aggregation:

```text
any HIGH_RISK dossier                         -> HIGH_RISK
otherwise any SUSPICIOUS dossier              -> SUSPICIOUS
otherwise at least one scored clean dossier   -> CLEAN
all dossiers invalid                          -> INVALID
```

Always show `counts.INVALID` even when the aggregate folder verdict is based on scored dossiers.

### 6.5 Score semantics

- `fraud_probability` is the historical API field name, but it is an **uncalibrated XGBoost score**, not a financial probability.
- Current XGBoost class threshold: `0.5`.
- Current risk-display thresholds: medium `0.3`, high `0.6`, critical `0.8`.
- `anomaly_score` is a normalized Isolation Forest unusualness score, not a fraud probability.
- Current synthetic-model anomaly threshold is stored in model metadata and is approximately `0.97129`; the frontend must use `is_anomalous` rather than hard-coding this number.
- `ocr_confidence` estimates OCR recognition confidence only. It does not measure fraud accuracy.
- `risk_indicators` describe observable inputs and model threshold crossings. They are not causal explanations or SHAP values.

### 6.6 OCR field labels

The current parser accepts spaces, underscores, or hyphens between label words. It recognizes:

| Model field | Document labels |
|---|---|
| transaction ID | `CLAIM ID`, `TRANSACTION ID`, `DOSSIER ID` |
| claim amount | `CLAIM AMOUNT`, `AMOUNT CLAIMED`, `REQUESTED AMOUNT` |
| currency | `CURRENCY` |
| policy age | `POLICY AGE DAYS`, `ACCOUNT AGE DAYS` |
| customer history | `CUSTOMER TENURE DAYS`, `CUSTOMER AGE DAYS` |
| previous activity | `PREVIOUS EVENT COUNT`, `PREVIOUS TRANSACTION COUNT` |
| historical average | `AVERAGE CLAIM AMOUNT`, `AVERAGE TRANSACTION AMOUNT` |
| 24-hour activity | `CLAIMS LAST 24H`, `TRANSACTION FREQUENCY 24H` |
| 1-hour activity | `CLAIMS LAST 1H`, `TRANSACTION VELOCITY 1H` |
| provider novelty | `NEW PROVIDER`, `PROVIDER IS NEW`, `RECIPIENT IS NEW` |
| weekend | `WEEKEND CLAIM`, `IS WEEKEND` |
| hour | `SUBMISSION HOUR`, `HOUR OF DAY` |
| claims history | `PREVIOUS CLAIMS`, `CLAIM HISTORY COUNT` |

The generated demo forms use English labels. French or Arabic insurer forms require backend alias mapping and OCR language testing before they can be presented as supported.

### 6.7 Recommended UI states

Implement these explicit states instead of one generic loading boolean:

```ts
type UploadState =
  | { kind: "idle" }
  | { kind: "selected"; file: File }
  | { kind: "processing"; fileName: string }
  | { kind: "success"; report: InsuranceFolderReport }
  | { kind: "error"; message: string };
```

Recommended screen:

1. ZIP file selector and supported-format note.
2. Processing state saying OCR initialization may make the first request slower.
3. Folder summary: overall verdict and four counts.
4. One card/row per dossier.
5. For scored dossiers: amount, XGBoost score, anomaly score, OCR confidence, document methods, and indicators.
6. For invalid dossiers: missing fields and document methods; no fake score.
7. Permanent synthetic-model/human-review disclaimer.

Never color `SUSPICIOUS` as proven fraud. Suggested semantics:

```text
CLEAN       green   neither model crossed its threshold
SUSPICIOUS  amber   one model crossed its threshold; review
HIGH_RISK   red     both models crossed thresholds; priority review
INVALID     gray    incomplete extraction; cannot score
```

## 7. Structured single and batch predictions

The insurance OCR route ultimately constructs this same input schema. A frontend may call the structured routes directly when it already has clean fields.

### 7.1 `TransactionInput`

```ts
interface TransactionInput {
  transaction_id: string;                  // 1-100 characters
  sector: "banking" | "insurance";
  transaction_type: "salary" | "purchase" | "transfer" | "recurring_payment" | "insurance_claim";
  amount: number;                          // 0..1,000,000,000
  currency: "TND" | "EUR" | "USD";
  account_age_days: number;                // integer 0..100,000
  customer_age_days: number;               // integer 0..100,000
  previous_transaction_count: number;      // integer >= 0
  average_transaction_amount: number;      // >= 0
  transaction_frequency_24h: number;       // integer 0..100,000
  transaction_velocity_1h: number;         // integer 0..100,000
  recipient_is_new: boolean;
  is_weekend: boolean;
  hour_of_day: number;                     // integer 0..23
  claim_amount?: number | null;
  claim_history_count: number;             // integer >= 0
}
```

Validation rules:

- Extra properties are rejected.
- Insurance requires `transaction_type="insurance_claim"` and non-null `claim_amount`.
- Banking forbids `insurance_claim` and forbids non-null `claim_amount`.
- Send JSON booleans (`true`/`false`), not strings.

Insurance example:

```json
{
  "transaction_id": "CLM-2026-001",
  "sector": "insurance",
  "transaction_type": "insurance_claim",
  "amount": 12500,
  "currency": "TND",
  "account_age_days": 800,
  "customer_age_days": 1400,
  "previous_transaction_count": 25,
  "average_transaction_amount": 1500,
  "transaction_frequency_24h": 3,
  "transaction_velocity_1h": 1,
  "recipient_is_new": true,
  "is_weekend": false,
  "hour_of_day": 14,
  "claim_amount": 12500,
  "claim_history_count": 4
}
```

### 7.2 XGBoost

```http
POST /api/v1/prediction/fraud
Content-Type: application/json
```

Response:

```json
{
  "transaction_id": "CLM-2026-001",
  "predicted_class": 1,
  "fraud_probability": 0.93,
  "risk_level": "CRITICAL",
  "model": "xgboost",
  "model_version": "1.0.0"
}
```

### 7.3 Isolation Forest

```http
POST /api/v1/anomaly/predict
Content-Type: application/json
```

Response:

```json
{
  "transaction_id": "CLM-2026-001",
  "anomaly_score": 0.98,
  "is_anomalous": true,
  "model": "isolation_forest",
  "model_version": "1.0.0",
  "sector": "insurance",
  "amount": 12500
}
```

### 7.4 Batch

Use the same wrapper for both batch endpoints:

```json
{
  "transactions": [
    { "...": "TransactionInput 1" },
    { "...": "TransactionInput 2" }
  ]
}
```

Routes:

```text
POST /api/v1/prediction/fraud/batch
POST /api/v1/anomaly/predict/batch
```

The default maximum is 1000 transactions. An oversized batch returns `413`.

## 8. ULB benchmark integration

Use these endpoints only for the real-data benchmark screen.

### Information and metrics

```http
GET /api/v1/benchmark/ulb/info
```

This response contains dataset partitions, held-out metrics, thresholds, workflow text, limitations, XGBoost feature importance, and optimized Isolation Forest configuration.

### Samples

```http
GET /api/v1/benchmark/ulb/samples?class_filter=all&limit=20
GET /api/v1/benchmark/ulb/samples?class_filter=fraud&limit=20
GET /api/v1/benchmark/ulb/samples?class_filter=normal&limit=20
```

`class_filter` must be `all`, `fraud`, or `normal`. `limit` must be 1-100.

### Score one benchmark row

```http
GET /api/v1/benchmark/ulb/predict/{row_index}
```

The route only accepts indexes from the chronological test partition. The response includes ground truth because this is an evaluation console; the label is revealed after scoring and never passed as an input.

## 9. Error contract

Common status codes:

| Status | Meaning | Frontend behavior |
|---:|---|---|
| 200/201 | Success | Render payload |
| 404 | Demo archive or ULB row missing | Show non-destructive not-found message |
| 413 | ZIP or batch exceeds configured limit | Ask user to reduce upload/batch |
| 422 | JSON validation, ZIP validation, OCR parsing, or missing file body | Show `detail`; keep file selected for correction |
| 500 | Unexpected server error | Show generic retry message; do not expose stack traces |
| 503 | Required model artifact unavailable | Disable relevant controls and show training/setup instruction |

Validation errors may use either FastAPI's `detail` or the application's structured `error/details` shape. Use a tolerant helper:

```ts
function apiErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === "object") {
    const value = payload as Record<string, unknown>;
    if (typeof value.detail === "string") return value.detail;
    if (typeof value.error === "string") return value.error;
  }
  return `Request failed (${status})`;
}
```

## 10. Security and privacy requirements

The current backend has no authentication or authorization layer. Therefore:

- Bind to `127.0.0.1` for local hackathon use.
- Do not expose the service publicly without authentication, TLS, rate limits, audit logs, and storage/retention controls.
- Do not log OCR text or personal claim content in the frontend console.
- Do not persist uploaded ZIPs in browser storage.
- The current backend processes ZIP bytes in memory and returns extracted structured fields; it does not intentionally save uploaded dossiers.
- Escape all dossier names and backend strings before inserting them into HTML. Prefer framework text rendering over `innerHTML`.
- Never load untrusted model artifacts. Joblib artifacts are executable Python serialization and must remain part of the trusted training workflow.

## 11. Model limitations that must remain visible

The frontend must not hide or weaken these statements:

- Insurance model training data is synthetic.
- High synthetic metrics do not establish insurer-level real-world accuracy.
- XGBoost's `fraud_probability` is uncalibrated.
- Isolation Forest scores unusualness, not fraud probability.
- A dossier verdict is a review priority, not proof of fraud.
- No claim should be automatically rejected based on this system.
- OCR confidence is not fraud confidence.
- Real deployment requires authorized and anonymized insurer data, schema mapping, chronological evaluation, probability calibration, drift monitoring, and human review.

## 12. Frontend acceptance checklist

Before merging the frontend integration, verify all items:

- [ ] API base URL is configurable and does not end in a duplicated `/api/v1`.
- [ ] Health endpoint is checked on application startup.
- [ ] Insurance controls are disabled when `insurance_dossier_ocr` is false.
- [ ] ZIP is sent as the raw body, not `FormData`.
- [ ] Upload loading state remains visible during the OCR cold start.
- [ ] `INVALID` dossiers render missing fields and no model score.
- [ ] `ocr_confidence: null` renders as digital extraction, not 0%.
- [ ] XGBoost and anomaly scores are labeled with different semantics.
- [ ] Folder and dossier verdicts use the exact backend enum values.
- [ ] Synthetic/human-review disclaimer is permanently visible.
- [ ] Backend strings are escaped before any HTML insertion.
- [ ] HTTP 413, 422, 500, and 503 have useful states.
- [ ] Download-demo action uses `/api/v1/insurance/demo-archive`.
- [ ] ULB benchmark UI never calls the insurance models and vice versa.
- [ ] Responsive layout is tested with long dossier names and many indicators.
- [ ] No uploaded document content is written to browser logs or local storage.

## 13. Verification commands

From `backend/`:

```powershell
python -m scripts.create_insurance_demo_dossiers
python -m scripts.analyze_insurance_dossier datasets/demo_insurance_dossiers.zip --output artifacts/insurance_demo_results.json
ruff check app tests scripts
mypy app
pytest -q
```

The verified four-dossier demo currently produces:

```text
01_clean_claim         CLEAN
02_high_amount_claim   HIGH_RISK
03_repeated_claims     SUSPICIOUS
04_new_provider_claim  HIGH_RISK

Folder verdict: HIGH_RISK
Counts: 1 clean, 1 suspicious, 2 high risk, 0 invalid
```

These are deterministic synthetic demonstration cases. They test the OCR-to-feature-to-model wiring; they are not a real insurance accuracy measurement.

