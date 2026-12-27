"""Check the production opening in a non-interactive terminal."""
import subprocess

game = subprocess.run(
    ["cargo", "run", "--locked", "--quiet", "--offline"],
    stdin=subprocess.DEVNULL,
    stdout=subprocess.PIPE,
    text=True,
    check=True,
    timeout=60,
)
if game.stdout.strip() != "Flint & Fission | Prehistoric Age | 1 Settlement | 5 Citizens | No army":
    raise SystemExit(f"Unexpected opening: {game.stdout!r}")
