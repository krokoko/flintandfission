# 024 · Use Kani for the first payment proofs

The simulation owner maintains the shared [payment rules](../../src/payments.rs).
The quality owner maintains their [Kani harnesses](../../proofs/payments.rs).
This supersedes the tool deferral in [023](023-simulation-testing.md).
The browser and simulation retain their existing runtime dependencies.

## Comparison

| Decision factor | Kani | Verus |
|---|---|---|
| Specification | Harness calls production Rust with symbolic inputs, assumptions and assertions | Developers write preconditions, postconditions, invariants and proof code |
| Best Flint & Fission fit | Small finite transitions with machine integers and failure paths | Stable reusable contracts that must hold through arbitrary iterations |
| Proof boundary | All inputs in the modeled domain, subject to modeling and unwinding limits | Executions covered by the specification, supported language subset and trusted dependencies |
| Cost of change | Rerun harnesses when code or catalogs change. Check for missing domains and over-restrictive assumptions | Maintain specifications and supporting lemmas alongside implementations |
| Primary scaling risk | Branching, symbolic division, heap size and loop unwinding | Solver guidance, unsupported constructs and nonlinear arithmetic |

[Kani symbolic variables](https://model-checking.github.io/kani/tutorial-nondeterministic-variables.html)
let us call the exact implementation from a small standalone crate. Each harness
is loop-free. Keep [unwinding checks](https://model-checking.github.io/kani/tutorial-loop-unwinding.html)
enabled if loops enter these functions. Never suppress overflow checks to improve runtime.

[Verus](https://verus-lang.github.io/verus/guide/) is attractive for proving
a general invariant over an arbitrary sequence of deposits, debits and refunds.
For example, a ledger could specify that every reported balance equals the
opening stock plus deposits minus authorized spending plus unique refunds.
This requires a transaction identity and a precise account of free orders,
capacity overflow and migration. A separate verified copy could drift from
game code. Revisit when that ledger exists and can itself be verified.
The refund formula multiplies variable operands and divides by a variable
duration. Budget for [nonlinear proof guidance](https://verus-lang.github.io/verus/guide/nonlinear.html).

## Evidence and limits

- Reservation covers nonnegative signed 32-bit prices and stocks. Paid orders
  require sufficient stock. Free orders also cover empty inventories. The proof checks the
  price split and arithmetic. Real queue mutation remains an integration test.
- Construction covers payments from 0 through 1,024 per resource and every
  unsigned 32-bit remaining value with a 100-point duration. A native check
  ties the catalog ceiling to that domain and independently checks rounding.
- Epoch proofs cover all 13 payable transitions. A valid timer releases its
  quote once. Inactive or oversized timers and incorrect quotes cannot change
  the timer. These proofs do not establish that a caller chose the correct
  civilization or credited a refund exactly once. The command model exercises
  those effects in the real engine.
- Removing the timer reset in an isolated copy fails the single-use proof.
  A successful proof depends on the assumptions and the Rust-to-CBMC translation.
  Unsupported code must fail verification. Avoid substituting mock arithmetic.

Remove the Kani gate and its task references if the pinned toolchain becomes
unmaintainable. Keep the native catalog, command model and replay tests.
