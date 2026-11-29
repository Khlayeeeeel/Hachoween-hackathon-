from app.core.config import get_settings
from app.data.generator import GeneratorConfig, generate_dataset, save_dataset
from app.features.engineering import build_processed_dataset


def main() -> None:
    settings = get_settings()
    frame = generate_dataset(GeneratorConfig())
    save_dataset(frame, settings.raw_data_path)
    save_dataset(build_processed_dataset(frame), settings.processed_data_path)
    print(f"Generated {len(frame)} validated rows at {settings.processed_data_path}")


if __name__ == "__main__":
    main()
