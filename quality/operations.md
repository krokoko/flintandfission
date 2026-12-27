# Repository operations

These workflows use the repository's configured default branch. To run one on demand, select that branch in the Actions tab and choose **Run workflow**. GitHub runs scheduled workflows from the default branch. The schedules use UTC.

These workflows target GitHub.com hosted runners. Enable Actions after forking a public repository. GitHub also disables schedules after 60 days without activity in a public repository. If your organization restricts Actions, allow the exact action revisions in the workflow files. The dependency transfer uses GitHub.com's v7 artifact service. GitHub Enterprise Server needs a compatible artifact transfer and runner configuration. [Scheduled workflow settings](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows) and [artifact service compatibility](https://github.com/actions/upload-artifact#ghes-support).

## Pull requests and the merge queue

`mise run check:workflows` and `mise run doctor` inspect the checked-in [quality workflow](../.github/workflows/quality.yml) offline. Keep the `pull_request` and `merge_group` triggers enabled for all changes. The required **Quality gates** job runs `mise run check` as a dedicated step from the repository root and propagates its exit status. Extra jobs and steps can run platform checks or publish artifacts. Use `mise run doctor:github` to verify that GitHub requires the same check on the default branch. [GitHub merge queue events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#merge_group)

## Monthly metrics

On the first of each month the [monthly report workflow](../.github/workflows/monthly-repo-metrics.yml) counts issues opened, issues closed, pull requests opened and pull requests merged during the preceding calendar month. It also reports median elapsed days from creation to closure or merge with the sample sizes. Counts use the dates GitHub returns at report time. A reopened issue has no current closure date. Links in the report open the corresponding GitHub searches. Counts exclude bot-authored monthly reports and change digests.

The job writes an Actions summary and publishes one issue per month. Enable Issues in the repository settings. Rerunning updates the existing bot-authored report, including a closed report, and preserves its open or closed state. The job only needs the repository's automatic token.

## Change digests

The [change digest workflow](../.github/workflows/change-digest.yml) runs daily at 04:37 UTC. Each digest covers two days starting at midnight, anchored to January 1, 1970 UTC. A change exactly at the end belongs to the next window. The first scheduled run processes the last complete window. Later runs catch up in order. Reserve the `init-jones-digest-cursor` repository label for the workflow. Its description records the next start date, including after empty windows. Removing that label resets scheduling to the last complete window.

Enable repository Issues. The job publishes one `change-digest` issue per nonempty window and writes every result to the Actions summary. To inspect a digest, dispatch the workflow with **preview**. To correct notes or backfill a window, supply its UTC start date and choose **publish**. A retry can update a closed issue without reopening it. An explicit backfill advances the checkpoint only when it fills the next due window.

Write the **Reader impact** sentence in each pull request with the people affected and any action they need to take. The digest uses its title when the field is empty. The first matching group in [the label policy](change-digest.json) wins, in order from **Action required** to **Documentation and maintenance**. Other merged changes and direct commits retain links to the original work. A standard Git revert identifies the reversed commit and a GitHub revert PR can identify the original PR. A busy window includes group counts and a link to the full history. The report describes changes on the default branch. Release and deployment status require their own evidence.

The publisher reads merge times and time-stamped pushes to the default branch, including older commits pushed during the window. GitHub supplies commit associations for deduplication. The automatic token needs read access to contents and pull requests, and write access to issues and their labels. [Repository activity API](https://docs.github.com/en/rest/repos/repos#list-repository-activities).

## Weekly findings

The [maintenance workflow](../.github/workflows/maintenance.yml) opens an issue when a scheduled analyzer reports a finding and closes it after a clean run. An unavailable analyzer fails the job and preserves the last issue state. Follow the evidence link for its native diagnostic and rerun the task named in the issue. For composed checks, the component runner reports the result of the selected task separately from its prerequisites. A custom analyzer should return `0` for clean, `1` for findings, and `2` for an unavailable check. The Cargo Clippy adapter reads compiler diagnostics to distinguish denied lints from toolchain or compilation failures that also return `101`.

## Dependency upgrades

Each Tuesday the [upgrade workflow](../.github/workflows/upgrade-main.yml) installs the locked mise toolchain and runs `mise run upgrade`. The project's upgrade task defines which dependencies move and which version constraints apply. Review the task when adding a package manager or changing dependency policy. The npm and uv presets refresh the native locks within the declared constraints, including the documentation tool lock.

A changed dependency set must pass `mise run setup` and `mise run check`. The read-only job captures the proposed dependency files, then verifies that setup and checks preserved those contents. A separate runner checks the base commit and [exact path allowlist](upgrade-paths.json), then opens or refreshes the `automation/project-upgrades` pull request. Reserve this branch for the workflow because refreshes replace its contents. It only transfers regular non-executable files. An empty change set skips publication. The pull request targets the default branch for normal review. Branch protections and required checks still apply.

Enable **Allow GitHub Actions to create and approve pull requests** under **Settings → Actions → General → Workflow permissions** for this workflow to open a pull request. The workflow uses its token to propose changes. On GitHub.com a maintainer selects **Approve workflows to run** on the bot-authored pull request to start its CI. If the default branch advances during verification, rerun the upgrade. To authorize another dependency manifest or lockfile, review and commit its exact repository-relative path before the next run. [GitHub workflow event behavior](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).

## Inactive pull requests

The [stale workflow](../.github/workflows/stale.yml) checks open pull requests daily. After 14 days of inactivity it adds the `stale` label and a comment. After another 7 days without activity it closes the pull request and preserves its branch. Comment or push an update to resume work. Draft pull requests and those labeled `backlog` or `keep-open` are exempt. Issue triage remains manual.

## Workflow references

The schedules and policies adapt three AWS Labs workflows. The generated versions use the current repository and its automatic token.

- [Monthly issue and pull request metrics](https://github.com/awslabs/generative-ai-cdk-constructs/blob/main/.github/workflows/monthly-repo-metrics.yml)
- [Scheduled dependency upgrades proposed in a pull request](https://github.com/awslabs/generative-ai-cdk-constructs/blob/main/.github/workflows/upgrade-main.yml)
- [Inactive pull request triage](https://github.com/awslabs/generative-ai-cdk-constructs/blob/main/.github/workflows/stale.yml)

