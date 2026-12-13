import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createAppCore } from './app-core';
import { createMutableClock } from './adapters';

describe('Meals & Custom Sections (Ticket 04)', () => {
  it('tracks meal check-ins and manages custom sections with daily reset', () => {
    const clock = createMutableClock('2026-12-13T10:00:00Z');
    const db = new DatabaseSync(':memory:');
    const core = createAppCore(db, clock);

    const { user } = core.registerUser({ username: 'fahad', password: 'password123' });

    core.toggleCheckIn(user.id, 'meal', 'breakfast');
    const sec = core.createCustomSection(user.id, { title: 'الأذكار والقراءة' });
    const item = core.createCustomItem(user.id, {
      sectionId: sec.id,
      title: 'أذكار الصباح',
      scheduledTime: '06:15',
      notifyEnabled: true,
    });
    core.toggleCheckIn(user.id, 'custom_item', item.id);

    let dash = core.getDashboardBootstrap(user.id);
    expect(dash.meals.find((m) => m.key === 'breakfast')?.completed).toBe(true);
    expect(dash.customSections).toHaveLength(1);
    expect(dash.customSections[0].items[0].completed).toBe(true);

    // Advance to next Makkah day
    clock.advanceMs(24 * 60 * 60_000);
    dash = core.getDashboardBootstrap(user.id);
    expect(dash.meals.find((m) => m.key === 'breakfast')?.completed).toBe(false);
    expect(dash.customSections[0].items[0].completed).toBe(false);

    core.deleteCustomItem(user.id, item.id);
    core.deleteCustomSection(user.id, sec.id);
    dash = core.getDashboardBootstrap(user.id);
    expect(dash.customSections).toHaveLength(0);
  });
});
