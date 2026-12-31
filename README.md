# Flint & Fission

**[Play free in your browser](https://play.flintandfission.com/)** · [Game manual](https://play.flintandfission.com/manual/) · [Website](https://flintandfission.com/)

Flint & Fission is a single-player real-time strategy game. Start with five citizens on a riverbank and lead a civilization through fourteen epochs, from the Prehistoric Age to the Orbital Age.

[![A riverside settlement with stone halls, timber workshops and fields in autumn](docs/river-district.webp)](https://play.flintandfission.com/)

A gold deposit lies across the river. Do you send workers and an escort, fortify the crossing, or spend the timber on a second settlement? The same ford that matters to your first hunters may one day need air defenses.

Choose your starting and final epochs, customize the map and face up to three computer opponents. The free alpha runs without an account and saves games in your browser.

Choose a founding tradition in **New game** to unlock charters, landmarks and reforms. Open **Economy** beside **Research** to see your choices and civilization history.

Look for ruins along the river. A gold diamond means your Canine Scout can claim the reward. A red diamond means you’ll need to clear the guards first. Choose **Ruin density** in **New game** to change how many appear.

## Run locally

Install [mise](https://mise.jdx.dev/) and review [the prerequisites](docs/developer-guide.md#first-build). From the repository root, run the opening check.

<!-- verify: run -->

```sh
mise trust
mise install --locked
mise run
```

```output
Flint & Fission | Prehistoric Age | 1 Settlement | 5 Citizens | No army
```

Use `mise run play` to open the browser game on macOS or `mise run start` for the terminal edition.

[Developer guide](docs/developer-guide.md) · [Contributing](CONTRIBUTING.md) · [Roadmap](docs/roadmap.md) · [Skirmish reference](docs/skirmish.md)

## License

[MIT](LICENSE) for original project work. See [third-party notices](THIRD_PARTY_NOTICES.md) for dependencies, recordings and art sources.
