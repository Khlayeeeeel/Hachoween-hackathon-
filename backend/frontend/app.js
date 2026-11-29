const API = "/api/v1/benchmark/ulb";
const INSURANCE_API = "/api/v1/insurance";
let benchmarkInfo = null;
let samples = [];

const $ = (id) => document.getElementById(id);
const pct = (value, digits = 2) => `${(Number(value) * 100).toFixed(digits)}%`;
const number = (value) => new Intl.NumberFormat("en-US").format(value);
const escapeHTML = (value) => String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);

function toast(message) {
  const element = $("toast");
  element.textContent = message;
  element.classList.add("show");
  window.setTimeout(() => element.classList.remove("show"), 3500);
}

async function getJSON(url) {
  const response = await fetch(url);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.detail || `Request failed with status ${response.status}`);
  }
  return response.json();
}

function dossierCard(item) {
  if (item.status === "INVALID") {
    return `<article class="dossier-card invalid"><div class="dossier-heading"><strong>${escapeHTML(item.dossier)}</strong><span>INVALID</span></div><p>Missing fields: ${item.missing_fields.map(escapeHTML).join(", ")}</p></article>`;
  }
  const ocrDocuments = item.documents.filter((document) => document.ocr_confidence !== null);
  const ocrConfidence = ocrDocuments.length ? ocrDocuments.reduce((sum, document) => sum + document.ocr_confidence, 0) / ocrDocuments.length : null;
  return `<article class="dossier-card ${item.verdict.toLowerCase()}">
    <div class="dossier-heading"><div><strong>${escapeHTML(item.dossier)}</strong><small>${escapeHTML(item.claim.transaction_id)}</small></div><span>${escapeHTML(item.verdict.replaceAll("_", " "))}</span></div>
    <div class="dossier-metrics"><div><small>CLAIM</small><b>${number(item.claim.claim_amount)} ${escapeHTML(item.claim.currency)}</b></div><div><small>XGBOOST</small><b>${pct(item.xgboost.fraud_probability)}</b></div><div><small>ANOMALY</small><b>${pct(item.isolation_forest.anomaly_score)}</b></div><div><small>OCR</small><b>${ocrConfidence === null ? "Digital" : pct(ocrConfidence)}</b></div></div>
    <ul>${item.risk_indicators.map((reason) => `<li>${escapeHTML(reason)}</li>`).join("")}</ul>
    <details><summary>${item.documents.length} documents processed</summary>${item.documents.map((document) => `<code>${escapeHTML(document.name)} · ${escapeHTML(document.method)}</code>`).join("")}</details>
  </article>`;
}

function renderInsurance(report) {
  $("insurance-summary").innerHTML = `<div><small>FOLDER VERDICT</small><strong>${escapeHTML(report.folder_verdict.replaceAll("_", " "))}</strong></div><div><small>DOSSIERS</small><strong>${number(report.dossier_count)}</strong></div><div><small>CLEAN</small><strong>${number(report.counts.CLEAN)}</strong></div><div><small>REVIEW</small><strong>${number(report.counts.SUSPICIOUS + report.counts.HIGH_RISK)}</strong></div>`;
  $("insurance-dossiers").innerHTML = report.dossiers.map(dossierCard).join("");
  $("insurance-results").classList.remove("hidden");
  $("insurance-results").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function analyseInsuranceZip() {
  const file = $("insurance-file").files[0];
  if (!file) return toast("Choose a ZIP dossier first.");
  $("insurance-progress").classList.remove("hidden");
  $("insurance-results").classList.add("hidden");
  $("insurance-analyse").disabled = true;
  try {
    const response = await fetch(`${INSURANCE_API}/analyze-zip`, { method: "POST", headers: { "Content-Type": "application/zip" }, body: file });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.detail || `Analysis failed with status ${response.status}`);
    renderInsurance(payload);
  } catch (error) {
    toast(error.message);
  } finally {
    $("insurance-progress").classList.add("hidden");
    $("insurance-analyse").disabled = false;
  }
}

function metricHTML(metrics) {
  const values = [
    ["Accuracy", pct(metrics.accuracy)],
    ["Precision", pct(metrics.precision)],
    ["Recall", pct(metrics.recall)],
    ["PR-AUC", pct(metrics.pr_auc)],
  ];
  return values.map(([label, value]) => `<div class="metric"><strong>${value}</strong><small>${label}</small></div>`).join("");
}

function renderInfo(info) {
  benchmarkInfo = info;
  const test = info.dataset.partitions.test;
  const xgb = info.models.xgboost;
  const isolation = info.models.isolation_forest;
  $("test-rows").textContent = number(test.rows);
  $("test-frauds").textContent = number(test.frauds);
  $("baseline-accuracy").textContent = pct(xgb.metrics.always_normal_accuracy);
  $("xgb-metrics").innerHTML = metricHTML(xgb.metrics);
  $("if-metrics").innerHTML = metricHTML(isolation.metrics);
  $("xgb-threshold-text").textContent = Number(xgb.threshold).toFixed(6);
  $("if-threshold-text").textContent = Number(isolation.threshold).toFixed(6);
  $("if-features-text").textContent = isolation.selected_features.join(", ");
  $("if-configuration-text").textContent = `${number(isolation.estimators)} trees with ${number(isolation.max_samples)} samples per tree`;
  $("workflow").innerHTML = info.workflow.map((item, index) => `<div class="pipeline-step"><span>0${index + 1}</span><strong>${item.split(".")[0]}</strong><p>${item}</p></div>`).join("");
  const maxImportance = Math.max(...xgb.top_global_features.map((item) => item.importance));
  $("feature-importance").innerHTML = xgb.top_global_features.map((item) => `
    <div class="importance-row"><strong>${item.feature}</strong><div class="importance-track"><div class="importance-fill" style="width:${(item.importance / maxImportance) * 100}%"></div></div><code>${item.importance.toFixed(4)}</code></div>
  `).join("");
  $("limitations-list").innerHTML = info.limitations.map((item) => `<li>${item}</li>`).join("");
  $("system-status").textContent = "Benchmark online";
  document.querySelector(".pulse").classList.add("online");
}

