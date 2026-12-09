#!/usr/bin/env python3
"""Structural and release-consistency validator for BuildSpec."""
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = [
    "README.md", "AGENTS.md", "CLAUDE.md", "VERSION", "package.json",
    "cli/buildspec.js",
    "framework/core/orchestrator.md",
    "framework/core/approval-policy.md",
    "framework/agents/system-architect.md",
    "framework/workflows/01-initialize.md",
    "framework/workflows/08-audit.md",
    "templates/project/project.yaml",
    "templates/project/WORKSPACE.md",
    "schemas/project.schema.json",
    "tests/cli.test.js",
    "integrations/generic/README.md",
    "docs/getting-started.md",
    "docs/agent-setup.md",
    "docs/stack-adoption.md",
    "examples/fastapi-service/README.md",
    "examples/django-application/README.md",
    "examples/react-frontend/README.md",
]

def main() -> int:
    missing = [item for item in REQUIRED if not (ROOT / item).is_file()]
    if missing:
        print("Missing required files:")
        print("\n".join(f"- {item}" for item in missing))
        return 1

    try:
        schema = json.loads((ROOT / "schemas/project.schema.json").read_text(encoding="utf-8"))
        package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Invalid JSON: {exc}")
        return 1

    version = package.get("version")
    version_file = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
    project_yaml = (ROOT / "templates/project/project.yaml").read_text(encoding="utf-8")
    if package.get("name") != "buildspec":
        print("npm package name must be the public unscoped name 'buildspec'.")
        return 1
    if not version or version_file != version:
        print(f"Version mismatch: package.json={version!r}, VERSION={version_file!r}")
        return 1
    if not re.search(r'^buildspec_version:\s*["\']?' + re.escape(version) + r'["\']?\s*$', project_yaml, re.M):
        print(f"Starter project.yaml does not declare BuildSpec {version}.")
        return 1
    if schema.get("$schema") != "https://json-schema.org/draft/2020-12/schema":
        print("Project schema must declare JSON Schema draft 2020-12.")
        return 1
    if schema.get("properties", {}).get("buildspec_version", {}).get("const") != version:
        print("Project schema buildspec_version must match package.json.")
        return 1
    package_files = set(package.get("files", []))
    for required_entry in ("cli/", "framework/", "templates/", "schemas/", "integrations/", "docs/", "examples/"):
        if required_entry not in package_files:
            print(f"npm package files list is missing {required_entry}")
            return 1
    if package.get("publishConfig", {}).get("access") != "public":
        print("npm publishConfig.access must be public.")
        return 1

    print(f"BuildSpec {version} structural validation passed.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
