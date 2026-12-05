import data from "./data.mjs";

const bits = Object.fromEntries(Object.keys(data.dwell).map((id, index) => [id, 1 << index]));
const count = (mask) => mask.toString(2).replaceAll("0", "").length;
const compare = (a, b) => a.time - b.time || a.place - b.place || a.mask - b.mask;

export function solve({ budget, start, end, required }) {
  const requiredMask = required.reduce((mask, id) => mask | bits[id], 0);
  const key = (place, mask) => place + ":" + mask;
  const first = { place: start, mask: 0, time: 0, parent: null };
  const best = new Map([[key(start, 0), first]]);
  const queue = [first];

  function relax(place, mask, time, parent) {
    const id = key(place, mask);
    if (time > budget || time >= (best.get(id)?.time ?? Infinity)) return;
    const next = { place, mask, time, parent };
    best.set(id, next);
    queue.push(next);
  }

  while (queue.length) {
    queue.sort((a, b) => compare(b, a));
    const current = queue.pop();
    const { place, mask, time } = current;
    if (current !== best.get(key(place, mask))) continue;

    for (const [neighbor, duration] of Object.entries(data.network[place])) {
      relax(Number(neighbor), mask, time + duration, current);
    }
    if (bits[place] && !(mask & bits[place])) {
      relax(place, mask | bits[place], time + data.dwell[place], current);
    }
  }

  const candidates = [...best.values()].filter(
    ({ place, mask }) => place === end && (mask & requiredMask) === requiredMask,
  );
  candidates.sort((a, b) => count(b.mask) - count(a.mask) || compare(a, b));
  if (!candidates.length) return null;

  const path = [];
  for (let state = candidates[0]; state.parent; state = state.parent) path.push(state);
  const steps = [{ place: start, from: null, walk: 0, dwell: 0, visit: false, elapsed: 0 }];
  for (const state of path.reverse()) {
    const { place, time, mask, parent } = state;
    if (mask !== parent.mask) {
      Object.assign(steps.at(-1), { dwell: data.dwell[place], visit: true, elapsed: time });
    } else {
      steps.push({ place, from: parent.place, walk: time - parent.time, dwell: 0,
        visit: false, elapsed: time });
    }
  }
  return {
    steps,
    stops: steps.filter((step) => step.visit).map((step) => step.place),
    walk: steps.reduce((sum, step) => sum + step.walk, 0),
    dwell: steps.reduce((sum, step) => sum + step.dwell, 0),
    total: candidates[0].time,
  };
}
