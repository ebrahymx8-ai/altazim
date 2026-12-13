import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createAppCore } from './app-core';
import { createMutableClock } from './adapters';
import { getMakkahPrayerSchedule } from './prayers';

describe('Makkah Prayers & Daily Check-ins (Ticket 02)', () => {
  it('computes 5 Makkah prayers locally using Umm al-Qura without network calls', () => {
    const noonMakkah = new Date('2026-12-13T09:00:00Z'); // 12:00 Asia/Riyadh
    const schedule = getMakkahPrayerSchedule(noonMakkah);

    expect(schedule.prayers).toHaveLength(5);
    expect(schedule.prayers.map((p) => p.key)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(schedule.prayers[0].timestampMs).toBeLessThan(schedule.prayers[1].timestampMs);
    expect(schedule.prayers[1].timestampMs).toBeLessThan(schedule.prayers[4].timestampMs);
    expect(schedule.nextPrayer.key).toBe('dhuhr');
  });

  it('toggles prayer check-in and resets automatically when Makkah commitment day advances', () => {
    const clock = createMutableClock('2026-12-13T20:50:00Z'); // 23:50 Asia/Riyadh (Dec 13)
    const db = new DatabaseSync(':memory:');
    const core = createAppCore(db, clock);

    const { user } = core.registerUser({ username: 'ali', password: 'password123' });

    const first = core.toggleCheckIn(user.id, 'prayer', 'fajr');
    expect(first.completed).toBe(true);
    expect(first.commitmentDate).toBe('2026-12-13');

    let dash = core.getDashboardBootstrap(user.id);
    expect(dash.prayers.find((p) => p.key === 'fajr')?.completed).toBe(true);

    // Jump 20 minutes forward -> 00:10 Asia/Riyadh (Dec 14)
    clock.advanceMs(20 * 60_000);
    dash = core.getDashboardBootstrap(user.id);
    expect(dash.commitmentDate).toBe('2026-12-14');
    expect(dash.prayers.find((p) => p.key === 'fajr')?.completed).toBe(false);

    // Undo toggle works on the new day
    core.toggleCheckIn(user.id, 'prayer', 'fajr');
    expect(core.getDashboardBootstrap(user.id).prayers.find((p) => p.key === 'fajr')?.completed).toBe(true);
    core.toggleCheckIn(user.id, 'prayer', 'fajr');
    expect(core.getDashboardBootstrap(user.id).prayers.find((p) => p.key === 'fajr')?.completed).toBe(false);
  });
});
