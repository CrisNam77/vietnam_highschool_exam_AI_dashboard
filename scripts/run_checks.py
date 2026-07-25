"""Run basic local project checks."""

import compileall
import subprocess
import sys


def main() -> int:
    targets = ["backend", "src", "scripts", "tests"]
    ok = all(compileall.compile_dir(target, quiet=1) for target in targets)
    if not ok:
        return 1
    return subprocess.call([sys.executable, "-m", "pytest", "tests", "-q", "--basetemp=.test-tmp/pytest-run"])


if __name__ == "__main__":
    raise SystemExit(main())