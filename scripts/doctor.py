"""Audit the checked-in gates and optionally inspect GitHub's effective protection."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tomllib
from urllib.parse import quote


ROOT = Path(__file__).resolve().parents[1]
IGNORED = {
    '.git', '.init-jones', '.terraform', '.venv', '.artifacts', '.ruff_cache', '.mypy_cache',
    '.pytest_cache', '.import_linter_cache', '__pycache__', 'node_modules', 'dist', 'coverage',
    'build', 'vendor', '.pnpm-store', '.yarn', '.tox', '.nox', 'site-packages',
    'target', '.gradle', '.build', '.next', '.bundle',
}
MANIFESTS = {
    'uv.lock', 'pyproject.toml', 'poetry.lock', 'Pipfile', 'Pipfile.lock', 'package-lock.json',
    'package.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb', 'npm-shrinkwrap.json',
    'go.mod', 'go.sum', 'go.work', 'go.work.sum', 'Cargo.toml', 'Cargo.lock', 'pom.xml',
    'build.gradle', 'build.gradle.kts', 'gradle.lockfile', 'Gemfile', 'Gemfile.lock', 'packages.lock.json',
    'Package.swift', 'Package.resolved', 'build.zig', 'build.zig.zon', 'pubspec.yaml', 'pubspec.lock',
}
PROFILE_FILES = {
    'python-cli': {'uv.lock', 'pyproject.toml'},
    'typescript-http': {'package-lock.json', 'package.json'},
}
AWS_EMULATOR_FILES = {'scripts/aws_emulator.py', 'scripts/Dockerfile.emulator'}
FEATURE_FILES = {
    'aws-s3': {'integration/aws-s3/pyproject.toml', 'integration/aws-s3/uv.lock',
               'integration/aws-s3/verify_s3.py', *AWS_EMULATOR_FILES},
    'terraform': {'infra/terraform/main.tf'},
    'oci': {'Dockerfile'},
}


def gate_issues(gates, tasks, baseline):
    issues = []
    minimum = baseline.get('required_gates')
    if not isinstance(minimum, dict) or not minimum:
        issues.append('Missing gate baseline. Run Init Jones apply and review .init-jones/baseline.json.')
        minimum = {}
    configured = {}
    for gate in gates:
        identity, task = gate['id'], gate['task']
        if identity in configured:
            issues.append(f'Duplicate gate {identity}. Give each gate a unique ID.')
        configured[identity] = [gate['lane'], task]
        if task not in tasks:
            issues.append(f'{identity} references missing task {task}. Restore its implementation.')
    for identity, expected in minimum.items():
        if configured.get(identity) != expected:
            issues.append(f'Restore selected gate {identity} in {expected[0]} using {expected[1]}, or regenerate after changing the project profile.')
    for lane, task in [('pr', 'check'), ('scheduled', 'check:scheduled')]:
        declared = {name for stage, name in configured.values() if stage == lane}
        actual = set(tasks.get(task, {}).get('depends', []))
        if not declared or actual != declared:
            issues.append(f'{lane} registry and mise run {task} disagree. Reconcile quality/gates.json and mise.toml.')
    return issues


def lock_issues(tools, lock, platforms=('linux-x64', 'macos-arm64')):
    issues = []
    pins = ((name, pin) for name, versions in tools.items() for pin in (versions if isinstance(versions, list) else [versions]))
    for name, version in pins:
        entries = [entry for entry in lock.get(name, []) if entry.get('version') == version]
        if len(entries) != 1:
            issues.append(f'{name} needs one matching lock entry for {version}. Run mise lock --platform {",".join(platforms)} and review the diff.')
        elif name.startswith('pypi:'):
            graph = entries[0].get('uv', {})
            folder = (ROOT / graph.get('path', '')).resolve()
            if (not graph.get('digest') or not folder.is_relative_to(ROOT / '.mise/locks')
                    or not all((folder / filename).is_file() for filename in ('pyproject.toml', 'uv.lock'))):
                issues.append(f'{name}@{version} is missing its locked Python dependency graph. Install the pinned Python and uv, '
                              'run mise exec python uv -- mise lock, and commit .mise/locks with mise.lock.')
        elif (entries[0].get('backend', '').startswith('aqua:') or name in {'node', 'python'}
              or any(key.startswith('platforms.') for key in entries[0])):
            for platform in platforms:
                record = entries[0].get(f'platforms.{platform}', entries[0].get('platforms', {}).get(platform, {}))
                if not record.get('url') or not record.get('checksum'):
                    issues.append(f'{name}@{version} is missing its {platform} artifact or checksum. Run mise lock --platform {platform} and review the diff.')
    return issues


def layout_issues(project):
    required = set(PROFILE_FILES.get(project['profile'], ()))
    issues = []
    if project['profile'] == 'composed':
        for item in json.loads((ROOT / 'quality/components.json').read_text()):
            root = (ROOT / item['path']).resolve()
            if not root.is_relative_to(ROOT) or not root.is_dir():
                issues.append(f"{item['id']}: create its declared component directory {item['path']}.")
            required.update(item['artifacts'])
            if {'integration', 'emulator-ecr'}.intersection(item['commands']):
                required.update(AWS_EMULATOR_FILES)
            for role, commands in item['commands'].items():
                adapter = f".init-jones/checks/{item['id']}/{role}.py"
                if ['python3', adapter] in commands:
                    required.add((Path(item['path']) / adapter).as_posix())
    required.update(f'.github/workflows/{name}.yml' for name in (
        'quality', 'maintenance', 'monthly-repo-metrics', 'upgrade-main', 'stale', 'change-digest'))
    required.update({'scripts/check-docs.py.lock', 'quality/upgrade-paths.json',
                     'scripts/upgrade-project.py', 'scripts/monthly-repo-metrics.py',
                     'scripts/change-digest.py', 'quality/change-digest.json'})
    for feature in project['features']:
        required.update(FEATURE_FILES[feature])
    if project['devcontainer']:
        required.update({'.devcontainer/devcontainer.json', '.devcontainer/Dockerfile'})
    if project['owner']:
        required.add('.github/CODEOWNERS')
    for name in sorted(required):
        path = ROOT / name
        if not path.resolve().is_relative_to(ROOT) or not path.is_file():
            issues.append(f'{name} is declared but missing or outside the repository. Implement the file or update the project specification and regenerate.')
    owners_file = ROOT / '.github/CODEOWNERS'
    if project['owner'] and owners_file.is_file():
        # GitHub uses the last matching rule. Specific rules may override this
        # fallback; these can designate additional teams for particular areas.
        rules = [line.partition('#')[0].split() for line in owners_file.read_text().splitlines()]
        defaults = [tokens[1:] for tokens in rules if tokens and tokens[0] == '*']
        if not defaults or project['owner'].lower() not in {owner.lower() for owner in defaults[-1]}:
            issues.append(f"Give {project['owner']} default ownership in .github/CODEOWNERS or update the project owner.")
    for directory, dirs, names in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in IGNORED]
        if Path(directory) == ROOT / '.mise' and 'locks' in dirs:
            dirs.remove('locks')  # mise owns these dependency sidecars for pinned tools.
        for name in names:
            path = (Path(directory) / name).relative_to(ROOT)
            if path.as_posix() in required:
                continue
            if name.endswith(('.tf', '.tf.json', '.bicep')) and ('terraform' not in project['features'] or path.parent != Path('infra/terraform')):
                issues.append(f'{path} is outside a declared infrastructure module. Add it to the owning component artifacts and regenerate its IaC check, or extend the worked example’s infrastructure policy.')
            parts = name.lower().split('.')
            if {parts[0], parts[-1]} & {'dockerfile', 'containerfile'}:
                issues.append(f'{path} has no declared image gate. Add it to its component artifacts and regenerate or extend the worked example’s OCI policy.')
            if name in MANIFESTS or name == 'requirements.txt' or name.endswith(('.csproj', '.fsproj')):
                issues.append(f'{path} is outside the checked component manifests. Declare its owning component, artifacts and native checks in the project specification and regenerate.')
    return issues


def policy_issues(project):
    issues = []
    present = []
    for name in sorted({"verify-change", *project.get("skills", [])}):
        relative = f".agents/skills/{name}/SKILL.md"
        path = ROOT / relative
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name) or len(name) > 64:
            issues.append(f"Invalid project skill name {name!r}. Use a lowercase directory name of at most 64 characters.")
        elif not path.is_file() or not path.resolve().is_relative_to(ROOT):
            issues.append(f"Restore project skill {name} at {relative}. If the host blocked .agents, install the file in a writable checkout and rerun doctor.")
        else:
            present.append(name)
    try:
        installed = ROOT / ".artifacts/docs-tools" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
        verifier = [str(installed)] if installed.is_file() else ["uv", "run", "--locked", "--python", "3.14.10", "--script"]
        result = subprocess.run([*verifier, "scripts/check-docs.py", "--repository-policy", *present], cwd=ROOT,
                                capture_output=True, text=True)
        if result.returncode:
            issues.append(f"{result.stderr.strip()}\nRerun mise run doctor.")
    except OSError as error:
        issues.append(f"Could not start the locked repository verifier. Run mise install --locked and mise run setup. {error}")
    return issues


def workspace_issues(components, mise):
    issues = []
    roots = {}
    for c in components:
        if c["path"] != ".":
            roots.setdefault(c["path"], []).append(c)
    declared = set(roots)
    for component in components:
        if component["stack"] == "rust":
            members = {p.parent.as_posix() for p in map(Path, component["artifacts"]) if p.name == "Cargo.toml"
                       and p.parent != Path(".") and p.parent.is_relative_to(component["path"])}
            for member in members - declared:
                roots.setdefault(member, []).append(component)
    if not mise.get('min_version'):
        issues.append('Restore the minimum supported mise version in the root mise.toml.')
    monorepo = mise.get('monorepo', {})
    if roots and (not mise.get('monorepo_root') or not monorepo.get('lockfile')
                  or set(monorepo.get('config_roots', [])) != set(roots)):
        issues.append('Restore monorepo_root, monorepo.lockfile and every package in monorepo.config_roots.')
    for root, owners in sorted(roots.items()):
        path = ROOT / root / 'mise.toml'
        if not path.is_file() or not path.resolve().is_relative_to(ROOT):
            issues.append(f'Restore {root}/mise.toml to expose its native mise tasks and tool pins.')
            continue
        local = tomllib.loads(path.read_text())
        for c in owners:
            for role in c['commands']:
                task = local.get('tasks', {}).get(role, {})
                if root not in declared and role in {'test', 'build'}:
                    if task.get('run') != f'cargo {role} --locked':
                        issues.append(f"Restore the package-local cargo {role} --locked command in {root}/mise.toml.")
                elif f"//:component:{c['id']}:{role}" not in task.get('depends', []):
                    issues.append(f"Restore //{root}:{role} for {c['id']} in {root}/mise.toml.")
            for tool, version in c['tools'].items():
                pins = local.get("tools", {}).get(tool, [])
                if version not in ([pins] if isinstance(pins, str) else pins):
                    issues.append(f"Restore {tool}@{version} in {root}/mise.toml.")
    return issues


def local():
    project = json.loads((ROOT / '.init-jones.json').read_text())
    gates = json.loads((ROOT / 'quality/gates.json').read_text())
    baseline = json.loads((ROOT / '.init-jones/baseline.json').read_text())
    mise = tomllib.loads((ROOT / 'mise.toml').read_text())
    lock_file = ROOT / 'mise.lock'
    if not lock_file.is_file():
        return ['Restore mise.lock or run mise lock for the selected platforms, review and commit the lock.']
    lock = tomllib.loads(lock_file.read_text()).get('tools', {})
    platforms = ('linux-x64', 'macos-arm64')
    issues = []
    if project['profile'] == 'composed':
        if project.get("devcontainer_reason") == "Disabled in the previous scaffold. Confirm the opt-out reason or restore the default.":
            issues.append("The previous scaffold disabled the devcontainer without a reason. Restore it with Init Jones apply --devcontainer, or record the user request or platform constraint in devcontainer_reason and regenerate.")
        for name in ('.init-jones.json', 'quality/components.json', 'quality/first-run.json', 'quality/architecture.json'):
            if name not in baseline['files'] and name == 'quality/architecture.json':
                continue
            path = ROOT / name
            if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != baseline['files'].get(name):
                return [f'{name} changed since generation. Update the project specification and run Init Jones apply to reconcile components and gates.']
        workflows = project.get("workflows", {})
        for name in ("default", *workflows):
            if name not in mise["tasks"]:
                issues.append(f"Restore the public root task {name!r} in mise.toml and verify the README with mise run check:first-run.")
        runner = project['runner']
        platforms = ({'macos-15': 'macos-arm64', 'macos-15-intel': 'macos-x64',
                      'windows-2022': 'windows-x64', 'windows-2025': 'windows-x64',
                      'ubuntu-24.04-arm': 'linux-arm64'}.get(runner, 'linux-x64'),)
    if project["profile"] == "composed":
        components = json.loads((ROOT / "quality/components.json").read_text())
        issues.extend(workspace_issues(components, mise))
        inventory = ", ".join(f"{c['id']} ({c['stack']})" for c in components)
        print(f"{project['kind']}: {inventory}, {len(gates)} registered checks")
    else:
        print(f"{project['profile']}, capabilities {', '.join(project['features']) or 'base'}, {len(gates)} registered checks")
    return issues + gate_issues(gates, mise['tasks'], baseline) + lock_issues(mise['tools'], lock, platforms) + layout_issues(project) + policy_issues(project)


def gh(*args, classic=False):
    result = subprocess.run(['gh', *args], capture_output=True, text=True, cwd=ROOT, timeout=30)
    if result.returncode:
        detail = result.stderr.strip()
        if classic and 'HTTP 404' in detail and 'branch not protected' in detail.lower():
            return {}
        raise ValueError(f'Cannot inspect GitHub {args[-1]}: {detail}. Verify the remote, account plan and read permissions (classic protection needs Administration: read).')
    return json.loads(result.stdout)


def github():
    repo = gh('repo', 'view', '--json', 'nameWithOwner,defaultBranchRef')
    default_branch = (repo.get('defaultBranchRef') or {}).get('name')
    if not default_branch:
        return ['The remote has no default branch. Push the initial commit before verifying GitHub settings.']
    branch = quote(default_branch, safe='')
    api = f"repos/{repo['nameWithOwner']}"
    checks, unavailable = set(), []
    owners = False
    try:
        pages = gh('api', '--paginate', '--slurp', f'{api}/rules/branches/{branch}?per_page=100')
        for rule in (rule for page in pages for rule in page):
            if rule['type'] == 'required_status_checks':
                checks.update(c['context'] for c in rule['parameters']['required_status_checks'])
            elif rule['type'] == 'pull_request':
                owners |= bool(rule['parameters'].get('require_code_owner_review'))
    except ValueError as error:
        unavailable.append(str(error))
    want_owners = bool(json.loads((ROOT / '.init-jones.json').read_text())['owner'])
    if 'Quality gates' not in checks or (want_owners and not owners):
        try:
            classic = gh('api', f'{api}/branches/{branch}/protection', classic=True)
            status = classic.get('required_status_checks') or {}
            checks.update(status.get('contexts', []))
            checks.update(c['context'] for c in status.get('checks', []))
            owners |= bool((classic.get('required_pull_request_reviews') or {}).get('require_code_owner_reviews'))
        except ValueError as error:
            unavailable.append(str(error))
    missing = []
    if 'Quality gates' not in checks:
        missing.append('the required Quality gates status check')
    if want_owners and not owners:
        missing.append('required code owner reviews')
    if missing and unavailable:
        return [f"Could not verify {' and '.join(missing)} on {default_branch}.", *unavailable]
    return [f'Enable {item} on {default_branch} in GitHub settings.' for item in missing]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--github', action='store_true')
    try:
        problems = local()
        if parser.parse_args().github:
            problems += github()
        if problems:
            sys.exit('\n'.join('REPO-001  ' + message for message in problems))
    except (OSError, KeyError, IndexError, TypeError, ValueError, subprocess.SubprocessError) as error:
        sys.exit(f'REPO-001  {error}')

