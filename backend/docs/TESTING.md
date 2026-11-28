# Testing and quality

From `backend/` with the virtual environment active:

```powershell
pytest -v
pytest --cov=app --cov-report=term-missing
ruff check .
ruff format --check .
mypy app
python -m compileall app scripts
python -m scripts.quality
```

Unit tests cover determinism, sector/schema rules, missing/duplicate/invalid data, preprocessing and leakage guards. Model tests perform real training, group-leakage checks, persistence/reload, finite bounded predictions, and relative suspicious-scenario behavior. Integration tests exercise health, generation/statistics, both single and batch predictors, model info, metrics, invalid bodies, and absent artifacts using temporary directories.

The ULB benchmark adapter has tests for its engineered feature matrix, strict chronological boundaries, real pipeline persistence, sample browsing, row-level dual-model scoring, and static interface delivery. Full 151 MB external training is also executed through the reproducible CLI workflow.

The managed Codex sandbox may block async runtime wake-up sockets; run HTTP tests in a normal terminal or grant local execution outside that restriction. This is not an application network dependency.

On failure, run the specific test with `pytest -vv path::test_name`, inspect the JSON artifact metadata, and regenerate rather than editing CSV/artifact files by hand.

