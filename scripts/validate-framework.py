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
    "cli/lib/config-validation.js",
    "cli/lib/workspace-diagnostics.js",
    "cli/lib/architecture-diagnostics.js",
    "cli/lib/markdown-references.js",
    "cli/lib/anchor-validation.js",
    "cli/lib/trace-checks.js",
    "cli/lib/adr-metadata.js",
    "cli/lib/workspace-install.js",
    "cli/lib/severity.js",
    "cli/lib/workspace-filesystem.js",
    "cli/lib/project-inventory.js",
    "cli/lib/traceability-schema.js",
    "cli/lib/traceability-loader.js",
    "cli/lib/traceability-engine.js",
    "cli/lib/traceability-reporter.js",
    "cli/lib/architecture-map.js",
    "cli/lib/architecture-map-reporter.js",
    "cli/lib/handoff-generator.js",
    "cli/lib/impact-analysis.js",
    "cli/lib/impact-reporter.js",
    "framework/core/orchestrator.md",
    "framework/core/approval-policy.md",
    "framework/agents/system-architect.md",
    "framework/workflows/01-initialize.md",
    "framework/workflows/08-audit.md",
    "templates/project/project.yaml",
    "templates/project/START_HERE.md",
    "templates/project/WORKSPACE.md",
    "templates/project/traceability.yaml",
    "templates/architecture/ADR.md",
    "schemas/project.schema.json",
    "schemas/traceability.schema.json",
    "tests/cli.test.js",
    "tests/config-validation.test.js",
    "tests/doctor-diagnostics.test.js",
    "tests/onboarding.test.js",
    "tests/architecture-validation.test.js",
    "tests/project-status.test.js",
    "tests/traceability-schema.test.js",
    "tests/traceability.test.js",
    "tests/architecture-map.test.js",
    "tests/handoff.test.js",
    "tests/impact-analysis.test.js",
    "tests/anchor-validation.test.js",
    "tests/cli-arguments.test.js",
    "tests/trace-checks.test.js",
    "tests/adoption-upgrade.test.js",
    "integrations/opencode/README.md",
    "integrations/generic/README.md",
    "docs/templates.md",
    "docs/architecture-validation.md",
    "docs/getting-started.md",
    "docs/agent-setup.md",
    "docs/stack-adoption.md",
    "docs/project-status.md",
    "docs/traceability.md",
    "docs/architecture-map.md",
    "docs/implementation-handoff.md",
    "docs/impact-analysis.md",
    "docs/npm-publishing.md",
    "docs/v0.5.0-architecture.md",
    "docs/v0.6.0-architecture.md",
    "examples/fastapi-service/README.md",
    "examples/django-application/README.md",
    "examples/react-frontend/README.md",
]

SUPPORTED_SCHEMA_VERSIONS = [1]
TRACEABILITY_SCHEMA_VERSION = 1


def main() -> int:
    missing = [item for item in REQUIRED if not (ROOT / item).is_file()]
    if missing:
        print("Missing required files:")
        print("\n".join(f"- {item}" for item in missing))
        return 1

    try:
        schema = json.loads((ROOT / "schemas/project.schema.json").read_text(encoding="utf-8"))
        traceability_schema = json.loads((ROOT / "schemas/traceability.schema.json").read_text(encoding="utf-8"))
        package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Invalid JSON: {exc}")
        return 1

    version = package.get("version")
    version_file = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
    project_yaml = (ROOT / "templates/project/project.yaml").read_text(encoding="utf-8")
    manifest_template = (ROOT / "templates/project/traceability.yaml").read_text(encoding="utf-8")

    if package.get("name") != "buildspec":
        print("npm package name must be the public unscoped name 'buildspec'.")
        return 1
    if not version or version_file != version:
        print(f"Version mismatch: package.json={version!r}, VERSION={version_file!r}")
        return 1

    schema_props = schema.get("properties", {})
    schema_version_prop = schema_props.get("schema_version", {})
    if schema_version_prop.get("type") != "integer" or schema_version_prop.get("enum") != SUPPORTED_SCHEMA_VERSIONS:
        print("Project schema must declare an integer schema_version supporting: " + ", ".join(str(item) for item in SUPPORTED_SCHEMA_VERSIONS))
        return 1

    buildspec_version_prop = schema_props.get("buildspec_version", {})
    if "const" in buildspec_version_prop or not buildspec_version_prop.get("pattern"):
        print("Project schema buildspec_version must use a version pattern, not a fixed const, so release and schema versions stay independent.")
        return 1

    template_schema_version = re.search(r'^schema_version:\s*(\d+)\s*$', project_yaml, re.M)
    if not template_schema_version or int(template_schema_version.group(1)) not in SUPPORTED_SCHEMA_VERSIONS:
        print("Starter project.yaml must declare a supported schema_version.")
        return 1
    template_buildspec_version = re.search(
        r'^buildspec_version:\s*["\']?(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)["\']?\s*$',
        project_yaml,
        re.M,
    )
    if not template_buildspec_version or template_buildspec_version.group(1) != version:
        print("Starter project.yaml buildspec_version must be valid and match package.json.")
        return 1

    if schema.get("$schema") != "https://json-schema.org/draft/2020-12/schema":
        print("Project schema must declare JSON Schema draft 2020-12.")
        return 1
    if traceability_schema.get("$schema") != "https://json-schema.org/draft/2020-12/schema":
        print("Traceability schema must declare JSON Schema draft 2020-12.")
        return 1
    trace_version = traceability_schema.get("properties", {}).get("schema_version", {}).get("const")
    if trace_version != TRACEABILITY_SCHEMA_VERSION:
        print("Traceability schema must declare the supported manifest schema_version.")
        return 1
    if not re.search(r'^schema_version:\s*1\s*$', manifest_template, re.M):
        print("Traceability starter template must declare schema_version: 1.")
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
