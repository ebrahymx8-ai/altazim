import { DatabaseSync } from 'node:sqlite';

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(),
};

export function createFixedClock(isoOrMs: string | number | Date): Clock {
  let currentMs =
    typeof isoOrMs === 'number'
      ? isoOrMs
      : isoOrMs instanceof Date
        ? isoOrMs.getTime()
        : Date.parse(isoOrMs);

  return {
    now: () => new Date(currentMs),
  };
}

export function createMutableClock(initial: string | number | Date): Clock & {
  set(next: string | number | Date): void;
  advanceMs(ms: number): void;
} {
  let currentMs =
    typeof initial === 'number'
      ? initial
      : initial instanceof Date
        ? initial.getTime()
        : Date.parse(initial);

  return {
    now: () => new Date(currentMs),
    set(next) {
      currentMs =
        typeof next === 'number'
          ? next
          : next instanceof Date
            ? next.getTime()
            : Date.parse(next);
    },
    advanceMs(ms) {
      currentMs += ms;
    },
  };
}

export function openMemoryDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  return db;
}
