# /// script
# requires-python = ">=3.11"
# dependencies = ["markdown-it-py==4.3.0", "ruamel.yaml==0.19.1"]
# ///
"""Check documentation examples, source excerpts and published command output."""

import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path
from urllib.parse import unquote, urlsplit

from markdown_it import MarkdownIt
from ruamel.yaml import YAML, YAMLError

from first_run import check_example, first_run, verify, verify_output


MARKDOWN = MarkdownIt("commonmark").enable("table")
SHELLS = {"bash": "bash", "sh": "sh", "shell": "sh", "zsh": "zsh"}
DISPLAYS = {"text", "plaintext", "markdown", "md", "mermaid", "diff"}
COMMAND = re.compile(r"(?:^|&&|\|\||;)\s*mise\s+run\s+([a-zA-Z0-9_:-]+)(?=\s|$|[;&|])")
MARKER = re.compile(r"<!--\s*verify:\s*(run|source|skip)(?:\s+([^\n]+?))?\s*-->")
NATIVE_COMMAND = re.compile(r"^(?:mise\s+(?:x|exec)|cargo|terraform|tofu|aws|uv|npm|pnpm|yarn|npx|go|"
                            r"dotnet|gradle|docker|python3?|node|bash|sh|export|"
                            r"(?:\.[/\\]|scripts[/\\]|target[/\\](?:debug|release)[/\\])\S+)(\s|$)")
RUN_INSTRUCTION = re.compile(r"\b(?:run|execute|invoke|launch|call|start)\s*"
                             r"(?:(?:the\s+|this\s+)?(?:script|binary|command|executable)(?:\s+at)?)?\s*:?\s*$", re.I)


def quickstart(policy):
    return "\n".join(["mise trust", "mise install --locked", " ".join(policy["command"])])


def root_command(words):
    if not words:
        return False
    if words[0] == "mise" and len(words) > 1:
        return words[1] in {"run", "trust", "install", "tasks", "--version"} or words[1].startswith("//")
    return (words[0] in {"cd", "exit", "return", "set"}
            or words[:2] in (["git", "clone"], ["git", "checkout"], ["git", "switch"], ["git", "init"]))


def readme_commands(code):
    documented = set()
    for line in code.replace("\\\n", "").splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        lexer = shlex.shlex(line, posix=True, punctuation_chars=True)
        lexer.whitespace_split = True
        message = "Expose the user action as a named root mise task and document `mise run TASK` here."
        if "$(" in line or "`" in line:
            raise ValueError(message)
        words = []
        for token in [*lexer, "&&"]:
            if token in {"&&", "||", ";"}:
                if not root_command(words):
                    raise ValueError(message)
                if words[:2] == ["mise", "run"] and len(words) >= 3:
                    documented.add(words[2])
                words = []
            elif token not in {"<", ">", ">>"} and re.fullmatch(r"[;&|()<>]+", token):
                raise ValueError(message)
            else:
                words.append(token)
    return documented


def markdown_files(root):
    # Respect a real checkout's ignore rules. The filesystem fallback also
    # works immediately after scaffolding, before the first `git init`.
    if (root / ".git").exists():
        result = subprocess.run(
            ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "*.md"],
            cwd=root, check=True, capture_output=True,
        )
        return sorted({root / os.fsdecode(name) for name in result.stdout.split(b"\0") if name})
    excluded = {"node_modules", "dist", "build", "vendor", "coverage", "htmlcov"}
    files = []
    for directory, dirs, names in os.walk(root):
        dirs[:] = [name for name in dirs if name not in excluded and
                   (not name.startswith(".") or name in {".github", ".agents", ".devcontainer"})]
        files.extend(Path(directory) / name for name in names if name.endswith(".md"))
    return sorted(files)


def check_tasks(text, tasks):
    for match in COMMAND.finditer(text):
        if match[1] not in tasks:
            raise ValueError(f"unknown mise task {match[1]!r}. Use a name from mise.toml.")


def check_inline(children, tasks, readme):
    prose = ""
    documented = set()
    for child in children:
        if child.type == "code_inline":
            command = NATIVE_COMMAND.match(child.content.strip())
            # A bare path can name a source file; flag it when the prose says to execute it.
            if readme and command and (command[1] or RUN_INSTRUCTION.search(prose)):
                raise ValueError("Expose this command through a named root mise task in the README.")
            check_tasks(child.content, tasks)
            if readme and COMMAND.match(child.content):
                documented.update(readme_commands(child.content))
            prose = ""
        elif child.type == "text":
            prose += child.content
        elif child.type in {"softbreak", "hardbreak"}:
            prose += " "
    return documented


