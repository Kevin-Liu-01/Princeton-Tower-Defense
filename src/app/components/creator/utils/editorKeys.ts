// Editor-only identities never enter exported maps or gameplay data.
const keys = new WeakMap<object, number>();
let nextKey = 1;

export function editorKey(item: object): number {
  let key = keys.get(item);
  if (key === undefined) {
    key = nextKey++;
    keys.set(item, key);
  }
  return key;
}

export function keepEditorKey<T extends object>(original: T, updated: T): T {
  keys.set(updated, editorKey(original));
  return updated;
}
