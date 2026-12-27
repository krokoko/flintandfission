"""Enforce the team's known aliases inside their declared first-party scopes."""

import io
import json
import os
from pathlib import Path
import re
import sys
import tokenize


ROOT = Path(__file__).resolve().parents[1]
TERM = re.compile(r"[A-Za-z][A-Za-z0-9]*(?:[ _-][A-Za-z0-9]+)*")
# Preserve complete Unicode words so an ASCII alias cannot match half a word.
IDENTIFIER = re.compile(r"[^\W_]+(?:[_-]+[^\W_]+)*")
PHRASE = re.compile(r"[^\W_]+(?:[ \t_-]+[^\W_]+)*")
CAMEL_BOUNDARY = re.compile(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])")
SOURCES = {".py", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".md", ".rs", ".go", ".java", ".kt",
           ".cs", ".fs", ".swift", ".rb", ".php", ".c", ".cpp", ".h", ".zig", ".sh", ".sql", ".tf"}
IGNORED = {".git", ".init-jones", ".venv", ".artifacts", "node_modules", "dist", "target", "vendor",
           "build", "coverage", ".gradle", ".build", "__pycache__"}


def spelling(text):
    return re.sub(r"[ _-]", "", text).casefold()


def find_alias(value, aliases, prose=False):
    # Compare runs of whole words. For example businesslogic matches the middle
    # of getBusinessLogicName but cannot match the start of BusinessLogical.
    limit = max(map(len, aliases))
    for match in (PHRASE if prose else IDENTIFIER).finditer(value):
        words = CAMEL_BOUNDARY.sub(" ", match[0]).casefold()
        parts = re.split(r"[\s_-]+", words)
        for start in range(len(parts)):
            candidate = ""
            for end in range(start, len(parts)):
                candidate += parts[end]
                if len(candidate) > limit:
                    break
                if candidate in aliases:
                    return aliases[candidate]
    return None


def fragments(path, text):
    if path.suffix == ".py":
        for token in tokenize.generate_tokens(io.StringIO(text).readline):
            if token.type == tokenize.NAME:
                yield token.start[0], token.string
    else:
        yield from enumerate(text.splitlines(), 1)


def first_party(directory, managed):
    for parent, dirs, files in os.walk(directory):
        dirs[:] = sorted(name for name in dirs if not name.startswith(".") and name not in IGNORED)
        for name in [*dirs, *sorted(files)]:
            path = Path(parent) / name
            if path.is_symlink() and not path.resolve().is_relative_to(ROOT):
                raise ValueError(f"{path} points outside the project.")
            if path.relative_to(ROOT).as_posix() not in managed:
                yield path


def main():
    problems = set()
    # When a component owns '.', omit generated tooling whose parser fixtures
    # deliberately include rejected spellings. Project-authored scripts are scanned.
    baseline = ROOT / ".init-jones/baseline.json"
    managed = {name for name in json.loads(baseline.read_text())["files"] if name.startswith("scripts/")} if baseline.exists() else set()
    for term in json.loads((ROOT / "quality/glossary.json").read_text())["terms"]:
        preferred, names, scopes = term["preferred"], term["aliases"], term["scope"]
        if not isinstance(names, list) or not names or not all(
            isinstance(s, str) and TERM.fullmatch(s) for s in [preferred, *names]
        ) or not isinstance(scopes, list) or not scopes:
            raise ValueError("Each term needs a preferred spelling, known aliases, and first-party scopes.")
        aliases = {spelling(name): name for name in names}
        if spelling(preferred) in aliases:
            raise ValueError(f"Term {preferred!r} also occurs among its aliases after word normalization.")
        for scope in scopes:
            directory = (ROOT / scope).resolve()
            if not directory.is_relative_to(ROOT) or not directory.is_dir():
                raise ValueError(f"Glossary scope {scope} must name an existing first-party directory.")
            for file in first_party(directory, managed):
                if file.is_dir():
                    samples = [(1, file.name)]
                elif file.suffix in SOURCES and file.is_file():
                    samples = [(1, file.stem), *fragments(file, file.read_text())]
                else:
                    continue
                for line, value in samples:
                    alias = find_alias(value, aliases, prose=file.suffix == ".md")
                    if alias:
                        problems.add(f"NAME-001 {file.relative_to(ROOT)}:{line}  Use {preferred!r} for {alias!r} in {scope}. Rerun mise run check:names.")
    if problems:
        sys.exit("\n".join(sorted(problems)))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, TypeError, OSError, KeyError, tokenize.TokenError) as error:
        sys.exit(f"NAME-001 {error}")

