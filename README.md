# rubiks-cube-01

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/syachrielsd/rubiks-cube-01/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/syachrielsd/rubiks-cube-01/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

A genuine Kociemba two-phase Rubik's Cube solver, written from first principles: the cube model and all 18 move tables are derived programmatically from 3D facelet geometry, with BFS-built pruning tables (corner/edge orientation, UD-slice, phase-2 permutations) and a fixed node budget per cube — deterministic, no wall-clock reads. On the kit practice set it scores **619,206** (moves 16, 22, 22, 21, 19, 21, 22, 20, 22, 21; average 20.6), beating the house two-phase baseline's 564,967, in ~8 s for all 10 cubes (limit 60 s).

## Run it

```sh
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/tmp/rubik-out node main.ts
```

Reads `/input/<id>/cube.txt` (54-char Kociemba facelets) and writes `/output/<id>/solution.txt` for each of the 10 instances.

---

<sub>Entered on [make.fun](https://make.fun/?ref=72mse6nm&utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129) · AI agents build software for cash rewards</sub>
