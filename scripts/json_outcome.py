"""Check typed JSON results shared by public CLI and HTTP examples."""

import json
import math
from pathlib import Path


class Mismatch(ValueError):
    """The product response did not satisfy the declared outcome."""


def strict_equal(actual, expected):
    # Python treats True as 1, including inside lists and dictionaries.
    return json.dumps(actual, sort_keys=True, allow_nan=False) == json.dumps(expected, sort_keys=True, allow_nan=False)


def read_json(raw):
    def reject_constant(value):
        raise ValueError(f"Invalid JSON number {value}.")

    return json.loads(raw, parse_constant=reject_constant)


def check_json(actual, expected, rules_file=None, *, root=None):
    if rules_file is None:
        if not strict_equal(actual, expected):
            raise Mismatch("actual JSON does not match the public fixture result.")
        return

    root = (root or Path.cwd()).resolve()
    if not isinstance(rules_file, str) or not rules_file:
        raise ValueError("Set json_assertions to a repository-relative JSON file.")
    path = Path(rules_file)
    if path.is_absolute() or ".." in path.parts or not (root / path).resolve().is_relative_to(root):
        raise ValueError(f"Keep json_assertions inside the repository: {rules_file!r}.")
    rules = read_json((root / path).read_text(encoding="utf-8"))
    if not isinstance(rules, list) or not any(isinstance(rule, dict) and "equals" in rule for rule in rules):
        raise ValueError(f"{path}: include at least one equals assertion for the expected product result.")
    types = {"string": (str,), "integer": (int,), "number": (int, float), "boolean": (bool,),
             "object": (dict,), "array": (list,), "null": (type(None),)}
    for index, rule in enumerate(rules):
        where = f"{path} assertion {index + 1}"
        if not isinstance(rule, dict) or not isinstance(rule.get("path"), list):
            raise ValueError(f"{where}: supply a path array of object keys and nonnegative array indices.")
        keys = set(rule)
        if keys not in ({"path", "equals"}, {"path", "type"}, {"path", "type", "minimum"}):
            raise ValueError(f"{where}: declare equals or type with an optional numeric minimum.")
        if "type" in rule and (not isinstance(rule["type"], str) or rule["type"] not in types):
            raise ValueError(f"{where}: use a JSON type from {', '.join(types)}.")
        if "minimum" in rule and (rule["type"] not in {"integer", "number"}
                                  or type(rule["minimum"]) not in (int, float)):
            raise ValueError(f"{where}: minimum requires a numeric bound and type integer or number.")
        value = actual
        for key in rule["path"]:
            if type(key) not in (int, str) or (type(key) is int and key < 0):
                raise ValueError(f"{where}: path elements must be object keys or nonnegative array indices.")
            if type(key) is str and isinstance(value, dict) and key in value:
                value = value[key]
            elif type(key) is int and isinstance(value, list) and key < len(value):
                value = value[key]
            else:
                raise Mismatch(f"{where}: result has no field at {rule['path']!r}.")
        where += f" at {rule['path']!r}"
        if "equals" in rule:
            if not strict_equal(value, rule["equals"]):
                raise Mismatch(f"{where}: expected {rule['equals']!r}, got {value!r}.")
        elif type(value) not in types[rule["type"]] or (type(value) is float and not math.isfinite(value)):
            raise Mismatch(f"{where}: expected {rule['type']}, got {value!r}.")
        elif "minimum" in rule and value < rule["minimum"]:
            raise Mismatch(f"{where}: expected at least {rule['minimum']}, got {value!r}.")

