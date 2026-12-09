#!/usr/bin/env python3
"""Structural validator for the BuildSpec framework repository."""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = [
    "README.md", "AGENTS.md", "CLAUDE.md", "VERSION",
    "framework/core/orchestrator.md",
    "framework/core/approval-policy.md",
    "framework/agents/system-architect.md",
    "framework/workflows/01-initialize.md",
    "framework/workflows/08-audit.md",
    "templates/project/project.yaml",
    "schemas/project.schema.json",
]

def main() -> int:
    missing = [item for item in REQUIRED if not (ROOT / item).is_file()]
    try:
        json.loads((ROOT / "schemas/project.schema.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Invalid project schema: {exc}")
        return 1
    if missing:
        print("Missing required files:")
        print("\n".join(f"- {item}" for item in missing))
        return 1
    print("BuildSpec structural validation passed.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
