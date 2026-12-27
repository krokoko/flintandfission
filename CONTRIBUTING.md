# Contributing

See the [developer guide](docs/developer-guide.md) for prerequisites, builds, project structure and art tools.

1. Describe the expected behavior and an example that would disprove it in the issue or PR.
2. Run `mise run setup`, then the smallest relevant task. Use `mise run test` for the selected tests and `mise run coverage` for the configured coverage policy.
3. Run `mise run check`. Use the task name in a failure to reproduce it locally. `quality/gates.json` describes each selected check and its remediation. Scheduled checks run locally with `mise run check:scheduled`.
4. Link the issue or decision, the test that proves the change, and the command and result in the pull request. Changes to workflows, locks, or architecture rules merit owner review.

The repository owner can require **Quality gates** on the default branch in GitHub and require code owner reviews if `.github/CODEOWNERS` is configured. Run `mise run doctor:github` with an authenticated GitHub CLI to check effective enforcement. A local checkout without a remote can run all application tests.

[Verification](docs/verification.md) covers evidence, examples and documentation maintenance. Keep a tutorial focused on one achievable outcome, a how-to on one task, reference material on supported inputs and outputs, and explanations on the reasoning behind a design.

