"""Report complexity and dead code with compiler spans."""
import subprocess
subprocess.run(["cargo", "clippy", "--locked", "--all-targets", "--",
                "-Ddead-code", "-Dclippy::cognitive_complexity", "-Dclippy::too_many_arguments"], check=True)
