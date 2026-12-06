/** Move the element at `from` to index `to` and return a new array. */
export function arrayMove<T>(list: readonly T[], from: number, to: number): T[] {
  const copy = list.slice();
  if (from === to || from < 0 || to < 0 || from >= copy.length || to >= copy.length) return copy;
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved);
  return copy;
}

interface Ordered {
  id: string;
  order: number;
}

/**
 * Reorder inside a group. `group` is the subset of items that share a list
 * (a packing category, or one day of the itinerary). Returns only the items whose
 * `order` changed, so callers persist the minimum.
 */
export function reorderGroup<T extends Ordered>(group: readonly T[], activeId: string, overId: string): T[] {
  const sorted = group.slice().sort((a, b) => a.order - b.order);
  const from = sorted.findIndex((i) => i.id === activeId);
  const to = sorted.findIndex((i) => i.id === overId);
  if (from < 0 || to < 0 || from === to) return [];
  // Reuse the group's own order slots so interleaved items from other groups keep their place.
  const slots = sorted.map((i) => i.order);
  const moved = arrayMove(sorted, from, to);
  const changed: T[] = [];
  moved.forEach((item, idx) => {
    if (item.order !== slots[idx]) changed.push({ ...item, order: slots[idx] });
  });
  return changed;
}

/** Move one step up (-1) or down (+1); the keyboard / button alternative to dragging. */
export function stepGroup<T extends Ordered>(group: readonly T[], id: string, dir: -1 | 1): T[] {
  const sorted = group.slice().sort((a, b) => a.order - b.order);
  const i = sorted.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= sorted.length) return [];
  return reorderGroup(group, id, sorted[j].id);
}
