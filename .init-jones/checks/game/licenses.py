"""Review new crates and changes to the licenses of the selected runtime and test graphs."""
import json
import subprocess
import sys

allowed = dict.fromkeys("serde serde_core serde_derive serde_json syn quote itoa proc-macro2".split(), "MIT OR Apache-2.0")
allowed.update({"unicode-ident": "(MIT OR Apache-2.0) AND Unicode-3.0", "memchr": "Unlicense OR MIT", "zmij": "MIT"})
# Proptest and its locked dev-only dependency graph, including target-specific crates.
allowed.update(dict.fromkeys(
    "bitflags cfg-if chacha20 cpufeatures getrandom libc num-traits proptest "
    "rand rand_core rand_xorshift regex-syntax unarray".split(),
    "MIT OR Apache-2.0",
))
allowed.update({
    "autocfg": "Apache-2.0 OR MIT",
    "core_detect": "MIT/Apache-2.0",
    "r-efi": "MIT OR Apache-2.0 OR LGPL-2.1-or-later",
})
metadata = json.loads(subprocess.check_output(["cargo", "metadata", "--locked", "--format-version", "1"]))
for package in metadata["packages"]:
    if package["id"] in metadata["workspace_members"]:
        continue
    if package["name"] not in allowed or allowed[package["name"]] != package["license"]:
        sys.exit(f"Review dependency {package['name']} ({package['license']}) before distribution.")