def shell_syntax(shell, code):
    env = {key: os.environ[key] for key in ("PATH", "SystemRoot", "WINDIR", "TEMP", "TMP") if key in os.environ}
    executable = shell
    if os.name == "nt" and shell in {"sh", "bash"}:
        git = shutil.which("git")
        # git on PATH may be a mise shim. Git's own exec path locates its
        # installation independently of the shell from which mise was invoked.
        install_paths = [Path(git).resolve()] if git else []
        if git:
            location = subprocess.run([git, "--exec-path"], capture_output=True, text=True, env=env, timeout=15)
            if location.returncode == 0 and location.stdout.strip():
                install_paths.append(Path(location.stdout.strip()))
        candidates = (directory / "bin" / f"{shell}.exe" for base in install_paths for directory in base.parents)
        executable = next((str(path) for path in candidates if path.is_file()), None)
        if not executable:
            raise ValueError(f"Could not locate {shell}.exe beside Git for Windows. Install Git with its bundled shells.")
    syntax = [executable, "-fn" if shell == "zsh" else "-n"]
    for argv in (syntax, ["shellcheck", "--norc", "-s", shell, "-"]):
        if argv[0] == "shellcheck" and shell == "zsh":
            continue  # ShellCheck supports sh/bash but has no zsh dialect.
        result = subprocess.run(argv, input=code.encode("utf-8"), capture_output=True, env=env, timeout=15)
        if result.returncode:
            details = (result.stderr or result.stdout).decode("utf-8", errors="replace").strip()
            raise ValueError(f"{argv[0]} rejected the example\n{details}")


def check_fence(root, fence, directive, expected, tasks, policy, readme):
    lang = (fence.info.split() or [""])[0].lower()
    code = fence.content
    action, argument = directive
    documented = set()
    if action == "skip" and not argument:
        raise ValueError("give the skip marker a reason readers can verify")
    if action == "skip" and not readme:
        return documented
    if action == "source":
        if not argument:
            raise ValueError("give the source marker a repository-relative file path")
        path = Path(argument)
        if path.is_absolute() or ".." in path.parts or not (root / path).resolve().is_relative_to(root):
            raise ValueError("source excerpts must reference a file inside this repository")
        if (root / path).read_text(encoding="utf-8").removesuffix("\n") != code.removesuffix("\n"):
            raise ValueError(f"excerpt differs from {path}. Copy the current file into the fence.")
    if lang in {"console", "shell-session"}:
        # Shell transcripts contain prompts and their output. Check each input
        # together with any explicit continuation lines; never run a transcript.
        code = "\n".join(line[2:] for line in code.splitlines() if line.startswith(("$ ", "> ")))
        if not code:
            raise ValueError("mark transcript input lines with '$ ' or use a text fence")
        lang = "bash"
    if readme and lang in SHELLS and action != "source":
        documented = readme_commands(code)
    if action == "skip":
        return documented
    if lang in SHELLS:
        shell_syntax(SHELLS[lang], code)
        for line in code.replace("\\\n", "").splitlines():
            check_tasks(line, tasks)
    elif lang in {"python", "py"}:
        compile(code, "<documented Python>", "exec")
    elif lang == "json":
        json.loads(code)
    elif lang == "toml":
        tomllib.loads(code)
    elif lang in {"yaml", "yml"}:
        list(YAML(typ="safe", pure=True).load_all(code))
    elif lang not in DISPLAYS and action != "source":
        raise ValueError(f"no verifier for {lang!r}. Use a source excerpt or a 'verify: skip' reason.")
    if action == "run":
        # Only execute argv supplied by the validated project contract. CI
        # exercises the bootstrap lines on a clean runner before verification.
        if argument or lang not in SHELLS or code.strip() not in {" ".join(policy["command"]), quickstart(policy)}:
            raise ValueError("run markers require the exact command from quality/first-run.json")
        if expected is None:
            raise ValueError("add an output fence with the expected stdout after this runnable example")
        if expected.removesuffix("\n") != policy["stdout"].removesuffix("\n"):
            if policy.get("json_assertions") is None:
                raise ValueError("documented stdout differs from quality/first-run.json. Rerun mise run and update the product example.")
            check_example(root, expected, policy["json_assertions"], "documented output")
        if readme and code.strip() == quickstart(policy):
            verify(root, policy)
        else:
            verify_output(root, policy["command"], expected, assertions=policy.get("json_assertions"))
    return documented


