// Two-phase solver (Kociemba): phase 1 reaches the <U,D,R2,L2,F2,B2>
// subgroup, phase 2 solves inside it. Search is iterative deepening on the
// total move count with a FIXED node budget per cube -- never the wall clock
// -- so two runs on the same set produce byte-identical output.
import {
  CP, EP, TWIST_MOVE, FLIP_MOVE, SLICE_MOVE, CORN_MOVE, EDGE_MOVE, SLICEP_MOVE,
  TWIST_PRUN, FLIPSLICE_PRUN, TWISTFLIP_PRUN, TWISTSLICE_PRUN, CORN_PRUN, EDGE_PRUN, SLICEP_PRUN,
  SLICE_SOLVED, P2_MOVES, fromFacelets, twistOf, flipOf, sliceOf,
  permToIndex, moveName, invMove,
} from './cube.ts';

// ---- search state (phase 1) ----
const cp = new Array<number>(8);
const ep = new Array<number>(12);
const tcp = new Array<number>(8);
const tep = new Array<number>(12);
let twist = 0, flip = 0, slice = 0;

let nodes = 0;
let nodes1 = 0, nodes2 = 0;
let nodeBudget = 0;
let budgetHit = false;
let p2Abort = false;
let p2Cap = 0;
// Collect mode: p1dfs records subgroup states instead of trying phase 2,
// so the caller can try them best-first (lowest phase-2 lower bound).
let collectMode = false;
const collectList: { path: number[]; lb: number }[] = [];
const p1path = new Array<number>(24);
const p2path = new Array<number>(24);
let solP1 = 0, solP2 = 0;

function apply18(m: number): void {
  for (let i = 0; i < 8; i++) tcp[i] = cp[CP[m][i]];
  for (let i = 0; i < 8; i++) cp[i] = tcp[i];
  for (let i = 0; i < 12; i++) tep[i] = ep[EP[m][i]];
  for (let i = 0; i < 12; i++) ep[i] = tep[i];
  twist = TWIST_MOVE[twist * 18 + m];
  flip = FLIP_MOVE[flip * 18 + m];
  slice = SLICE_MOVE[slice * 18 + m];
}

const isOpposite = (f: number, g: number): boolean => (f + 3) % 6 === g;

// Shortest phase-2 for one subgroup state, by iterative deepening on its
// depth: the first success is the shortest phase-2 for that state, so the
// total found for a phase-1 prefix is its best, not an arbitrary deep dive.
function p2Shortest(corn: number, edge: number, sp: number, limit: number): boolean {
  const lb = Math.max(CORN_PRUN[corn], EDGE_PRUN[edge], SLICEP_PRUN[sp]);
  p2Cap = nodes + 150000;
  p2Abort = false;
  for (let d2 = lb; d2 <= limit; d2++) {
    solP2 = 0;
    if (p2dfs(corn, edge, sp, 0, d2, -1)) { p2Cap = 0; return true; }
    if (budgetHit || p2Abort) { p2Cap = 0; return false; }
  }
  p2Cap = 0;
  return false;
}

// ---- phase 2: IDA* inside the subgroup (10 moves) ----
function p2dfs(corn: number, edge: number, sp: number, depth: number, maxD: number, prevFace: number): boolean {
  if (corn === 0 && edge === 0 && sp === 0) { solP2 = depth; return true; }
  if (depth + Math.max(CORN_PRUN[corn], EDGE_PRUN[edge], SLICEP_PRUN[sp]) > maxD) return false;
  nodes2++;
  if (++nodes > nodeBudget) { budgetHit = true; return false; }
  if (p2Cap > 0 && nodes >= p2Cap) { p2Abort = true; return false; }
  for (let j = 0; j < 10; j++) {
    const f = (P2_MOVES[j] / 3) | 0;
    if (f === prevFace) continue;
    if (prevFace >= 0 && isOpposite(f, prevFace) && f < prevFace) continue;
    p2path[depth] = j;
    if (p2dfs(CORN_MOVE[corn * 10 + j], EDGE_MOVE[edge * 10 + j], SLICEP_MOVE[sp * 10 + j], depth + 1, maxD, f)) return true;
    if (budgetHit || p2Abort) return false;
  }
  return false;
}

