# 023 · Test game rules at the simulation boundary

The simulation owner maintains the optional balance runner and checkpoint
comparisons. The browser owner maintains the exploratory specification.
The [experiment guide](../experiments.md) describes the operator interface.
The game continues to own all simulation state. The test page exposes only
a sampled verdict through a DOM attribute. Remove the optional tasks, dev
dependencies and CI pilot to reverse this decision.

## Methods considered

- [Deterministic Harness](https://github.com/spugachev/deterministic-harness)
  layers independent checks according to failure cost. Adopt seeded simulation,
  checkpoint comparison, input shrinking and bounded enumeration. A generated
  service scaffold would duplicate our existing fixed-step engine. Race detectors
  and scheduler exploration become more relevant with parallel simulation.
- [Bombadil](https://antithesishq.github.io/bombadil/) tests action combinations.
  A forced invalid snapshot must trip the browser property. Keep explicit
  screenshots and geometry checks for errors a state observer cannot see.
- [Verus](https://verus-lang.github.io/verus/guide/) can prove a specified
  postcondition for supported Rust using SMT. First candidate is the refund
  function, with bounds on payment and duration and a proof that intermediate
  multiplication fits. Verify the same executable implementation before relying
  on a proof. The current catalog test covers a finite domain only.
- [Kani](https://github.com/model-checking/kani) is a candidate for bounded
  checks of cancellation and ledger arithmetic before adopting annotations
  throughout the engine. Bound loops and state size explicitly. Check payment
  conservation even when the same cancel command arrives twice.
- [Specular](https://github.com/specular-org/Specular) targets concurrent and
  distributed protocols through agent-generated TLA+ models. Revisit for
  multiplayer command deduplication, disconnects and reconnects. A useful
  first invariant is at most one debit per accepted order across host retries.
  Compare model counterexamples to actual game traces before filing a bug.
- [Aeneas](https://github.com/AeneasVerif/aeneas) translates Rust through Charon
  to functional definitions for proof assistants. A small isolated integer
  ledger would be a better initial target than the whole simulation with
  floating-point paths, complex borrows and browser integration. Budget for
  maintaining translations and proofs as game rules change.

No formal verifier is required by this decision. Introduce one when a small
stable subsystem has a precise contract, a maintainer and a reproducible check.