def check_document(root, path, tasks, policy, public_tasks):
    tokens = MARKDOWN.parse(path.read_text(encoding="utf-8"))
    errors = []
    verified = set()
    documented = set()
    directive = (None, None)
    expected_index = None
    readme = path == root / "README.md"
    first_fence = True
    for i, token in enumerate(tokens):
        if i == expected_index:
            continue
        try:
            if directive[0] and token.type != "fence":
                raise ValueError("place the verify marker immediately before its fenced block")
            if token.type == "html_block" and token.content.lstrip().startswith("<!-- verify:"):
                marker = MARKER.fullmatch(token.content.strip())
                if not marker:
                    raise ValueError("invalid verify marker. Choose run, source <path>, or skip <reason>.")
                directive = marker.group(1, 2)
            elif token.type == "fence":
                if readme and first_fence:
                    first_fence = False
                    if directive[0] != "run" or token.content.strip() != quickstart(policy):
                        raise ValueError("Put the verified three-command product quickstart first in README.md.")
                expected = None
                if directive[0] == "run" and i + 1 < len(tokens):
                    following = tokens[i + 1]
                    if following.type == "fence" and following.info.strip() == "output":
                        expected, expected_index = following.content, i + 1
                documented.update(check_fence(root, token, directive, expected, tasks, policy, readme))
                if directive[0] == "run":
                    verified.add(token.content.strip())
                directive = (None, None)
            else:
                documented.update(check_inline(token.children or (), tasks, readme))
        except (KeyError, TypeError, OSError, ValueError, SyntaxError, YAMLError, subprocess.SubprocessError) as error:
            line = (token.map or [0])[0] + 1
            errors.append(f"DOC-001 {path.relative_to(root)}:{line}  {error}")
            directive = (None, None)
    if directive[0]:
        errors.append(f"DOC-001 {path.relative_to(root)}  Verify marker needs a following fenced block.")
    if readme:
        for name in sorted(public_tasks - documented):
            errors.append(f"DOC-003 README.md  Document `mise run {name}` in an inline command or shell example so readers can run this workflow.")
    return errors, verified


def skill_issues(root, name):
    path = root / ".agents/skills" / name / "SKILL.md"
    relative = path.relative_to(root)
    text = path.read_text(encoding="utf-8-sig")
    header = re.match(r"\A---[ \t]*\n(.*?)^---[ \t]*(?:\n|\Z)", text, re.M | re.S)
    if not header:
        return [f"{relative}: add a YAML frontmatter mapping between two --- lines."]
    try:
        fields = YAML(typ="safe", pure=True).load(header[1])
    except YAMLError as error:
        return [f"{relative}: repair invalid YAML frontmatter. {error}"]
    if not isinstance(fields, dict):
        return [f"{relative}: set frontmatter name and description in a YAML mapping."]
    issues = []
    if fields.get("name") != name or len(name) > 64 or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name):
        issues.append(f"{relative}: set frontmatter name to the skill directory name {name!r} (maximum 64 characters).")
    description = fields.get("description")
    if not isinstance(description, str) or not description.strip() or len(description) > 1024:
        issues.append(f"{relative}: set frontmatter description to 1–1024 characters describing when to use the skill.")
    # Parse destinations and inline resource names without interpreting examples in code fences.
    targets = set()
    for block in MARKDOWN.parse(text[header.end():]):
        for token in block.children or ():
            if token.type in ("link_open", "image"):
                url = urlsplit(token.attrGet("href" if token.type == "link_open" else "src"))
                if not url.scheme and not url.netloc and url.path:
                    targets.add(unquote(url.path))
            elif token.type == "code_inline" and re.fullmatch(r"(?:\./)?(?:references|assets|scripts)/(?:[\w.-]+/)*[\w.-]+", token.content):
                targets.add(token.content)
    for target in sorted(targets):
        dest = (path.parent / target).resolve()
        if not dest.is_relative_to(root) or not dest.exists():
            issues.append(f"{relative}: restore referenced file {target} inside the repository or correct the skill link.")
    return issues


def main():
    root = Path.cwd().resolve()
    if sys.argv[1:2] in (["--repository-policy"], ["--skills"]):
        issues = [issue for name in sys.argv[2:] for issue in skill_issues(root, name)]
        if sys.argv[1] == "--repository-policy":
            from workflow_wiring import workflow_issues
            issues.extend(workflow_issues(root))
        if issues:
            sys.exit("\n".join(issues))
        return
    with (root / "mise.toml").open("rb") as handle:
        tasks = tomllib.load(handle)["tasks"]
    first_only = sys.argv[1:] == ["--first-run"]
    task = "check:first-run" if first_only else "check:docs"
    try:
        policy, public_tasks = first_run(root)
    except (KeyError, OSError, TypeError, ValueError) as error:
        sys.exit(f"DOC-002 README.md  {error}\nRerun: mise run {task}")
    errors = []
    verified = {}
    for path in [root / "README.md"] if first_only else markdown_files(root):
        if not path.resolve().is_relative_to(root):
            errors.append(f"DOC-001 {path.relative_to(root)}  Markdown path escapes the repository.")
        elif path.is_file():
            findings, examples = check_document(root, path, tasks, policy, public_tasks)
            errors.extend(findings)
            verified[path.relative_to(root).as_posix()] = examples
    if quickstart(policy) not in verified.get("README.md", set()):
        errors.append("DOC-002 README.md  Restore the verify: run example and output for the product quickstart.")
    if errors:
        sys.exit("\n".join([*errors, f"Rerun: mise run {task}"]))
    print("First-run acceptance passed." if first_only else "Documentation examples passed.")


if __name__ == "__main__":
    main()

