import json

from app.core.config import get_settings
from app.utils.artifacts import load_artifact


def main() -> None:
    settings = get_settings()
    output = {}
    for name in ("anomaly", "fraud"):
        artifact = load_artifact(settings.artifact_dir / name)
        output[name] = artifact.metadata["metrics"]
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
