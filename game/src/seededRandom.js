// Seeded randomness: every maze, shard and warden spawn is reproducible from one seed,
// so a run can be replayed, tested headlessly, and screenshotted deterministically.

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(random, low, high) {
  return low + Math.floor(random() * (high - low + 1));
}

export function shuffleWithRandom(random, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickSpreadOut(random, candidates, count, minGap) {
  const shuffled = shuffleWithRandom(random, candidates);
  const picked = [];
  for (const cell of shuffled) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= minGap)) picked.push(cell);
  }
  for (const cell of shuffled) {
    if (picked.length >= count) break;
    if (!picked.includes(cell)) picked.push(cell);
  }
  return picked;
}
