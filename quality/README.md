# Quality policy

The [project specification](../.init-jones.json) declares the components and the [gate registry](gates.json) assigns their checks to staged, pull request and scheduled runs. The [component inventory](components.json) lists native commands, tools, required artifacts, remediation and any documented exemptions. Change the specification and regenerate to update a selection.

Implement the component's build, boundary, coverage, scanner and license policies using its stack's native configuration. Verify each selected gate on a passing project and on a representative failure. A missing adapter fails with its expected path and the role's implementation guidance. Review temporary exceptions in [the waiver register](waivers.json).

Run `mise run check` locally to reproduce the required checks. See [repository operations](operations.md) for scheduled evidence, dependency upgrade pull requests and permissions.

