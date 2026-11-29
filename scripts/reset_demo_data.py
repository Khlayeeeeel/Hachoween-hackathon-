"""Reset local MIRAGE runtime data (SQLite DB, uploads, workspace) without touching fixtures."""

from pathlib import Path
import shutil


def reset_runtime() -> None:
    repo_root = Path(__file__).resolve().parents[1]
    runtime_dir = repo_root / "data" / "runtime"
    if runtime_dir.exists():
        shutil.rmtree(runtime_dir)
    (runtime_dir / "uploads").mkdir(parents=True, exist_ok=True)
    (runtime_dir / "workspace").mkdir(parents=True, exist_ok=True)
    print(f"Reset MIRAGE runtime directories under {runtime_dir}")


if __name__ == "__main__":
    reset_runtime()