// Phase-1 lower bound: the strongest of the three combined projections.
function phase1Bound(): number {
  const a = TWISTFLIP_PRUN[twist * 2048 + flip];
  const b = FLIPSLICE_PRUN[flip * 495 + slice];
  const c = TWISTSLICE_PRUN[twist * 495 + slice];
  return a > b ? (a > c ? a : c) : (b > c ? b : c);
}

// ---- phase 1: IDA* to the subgroup, trying phase 2 at every subgroup node ----
// Phase-2 attempts happen only at depth == maxD1: the d1 loop in solveCube
// tries every depth level in turn, so a subgroup state is attempted exactly
// once, at its shallowest depth.
function p1dfs(depth: number, maxD1: number, maxTotal: number, prevFace: number, doP2: boolean): boolean {
  if (twist === 0 && flip === 0 && slice === SLICE_SOLVED) {
    if (collectMode) {
      if (depth === maxD1) {
        const corn = permToIndex(cp, 8);
        const e8 = [ep[0], ep[1], ep[2], ep[3], ep[4], ep[5], ep[6], ep[7]];
        const edge = permToIndex(e8, 8);
        const s4 = [ep[8] - 8, ep[9] - 8, ep[10] - 8, ep[11] - 8];
        const sp = permToIndex(s4, 4);
        const lb = Math.max(CORN_PRUN[corn], EDGE_PRUN[edge], SLICEP_PRUN[sp]);
        if (depth + lb <= maxTotal) collectList.push({ path: p1path.slice(0, depth), lb });
      }
    } else if (doP2 && depth === maxD1) {
      const corn = permToIndex(cp, 8);
      const e8 = [ep[0], ep[1], ep[2], ep[3], ep[4], ep[5], ep[6], ep[7]];
      const edge = permToIndex(e8, 8);
      const s4 = [ep[8] - 8, ep[9] - 8, ep[10] - 8, ep[11] - 8];
      const sp = permToIndex(s4, 4);
      const lb = Math.max(CORN_PRUN[corn], EDGE_PRUN[edge], SLICEP_PRUN[sp]);
      if (depth + lb <= maxTotal && p2Shortest(corn, edge, sp, maxTotal - depth)) {
        solP1 = depth;
        return true;
      }
      if (budgetHit) return false;
    } else if (!doP2) {
      solP1 = depth;
      return true;
    }
  }
  if (depth === maxD1) return false;
  if (depth + phase1Bound() > maxD1) return false;
  for (let m = 0; m < 18; m++) {
    const f = (m / 3) | 0;
    if (f === prevFace) continue;
    if (prevFace >= 0 && isOpposite(f, prevFace) && f < prevFace) continue;
    nodes1++;
    if (++nodes > nodeBudget) { budgetHit = true; return false; }
    apply18(m);
    p1path[depth] = m;
    if (p1dfs(depth + 1, maxD1, maxTotal, f, doP2)) return true;
    apply18(invMove(m));
    if (budgetHit) return false;
  }
  return false;
}

// ---- orchestration ----
// Fixed work budgets (nodes), identical on every run: determinism by work,
// never by the clock.
const PER_CUBE_BUDGET = 6000000;
const FALLBACK_BUDGET = 8000000;

function loadCube(facelets: string): boolean {
  const c = fromFacelets(facelets);
  if (!c) return false;
  for (let i = 0; i < 8; i++) cp[i] = c.cp[i];
  for (let i = 0; i < 12; i++) ep[i] = c.ep[i];
  twist = twistOf(c.co);
  flip = flipOf(c.eo);
  slice = sliceOf(c.ep);
  return true;
}

