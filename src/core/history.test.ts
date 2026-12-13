import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createAppCore } from './app-core';
import { createMutableClock } from './adapters';

describe('Commitment History & Streaks (Ticket 06)', () => {
  it('aggregates daily completion counts across Makkah commitment days', () => {
    const clock = createMutableClock('2026-12-13T10:00:00Z');
    const db = new DatabaseSync(':memory:');
    const core = createAppCore(db, clock);

    const { user } = core.registerUser({ username: 'nasser', password: 'password123' });

    core.toggleCheckIn(user.id, 'prayer', 'fajr');
    core.toggleCheckIn(user.id, 'prayer', 'dhuhr');
    core.toggleCheckIn(user.id, 'meal', 'breakfast');

    clock.advanceMs(24 * 60 * 60_000);
    core.toggleCheckIn(user.id, 'prayer', 'fajr');

    const history = core.getCommitmentHistory(user.id, 7);
    expect(history.days).toHaveLength(7);
    const dec13 = history.days.find((d) => d.date === '2026-12-13');
    const dec14 = history.days.find((d) => d.date === '2026-12-14');
    expect(dec13?.prayersCompleted).toBe(2);
    expect(dec13?.mealsCompleted).toBe(1);
    expect(dec14?.prayersCompleted).toBe(1);
  });
});
