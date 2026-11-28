from __future__ import annotations

import subprocess
import sys

COMMANDS = [
    [sys.executable, "-m", "ruff", "check", "."],
    [sys.executable, "-m", "ruff", "format", "--check", "."],
    [sys.executable, "-m", "mypy", "app"],
    [sys.executable, "-m", "compileall", "-q", "app", "scripts"],
    [sys.executable, "-m", "pytest", "-q"],
]


def main() -> None:
    for command in COMMANDS:
        print(f"> {' '.join(command)}", flush=True)
        subprocess.run(command, check=True)


if __name__ == "__main__":
    main()
