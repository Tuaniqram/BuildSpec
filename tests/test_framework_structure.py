import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class FrameworkStructureTests(unittest.TestCase):
    def test_required_files_exist(self):
        required = [
            "README.md",
            "AGENTS.md",
            "framework/core/orchestrator.md",
            "framework/workflows/01-initialize.md",
            "templates/project/project.yaml",
            "templates/project/START_HERE.md",
            "templates/architecture/ADR.md",
            "schemas/project.schema.json",
            "schemas/traceability.schema.json",
            "templates/project/traceability.yaml",
            "docs/project-status.md",
            "docs/traceability.md",
            "docs/architecture-map.md",
            "docs/implementation-handoff.md",
        ]
        for path in required:
            with self.subTest(path=path):
                self.assertTrue((ROOT / path).is_file())

    def test_project_schema_is_valid_json(self):
        schema = ROOT / "schemas/project.schema.json"
        self.assertIsInstance(json.loads(schema.read_text(encoding="utf-8")), dict)

    def test_traceability_schema_and_template_use_version_one(self):
        schema = json.loads((ROOT / "schemas/traceability.schema.json").read_text(encoding="utf-8"))
        self.assertEqual(schema["properties"]["schema_version"]["const"], 1)
        self.assertEqual(
            set(schema["properties"]["artifacts"]["required"]),
            {"requirements", "components", "decisions", "tasks", "tests"},
        )
        template = (ROOT / "templates/project/traceability.yaml").read_text(encoding="utf-8")
        self.assertIn("schema_version: 1", template)

if __name__ == "__main__":
    unittest.main()
