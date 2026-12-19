import type {
  Effect,
  Enemy,
  Hero,
  Projectile,
  Spell,
  Tower,
  Troop,
} from "../types";
import { TowerBuffs } from "./towerBuffs";

type Update<T> = T | ((previous: T) => T);

function slot<T>(initial: T, changed: () => void) {
  // Death callbacks can spawn Hex Ward ghosts in the very list being filtered.
  const pending: Update<T>[] = [];
  let writing = false;
  const state = {
    current: initial,
    set(action: Update<T>) {
      if (writing) {
        pending.push(action);
        return;
      }
      const previous = state.current;
      writing = true;
      try {
        apply(action);
        for (const queued of pending) {
          apply(queued);
        }
      } finally {
        pending.length = 0;
        writing = false;
      }
      if (previous !== state.current) {
        changed();
      }
    },
  };
  function apply(action: Update<T>) {
    state.current =
      typeof action === "function"
        ? (action as (previous: T) => T)(state.current)
        : action;
  }
  return state;
}

function collection<T extends { id: string }>(changed: () => void) {
  const state = slot<T[]>([], changed);
  return Object.assign(state, {
    addItem: (item: T) => state.set((prev) => [...prev, item]),
    addItems(items: T[]) {
      if (items.length) {
        state.set((prev) => [...prev, ...items]);
      }
    },
    clearItems: () => state.set([]),
    removeWhere: (predicate: (item: T) => boolean) =>
      state.set((prev) => prev.filter((item) => !predicate(item))),
    removeById: (id: string) =>
      state.set((prev) => prev.filter((item) => item.id !== id)),
  });
}

const HUD_INTERVAL_MS = 1000 / 20;
const canvasOnly = () => {};

/** One store per game. Mutations run once, in order, never in a React updater.
 * The canvas reads live slots; React subscribes to coherent HUD snapshots. */
export function createBattleStore() {
  const listeners = new Set<() => void>();
  let inTick = false;
  let dirty = false;
  let lastPublish = -Infinity;

  function changed() {
    dirty = true;
    if (!inTick) {
      publish();
    }
  }

  const towers = collection<Tower>(changed);
  const enemies = collection<Enemy>(changed);
  const troops = collection<Troop>(changed);
  const hero = slot<Hero | null>(null, changed);
  const spells = slot<Spell[]>([], changed);
  const read = () => ({
    enemies: enemies.current,
    hero: hero.current,
    spells: spells.current,
    towers: towers.current,
    troops: troops.current,
  });
  let snapshot = read();
  function publish() {
    snapshot = read();
    dirty = false;
    for (const notify of listeners) {
      notify();
    }
  }

  return {
    towerBuffs: new TowerBuffs(),
    towers,
    troops,
    enemies,
    hero,
    spells,
    effects: collection<Effect>(canvasOnly),
    projectiles: collection<Projectile>(canvasOnly),
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    getSnapshot: () => snapshot,
    tick(now: number, update: () => void) {
      inTick = true;
      try {
        update();
      } finally {
        inTick = false;
      }
      // Health and combat changes drive automatic hero abilities.
      const h = hero.current;
      if (
        dirty &&
        (now - lastPublish >= HUD_INTERVAL_MS ||
          h?.hp !== snapshot.hero?.hp ||
          h?.dead !== snapshot.hero?.dead ||
          h?.abilityReady !== snapshot.hero?.abilityReady ||
          h?.aggroTarget !== snapshot.hero?.aggroTarget)
      ) {
        lastPublish = now;
        publish();
      }
    },
    flush() {
      if (dirty) {
        publish();
      }
    },
  };
}
