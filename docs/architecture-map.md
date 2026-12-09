# Architecture Map

`buildspec map` renders a deterministic graph from the optional traceability manifest.

## Usage

```sh
buildspec map
buildspec map ./my-project
buildspec map --format json
```

The command reads the same manifest as `buildspec trace`. An absent manifest is reported as not configured and exits successfully. An invalid manifest or invalid relationship exits non-zero.

## Graph model

- **Nodes** are declared requirements, components, decisions, tasks, and tests.
- **Edges** are only relationships accepted by the traceability validator.
- **Connected groups** are weakly connected components: nodes are considered connected when a path exists after relationship direction is ignored.
- **Isolated nodes** are retained as one-node groups.
- Nodes, edges, and group membership are sorted deterministically.

The graph is built in memory. It does not create a database, browser visualization, or network request. Traversal uses an iterative visited-set algorithm so cycles cannot cause unbounded recursion.

## JSON output

The top-level `schema_version: 1` identifies the map report contract. The `graph` object contains:

- `nodes`: artifact ID, category, title, source, and optional anchor.
- `edges`: valid directed relationships with `from`, `to`, and `type`.
- `connected_components`: deterministic group IDs, member node IDs, and group edges.

Invalid relationships are omitted from the graph and remain visible in `diagnostics`. A connected group indicates structural connectivity only; it does not indicate implementation progress, approval, or test completion.
