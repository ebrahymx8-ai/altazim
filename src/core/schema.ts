import type { DatabaseSync } from 'node:sqlite';

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      username_normalized TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
      pre_prayer_minutes INTEGER NOT NULL DEFAULT 15,
      prayer_notifications_enabled INTEGER NOT NULL DEFAULT 1,
      meal_notifications_enabled INTEGER NOT NULL DEFAULT 1,
      custom_notifications_enabled INTEGER NOT NULL DEFAULT 1,
      sound_enabled INTEGER NOT NULL DEFAULT 1,
      breakfast_time TEXT NOT NULL DEFAULT '06:00',
      lunch_time TEXT NOT NULL DEFAULT '14:00',
      dinner_time TEXT NOT NULL DEFAULT '20:00',
      section_layout_json TEXT NOT NULL,
      updated_at_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workout_days (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
      activity_type TEXT NOT NULL CHECK (activity_type IN ('weights', 'cardio', 'rest', 'swimming')),
      UNIQUE(user_id, day_of_week)
    );

    CREATE TABLE IF NOT EXISTS workout_exercises (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
      title TEXT NOT NULL,
      activity_type TEXT NOT NULL CHECK (activity_type IN ('weights', 'cardio', 'rest', 'swimming')),
      video_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS check_ins (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      commitment_date TEXT NOT NULL,
      item_type TEXT NOT NULL CHECK (item_type IN ('prayer', 'exercise', 'meal', 'custom_item')),
      item_key TEXT NOT NULL,
      completed_at_ms INTEGER NOT NULL,
      UNIQUE(user_id, commitment_date, item_type, item_key)
    );

    CREATE TABLE IF NOT EXISTS custom_sections (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT '✨',
      color TEXT NOT NULL DEFAULT 'primary',
      sort_order INTEGER NOT NULL DEFAULT 0,
      collapsed INTEGER NOT NULL DEFAULT 0,
      created_at_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_section_items (
      id TEXT PRIMARY KEY,
      section_id TEXT NOT NULL REFERENCES custom_sections(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      scheduled_time TEXT,
      notification_enabled INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bad_habits (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      reasons_json TEXT NOT NULL,
      clean_days INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      cooldown_started_at_ms INTEGER NOT NULL,
      created_at_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bad_habit_events (
      id TEXT PRIMARY KEY,
      habit_id TEXT NOT NULL REFERENCES bad_habits(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL CHECK (event_type IN ('clean_24h', 'relapse')),
      occurred_at_ms INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_check_ins_user_date
      ON check_ins(user_id, commitment_date);

    CREATE INDEX IF NOT EXISTS idx_workout_exercises_user_day
      ON workout_exercises(user_id, day_of_week, sort_order);

    CREATE INDEX IF NOT EXISTS idx_custom_items_section
      ON custom_section_items(section_id, sort_order);

    CREATE INDEX IF NOT EXISTS idx_bad_habit_events_habit
      ON bad_habit_events(habit_id, occurred_at_ms);
  `);
}