function collectSolution(): number[] {
  const out: number[] = [];
  for (let i = 0; i < solP1; i++) out.push(p1path[i]);
  for (let i = 0; i < solP2; i++) out.push(P2_MOVES[p2path[i]]);
  return out;
}

export const STATS: { best: number; nodes: number; fallback: number } = { best: -1, nodes: 0, fallback: 0 };

// Best solution with total <= maxTotal and phase-1 depth <= maxD1Cap.
// Explores every phase-1 level, and at each level tries the subgroup states
// best-first (lowest phase-2 lower bound), keeping the shortest total found.
// Unlike a first-success search, a later level can still beat an early one.
function searchBest(facelets: string, maxTotal: number, maxD1Cap: number): number[] | null {
  let best: number[] | null = null;
  for (let d1 = 0; d1 <= maxD1Cap; d1++) {
    loadCube(facelets);
    solP1 = 0;
    solP2 = 0;
    collectList.length = 0;
    collectMode = true;
    p1dfs(0, d1, maxTotal, -1, true);
    collectMode = false;
    if (budgetHit) break;
    collectList.sort((a, b) => a.lb - b.lb);
    const limit = best ? best.length - 1 : maxTotal;
    let tried = 0;
    for (const st of collectList) {
      if (d1 + st.lb > limit) break; // sorted by lb: nothing later can beat best
      if (tried++ >= 120) break;
      loadCube(facelets);
      for (const m of st.path) apply18(m);
      const corn = permToIndex(cp, 8);
      const e8 = [ep[0], ep[1], ep[2], ep[3], ep[4], ep[5], ep[6], ep[7]];
      const edge = permToIndex(e8, 8);
      const s4 = [ep[8] - 8, ep[9] - 8, ep[10] - 8, ep[11] - 8];
      const sp = permToIndex(s4, 4);
      for (let i = 0; i < d1; i++) p1path[i] = st.path[i];
      solP1 = d1;
      solP2 = 0;
      if (p2Shortest(corn, edge, sp, limit - d1)) best = collectSolution();
      if (budgetHit) break;
    }
    if (budgetHit) break;
  }
  return best;
}

export function solveCube(facelets: string): number[] | null {
  if (!loadCube(facelets)) return null;
  nodes = 0;
  nodes1 = 0;
  nodes2 = 0;
  budgetHit = false;
  nodeBudget = PER_CUBE_BUDGET;
  STATS.best = -1;
  STATS.nodes = 0;
  STATS.fallback = 0;
  // Find the best solution (total <= 22, phase-1 depth <= 11); if none,
  // retry more generously before falling back to the guaranteed route.
  let best: number[] | null = searchBest(facelets, 22, 11);
  if (!best && !budgetHit) best = searchBest(facelets, 24, 11);
  if (best) {
    STATS.best = best.length;
    STATS.nodes = nodes;
    return best;
  }
  // Fallback (guaranteed): any phase-1 prefix (depth <= 12 always exists),
  // then the shortest phase-2 finish (depth <= 18 always exists).
  if (!loadCube(facelets)) return null;
  nodes = 0;
  nodes1 = 0;
  nodes2 = 0;
  budgetHit = false;
  nodeBudget = FALLBACK_BUDGET;
  solP1 = 0;
  solP2 = 0;
  if (!p1dfs(0, 12, 30, -1, false)) return null;
  const p1len = solP1;
  const corn = permToIndex(cp, 8);
  const e8 = [ep[0], ep[1], ep[2], ep[3], ep[4], ep[5], ep[6], ep[7]];
  const edge = permToIndex(e8, 8);
  const s4 = [ep[8] - 8, ep[9] - 8, ep[10] - 8, ep[11] - 8];
  const sp = permToIndex(s4, 4);
  solP1 = p1len;
  if (!p2Shortest(corn, edge, sp, 18)) return null;
  STATS.best = p1len + solP2;
  STATS.nodes = nodes;
  STATS.fallback = nodes;
  return collectSolution();
}

export { moveName };
