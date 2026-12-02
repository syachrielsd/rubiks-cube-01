// Rubik's Cube solver entry: one run answers all 10 instances of a set.
// Reads /input/<id>/cube.txt (54-char Kociemba facelets), writes
// /output/<id>/solution.txt (moves separated by spaces, half-turn metric).
// Deterministic: the search budgets fixed node counts, never the clock.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { solveCube, moveName } from './solve.ts';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

for (const id of readdirSync(I).sort()) {
  const s = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(s);
  const text = (moves ?? []).map(moveName).join(' ');
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), text + '\n');
}
