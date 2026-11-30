# Enemy AI

The battle core owns turn timing, live RNG, real swaps and playback frames. It
passes its existing board/combat resolvers through `SimulationRules` and executes
the selected swap itself. AI has no rendering or server dependencies.

| Module | Responsibility |
| --- | --- |
| `index.ts` | Remove live RNG, select the configured strategy and return move diagnostics. |
| `types.ts` | Define public combat input, resolver adapter and strategy contracts. |
| `profiles.ts` | Keep deterministic sample seeds, candidate limits and reply weights. |
| `simulation.ts` | Copy tiles and run shared match/refill rules on hypothetical boards. |
| `evaluation.ts` | Project actual rewards and evaluate one visible player reply. |
| `strategies/greedy.ts` | B selects the best visible reward, including visible cascades. |
| `strategies/tactical.ts` | C samples refills for shortlisted moves and penalizes player replies. |

Map 1 stages 1–4 use B and stages 5–10 use C. All stages share the same
match rewards. A missing policy defaults to B at the battle entry point.

## Invariants

- Search must leave the live board, pets, resources and RNG unchanged. Board
  resolution mutates copied tiles. Combat effects mutate copied combatants.
- A null simulation seed leaves incoming cells empty. An explicit seed uses the
  real refill and deadlock-repair rules on a copy.
- Candidates use the same independent refill seeds. Stable coordinate order
  breaks equal scores so client execution and victory replay agree.
- Healing is scored after the HP cap. Full HP gives zero healing value, while
  HP restored below 40% maximum HP receives additional survival value.
- C searches one player swap after each hypothetical refill. Player skills,
  deliberate switches and later enemy turns require extending the search model.
- Runtime and diagnostics use the same strategy through `inspectEnemyMoves`.
  Its existing exports also support the teaching preview.

## Tuning

Change search budgets in `profiles.ts`, and combat utility in `evaluation.ts`.
The initial C profile keeps three candidates and three refill samples with a
0.35 reply penalty. Candidate filtering also reserves a slot for a move that
removes a visible threat. Benchmark changes and run game-core tests before
shipping because strategy changes affect victory replay.

Add a strategy by implementing `EnemyStrategy`, declaring its policy/profile and
registering it in `index.ts`. Reuse the simulation adapter and evaluator to keep
search behavior aligned with gameplay.
