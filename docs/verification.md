# Verification

| Change | Evidence to keep |
|---|---|
| Public behavior | A test that exercises the public interface, asserts the result and also checks a failure path. Prove the test fails when the behavior is deliberately changed. |
| Layer or domain boundaries | An allowed dependency and a rejected dependency. Include an indirect or type-only import where the stack supports it. |
| Operator or user guidance | An executable example, exact output, or a checked excerpt from the maintained implementation. |
| External dependency | An integration test through the adapter, with a fresh fixture and explicit endpoint. For cloud emulators, record which production behavior still needs a provider test. |

Inspect the coverage measurements or recorded exemptions using `mise run coverage`. Compare uncovered code with the assertions. `mise run smoke` exercises the project's public behavior. For each new externally visible requirement, give the issue an example input and expected observable output, name the test in the PR, and record the result.

## Documentation examples

The first shell example in the README shows how to reach the product result from the repository root. CI exercises the documented `mise run` before contributor setup. `quality/first-run.json` describes the expected output and, for a CLI, alternate input and a failure case. Update the specification, implementation and README together when that contract changes.

When `json_assertions` is present, `stdout` is a representative JSON example. The checker verifies both the example and the live result against the same checked-in assertions. A stable reply can be required alongside variable fields such as a nonnegative duration. The HTTP descriptor can reference the same file on its primary exchange.

`mise run check:docs` checks shell syntax and ShellCheck diagnostics, parses supported code/config fences, and validates documented mise task names. The README shows the `verify: run` marker and its adjacent `output` fence. To bind a fence to a complete checked-in file, use a comment containing `verify: source` followed by the relative path. For an illustrative block that cannot run locally, use `verify: skip` followed by a specific reason. Keep operations that require a deployment outside the executable quickstart.

## Maintenance

The scheduled workflow records debt and scanner status. Give policy exceptions an owner, a reason and an expiration. Re-run the relevant task before closing a finding. Review changes to generated infrastructure with the installed Init Jones skill's `plan --diff` operation. Files under `src/`, `tests/` and `docs/` belong to the project after creation.

[Quality policy](../quality/README.md) documents the selected checks and exceptions. [Repository operations](../quality/operations.md) covers the verification and maintenance workflows.

