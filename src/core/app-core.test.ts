import { describe, expect, it } from 'vitest';
import { createFixedClock, createMutableClock, openMemoryDatabase } from './adapters';
import { createAppCore } from './app-core';
import { AppError } from './errors';

describe('AppCore Seam — Auth, Seed & Preferences', () => {
  it('registers a new user with username and password and seeds default preferences, 7 workout days, and 3 meals', () => {
    const db = openMemoryDatabase();
    const clock = createFixedClock('2026-12-13T18:00:00.000Z'); // 21:00 Riyadh (Sunday)
    const core = createAppCore(db, clock);

    const registered = core.registerUser({
      username: 'Ibrahim',
      password: 'Password123',
    });

    expect(registered.user.username).toBe('Ibrahim');
    expect(registered.user.id).toBeTruthy();
    expect(registered.preferences.theme).toBe('light');
    expect(registered.preferences.prePrayerMinutes).toBe(15);
    expect(registered.preferences.breakfastTime).toBe('06:00');
    expect(registered.preferences.lunchTime).toBe('14:00');
    expect(registered.preferences.dinnerTime).toBe('20:00');
    expect(registered.preferences.sectionLayout.map((s) => s.key)).toEqual([
      'prayer',
      'sport',
      'meals',
      'habits',
    ]);

    const dashboard = core.getDashboardBootstrap(registered.user.id);
    expect(dashboard.commitmentDate).toBe('2026-12-13');
    expect(dashboard.makkahDayOfWeek).toBe(0); // Sunday
    expect(dashboard.workoutDays).toHaveLength(7);
    expect(dashboard.meals).toEqual([
      { key: 'breakfast', label: 'الفطور', time: '06:00', completed: false },
      { key: 'lunch', label: 'الغداء', time: '14:00', completed: false },
      { key: 'dinner', label: 'العشاء', time: '20:00', completed: false },
    ]);
    expect(dashboard.todayExercises.length).toBeGreaterThan(0);
    for (const exercise of dashboard.todayExercises) {
      expect(exercise.videoUrl).toMatch(/^https:\/\//);
    }
  });

  it('rejects duplicate usernames case-insensitively and validates input', () => {
    const db = openMemoryDatabase();
    const core = createAppCore(db, createFixedClock('2026-12-13T10:00:00.000Z'));

    core.registerUser({ username: 'Ahmed_99', password: 'secret123' });

    expect(() =>
      core.registerUser({ username: 'ahmed_99', password: 'anotherPassword' }),
    ).toThrowError(AppError);

    try {
      core.registerUser({ username: 'ahmed_99', password: 'anotherPassword' });
    } catch (err) {
      expect((err as AppError).code).toBe('USERNAME_TAKEN');
    }

    expect(() => core.registerUser({ username: 'ab', password: 'secret123' })).toThrowError(
      AppError,
    );
    expect(() => core.registerUser({ username: 'valid_user', password: '123' })).toThrowError(
      AppError,
    );
  });

  it('authenticates registered users case-insensitively and rejects invalid credentials', () => {
    const db = openMemoryDatabase();
    const core = createAppCore(db, createFixedClock('2026-12-13T10:00:00.000Z'));

    const created = core.registerUser({ username: 'Omar', password: 'MyStrongPassword' });

    const loggedIn = core.loginUser({ username: 'omar', password: 'MyStrongPassword' });
    expect(loggedIn.user.id).toBe(created.user.id);
    expect(loggedIn.user.username).toBe('Omar');

    expect(() =>
      core.loginUser({ username: 'omar', password: 'WrongPassword' }),
    ).toThrowError(AppError);
    expect(() =>
      core.loginUser({ username: 'unknown', password: 'MyStrongPassword' }),
    ).toThrowError(AppError);
  });

  it('changes password after verifying current password, invalidates old password, and accepts new password', () => {
    const db = openMemoryDatabase();
    const core = createAppCore(db, createFixedClock('2026-12-13T10:00:00.000Z'));

    const { user } = core.registerUser({ username: 'Salim', password: 'OldPassword1' });

    expect(() =>
      core.changePassword({
        userId: user.id,
        currentPassword: 'WrongCurrentPassword',
        newPassword: 'NewPassword2',
      }),
    ).toThrowError(AppError);

    core.changePassword({
      userId: user.id,
      currentPassword: 'OldPassword1',
      newPassword: 'NewPassword2',
    });

    expect(() =>
      core.loginUser({ username: 'Salim', password: 'OldPassword1' }),
    ).toThrowError(AppError);

    const loggedIn = core.loginUser({ username: 'Salim', password: 'NewPassword2' });
    expect(loggedIn.user.id).toBe(user.id);
  });

  it('persists theme toggle and notification/meal preferences in SQLite', () => {
    const db = openMemoryDatabase();
    const clock = createMutableClock('2026-12-13T10:00:00.000Z');
    const core = createAppCore(db, clock);

    const { user } = core.registerUser({ username: 'Noura', password: 'Password123' });

    clock.advanceMs(5000);
    const updated = core.updatePreferences(user.id, {
      theme: 'dark',
      prePrayerMinutes: 20,
      breakfastTime: '06:30',
      soundEnabled: false,
    });

    expect(updated.theme).toBe('dark');
    expect(updated.prePrayerMinutes).toBe(20);
    expect(updated.breakfastTime).toBe('06:30');
    expect(updated.soundEnabled).toBe(false);

    // Re-create core over the same DB to verify persistence
    const reloadedCore = createAppCore(db, clock);
    const session = reloadedCore.getUserSessionData(user.id);
    expect(session.preferences.theme).toBe('dark');
    expect(session.preferences.prePrayerMinutes).toBe(20);
    expect(session.preferences.breakfastTime).toBe('06:30');
    expect(session.preferences.soundEnabled).toBe(false);
  });

  it('computes Makkah commitment date and weekday deterministically across midnight UTC+3', () => {
    const db = openMemoryDatabase();
    const clock = createMutableClock('2026-12-13T20:59:59.000Z'); // 23:59:59 Riyadh (Sunday)
    const core = createAppCore(db, clock);

    const { user } = core.registerUser({ username: 'Zayd', password: 'Password123' });

    const beforeMidnight = core.getDashboardBootstrap(user.id);
    expect(beforeMidnight.commitmentDate).toBe('2026-12-13');
    expect(beforeMidnight.makkahDayOfWeek).toBe(0); // Sunday

    clock.advanceMs(2000); // 2026-12-13T21:00:01Z -> 00:00:01 Riyadh on 2026-12-14 (Monday)
    const afterMidnight = core.getDashboardBootstrap(user.id);
    expect(afterMidnight.commitmentDate).toBe('2026-12-14');
    expect(afterMidnight.makkahDayOfWeek).toBe(1); // Monday
  });
});
