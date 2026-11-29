from app.benchmarks.ulb import ULBBenchmarkConfig, train_ulb_benchmark
from app.core.config import BACKEND_DIR


def main() -> None:
    dataset = BACKEND_DIR / "datasets" / "external" / "ulb_creditcard" / "creditcard.csv"
    artifacts = BACKEND_DIR / "artifacts" / "benchmarks" / "ulb"
    summary = train_ulb_benchmark(dataset, artifacts, ULBBenchmarkConfig())
    print(f"ULB benchmark complete: {summary}")


if __name__ == "__main__":
    main()
