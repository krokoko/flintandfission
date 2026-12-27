# Architecture

[The stack guide](docs/stack.md) identifies the public interface, code owners by responsibility, domain implementation, and the native configuration that enforces dependency direction. Run `mise run check:architecture` after moving a file or adding a dependency.

Keep environment reads, IO, timestamps and randomness at explicit entry points. Pass values or interfaces into domain code. Validate configuration when the application starts and identify missing inputs by name. List new configuration and defaults in the stack guide. Keep domain names consistent with [the glossary](quality/glossary.json). Domain-specific rules give preferred names for implementation files, identifiers and prose.

Capture a decision in `docs/decisions/` when changing a public interface, dependency direction, or state owner. Include the change, alternatives considered, evidence and reversal path. Use the [verification guide](docs/verification.md) to link the decision to a test or other observable result.


See the [generated dependency and deployment diagram](docs/architecture-map.md). Run `mise run architecture:render` after changing the graph.
