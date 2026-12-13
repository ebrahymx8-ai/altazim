import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createAppCore } from './app-core';
import { createMutableClock } from './adapters';

const DAY_MS = 86_400_000;

describe('Bad Habits: Relapse Intervention & Strict 24h Cooldown (Ticket 05)', () => {
  it('enforces strict 24h cooldown for claimCleanDay and resets on relapse', () => {
    const clock = createMutableClock('2026-12-13T10:00:00Z');
    const db = new DatabaseSync(':memory:');
    const core = createAppCore(db, clock);

    const { user } = core.registerUser({ username: 'salem', password: 'password123' });

    const habit = core.createBadHabit(user.id, {
      name: 'ترك السهر',
      reasons: ['يؤخر صلاة الفجر', 'يقلل التركيز'],
    });
    expect(habit.cleanDays).toBe(0);
    expect(habit.reasons).toEqual(['يؤخر صلاة الفجر', 'يقلل التركيز']);

    // 23:59:59 -> still locked
    clock.advanceMs(DAY_MS - 1000);
    expect(() => core.claimHabitCleanDay(user.id, habit.id)).toThrow();

    // +1s -> exactly 24:00:00 -> unlocked!
    clock.advanceMs(1000);
    const afterClaim = core.claimHabitCleanDay(user.id, habit.id);
    expect(afterClaim.cleanDays).toBe(1);
    expect(afterClaim.bestStreak).toBe(1);

    // Immediately locked again
    expect(() => core.claimHabitCleanDay(user.id, habit.id)).toThrow();

    // Relapse resets cleanDays to 0 and restarts 24h cooldown, keeping bestStreak
    clock.advanceMs(5_000_000);
    const afterRelapse = core.recordHabitRelapse(user.id, habit.id);
    expect(afterRelapse.cleanDays).toBe(0);
    expect(afterRelapse.bestStreak).toBe(1);
    expect(afterRelapse.cooldownStartedAtMs).toBe(clock.now().getTime());
  });
});
