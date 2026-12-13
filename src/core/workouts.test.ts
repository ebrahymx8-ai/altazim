import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createAppCore } from './app-core';
import { createMutableClock } from './adapters';
import { parseVideoUrl } from '../lib/video';

describe('Workouts & Video Parser (Ticket 03)', () => {
  it('updates day activity type, manages exercises, and tracks daily exercise check-ins', () => {
    const clock = createMutableClock('2026-12-13T10:00:00Z'); // Sunday in Makkah
    const db = new DatabaseSync(':memory:');
    const core = createAppCore(db, clock);

    const { user } = core.registerUser({ username: 'omar', password: 'password123' });

    core.setWorkoutDayActivity(user.id, 0, 'swimming');
    const created = core.createWorkoutExercise(user.id, {
      dayOfWeek: 0,
      title: 'سباحة حرة 500م',
      activityType: 'swimming',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });

    expect(created.title).toBe('سباحة حرة 500م');

    const updated = core.updateWorkoutExercise(user.id, created.id, {
      title: 'سباحة حرة 800م',
      activityType: 'swimming',
      videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
    });
    expect(updated.title).toBe('سباحة حرة 800م');

    const check = core.toggleCheckIn(user.id, 'exercise', created.id);
    expect(check.completed).toBe(true);

    let dash = core.getDashboardBootstrap(user.id);
    expect(dash.workoutDays.find((d) => d.dayOfWeek === 0)?.activityType).toBe('swimming');
    expect(dash.completedExerciseIds).toContain(created.id);

    core.deleteWorkoutExercise(user.id, created.id);
    dash = core.getDashboardBootstrap(user.id);
    expect(dash.allExercises.some((e) => e.id === created.id)).toBe(false);
  });

  it('parses YouTube watch/short URLs to embed URLs and detects direct MP4', () => {
    expect(parseVideoUrl('https://www.youtube.com/watch?v=abc123XYZ')).toEqual({
      kind: 'youtube',
      embedUrl: 'https://www.youtube.com/embed/abc123XYZ',
      originalUrl: 'https://www.youtube.com/watch?v=abc123XYZ',
    });
    expect(parseVideoUrl('https://youtu.be/xyz789')).toEqual({
      kind: 'youtube',
      embedUrl: 'https://www.youtube.com/embed/xyz789',
      originalUrl: 'https://youtu.be/xyz789',
    });
    expect(parseVideoUrl('https://example.com/demo.mp4')).toEqual({
      kind: 'direct',
      embedUrl: 'https://example.com/demo.mp4',
      originalUrl: 'https://example.com/demo.mp4',
    });
  });
});