function renderSamples(items) {
  samples = items;
  if (!items.length) {
    $("sample-rows").innerHTML = `<tr><td colspan="5" class="empty">No matching test transactions.</td></tr>`;
    return;
  }
  $("sample-rows").innerHTML = items.map((item) => `
    <tr>
      <td><code>#${item.row_index}</code></td>
      <td>Day ${item.elapsed_day + 1}</td>
      <td>${Number(item.amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      <td><span class="label-chip ${item.actual_label ? "fraud" : "normal"}">${item.actual_label ? "FRAUD" : "NORMAL"}</span></td>
      <td><button class="test-button" type="button" data-row="${item.row_index}">Run models →</button></td>
    </tr>
  `).join("");
  document.querySelectorAll("[data-row]").forEach((button) => button.addEventListener("click", () => predict(Number(button.dataset.row))));
}

async function loadSamples(filter = "all") {
  $("sample-rows").innerHTML = `<tr><td colspan="5" class="empty">Loading ${filter} test transactions…</td></tr>`;
  try {
    const payload = await getJSON(`${API}/samples?class_filter=${filter}&limit=20`);
    renderSamples(payload.samples);
  } catch (error) {
    $("sample-rows").innerHTML = `<tr><td colspan="5" class="empty">Unable to load records.</td></tr>`;
    toast(error.message);
  }
}

function setOutcome(element, value) {
  element.textContent = value.replaceAll("_", " ");
  element.className = `outcome ${value === "TRUE_POSITIVE" || value === "TRUE_NEGATIVE" ? "good" : "bad"}`;
}

function renderDecision(result) {
  $("result-panel").classList.remove("hidden");
  $("result-id").textContent = `#${result.row_index}`;
  $("result-amount").textContent = Number(result.input_summary.amount).toLocaleString("en-US", { minimumFractionDigits: 2 });
  $("result-day").textContent = `Day ${result.input_summary.elapsed_day + 1}`;
  const truth = $("truth-badge");
  truth.textContent = `ACTUAL · ${result.ground_truth.meaning}`;
  truth.className = `truth-badge ${result.ground_truth.actual_label ? "fraud" : "normal"}`;

  $("xgb-score").textContent = result.xgboost.score.toFixed(6);
  $("xgb-comparison").textContent = result.xgboost.comparison;
  $("xgb-decision").textContent = `Decision: ${result.xgboost.decision}. ${result.xgboost.correct ? "The prediction matches ground truth." : "The prediction does not match ground truth."}`;
  $("xgb-gauge").style.width = `${Math.min(100, result.xgboost.score * 100)}%`;
  $("xgb-threshold-marker").style.left = `${result.xgboost.threshold * 100}%`;
  setOutcome($("xgb-outcome"), result.xgboost.outcome);

  $("if-score").textContent = result.isolation_forest.score.toFixed(6);
  $("if-comparison").textContent = result.isolation_forest.comparison;
  $("if-decision").textContent = `Decision: ${result.isolation_forest.decision}. This is an anomaly rank, not a probability.`;
  $("if-gauge").style.width = `${Math.min(100, result.isolation_forest.score * 100)}%`;
  $("if-threshold-marker").style.left = `${result.isolation_forest.threshold * 100}%`;
  setOutcome($("if-outcome"), result.isolation_forest.outcome);

  $("feature-values").innerHTML = result.transformed_features.map((item) => `<div class="feature-value"><small>${item.feature}</small><code>${item.value.toFixed(6)}</code></div>`).join("");
  $("result-panel").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function predict(rowIndex) {
  try {
    const result = await getJSON(`${API}/predict/${rowIndex}`);
    renderDecision(result);
  } catch (error) {
    toast(error.message);
  }
}

async function initialize() {
  try {
    const info = await getJSON(`${API}/info`);
    renderInfo(info);
    await loadSamples();
  } catch (error) {
    $("system-status").textContent = "Benchmark unavailable";
    toast(`${error.message}. Run the ULB benchmark training script first.`);
  }
}

document.querySelectorAll("[data-filter]").forEach((button) => button.addEventListener("click", () => {
  document.querySelectorAll("[data-filter]").forEach((item) => item.classList.remove("selected"));
  button.classList.add("selected");
  loadSamples(button.dataset.filter);
}));

$("random-test").addEventListener("click", () => {
  if (!samples.length) return toast("Load samples first.");
  const sample = samples[Math.floor(Math.random() * samples.length)];
  predict(sample.row_index);
});

$("insurance-file").addEventListener("change", () => {
  const file = $("insurance-file").files[0];
  $("insurance-file-name").textContent = file ? file.name : "Choose ZIP";
});
$("insurance-analyse").addEventListener("click", analyseInsuranceZip);

initialize();

