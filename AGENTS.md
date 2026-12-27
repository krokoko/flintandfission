# Working in flintandfission

Start at the [README](README.md) and exercise the first user action from the repository root with `mise run`. Use named root mise tasks for product and operator workflows. `mise run setup` prepares the contributor tools. Reproduce PR checks with `mise run check` and troubleshoot selected gates with `mise run doctor`.

Find the owner and permitted dependency direction in [the architecture map](ARCHITECTURE.md). For observable behavior, use the [verification skill](.agents/skills/verify-change/SKILL.md). Change the declaration behind a rule when project intent changes. Give that decision an owner and explain it in the PR.

Run `mise run mutation` for MutationHQ feedback on the worktree. Inspect `.artifacts/mutation/report.json` and use `mise exec -- mutation query outline src/lib.rs` to trace the reported issues.
