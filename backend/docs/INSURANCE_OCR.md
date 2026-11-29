# Insurance dossier OCR

MIRAGE can analyse a ZIP containing one or more insurance claim folders. Each top-level folder is treated as one claim dossier. Supported files are scanned or digital PDF, PNG/JPG, JSON, CSV, and TXT.

## Pipeline

1. Validate the ZIP structure, file count, expanded size, extensions, encryption, and traversal paths.
2. Extract embedded text from digital PDFs.
3. Render image-only PDF pages and process images with RapidOCR using ONNX Runtime.
4. Reconstruct OCR rows from bounding-box coordinates and parse the strict insurance feature contract.
5. Validate values with the same Pydantic schema used by the prediction API.
6. Score the claim with the persisted XGBoost and Isolation Forest artifacts.
7. Return `CLEAN`, `SUSPICIOUS`, `HIGH_RISK`, or `INVALID`, plus scores, document methods, OCR confidence, and observable risk indicators.

The risk indicators are rule-based descriptions of extracted inputs and threshold crossings. They are not SHAP values or causal explanations.

## Install

```powershell
python -m pip install -r requirements-ocr.txt
```

RapidOCR bundles its compact OCR models. ONNX Runtime performs local CPU inference; no document is sent to an external OCR service.

## Expected fields

The parser accepts underscores, spaces, or hyphens in labels and supports these document labels:

| Required model field | Accepted document label examples |
|---|---|
| transaction ID | `CLAIM ID`, `TRANSACTION ID`, `DOSSIER ID` |
| claim amount | `CLAIM AMOUNT`, `AMOUNT CLAIMED` |
| currency | `CURRENCY` (`TND`, `EUR`, or `USD`) |
| account age | `POLICY AGE DAYS`, `ACCOUNT AGE DAYS` |
| customer age | `CUSTOMER TENURE DAYS`, `CUSTOMER AGE DAYS` |
| history | `PREVIOUS EVENT COUNT`, `PREVIOUS CLAIMS` |
| prior average | `AVERAGE CLAIM AMOUNT`, `AVERAGE TRANSACTION AMOUNT` |
| recent activity | `CLAIMS LAST 24H`, `CLAIMS LAST 1H` |
| context | `NEW PROVIDER`, `WEEKEND CLAIM`, `SUBMISSION HOUR` |

Missing fields produce `INVALID`; the service never invents values to force a prediction.

## Demo and CLI

Generate four synthetic dossiers and one combined upload archive:

```powershell
python -m scripts.create_insurance_demo_dossiers
```

Analyse a directory or ZIP:

```powershell
python -m scripts.analyze_insurance_dossier datasets/demo_insurance_dossiers.zip --output artifacts/insurance_demo_results.json
```

With the API running, open `/demo/`, use **Insurance OCR**, download the demo ZIP, and upload it. The raw API accepts the ZIP bytes:

```text
POST /api/v1/insurance/analyze-zip
Content-Type: application/zip
```

## Verified demo outcome

| Dossier | OCR input | Verdict | Key outcome |
|---|---|---|---|
| `01_clean_claim` | PNG scan | CLEAN | XGBoost 0.0042%, anomaly 64.22% below threshold |
| `02_high_amount_claim` | image-only scanned PDF | HIGH_RISK | XGBoost 99.82%, anomaly 100% |
| `03_repeated_claims` | PNG scan | SUSPICIOUS | XGBoost 2.72%, anomaly 100% |
| `04_new_provider_claim` | image-only scanned PDF | HIGH_RISK | XGBoost 99.97%, anomaly 100% |

OCR confidence across the scanned claim forms was 99.43%-99.79% in this clean synthetic test. This is not an accuracy claim for photographs, handwriting, damaged scans, or real insurer forms.

## Limitations

- The current insurance models were trained on synthetic scenarios, not an insurer's adjudicated claims.
- `fraud_probability` is an uncalibrated model score.
- OCR confidence measures text recognition, not fraud correctness.
- The result is a review priority, never an automatic rejection decision.
- Real deployment requires authorized, anonymized insurer data, field mapping, forward-time evaluation, calibration, drift monitoring, access control, retention rules, and human review.
