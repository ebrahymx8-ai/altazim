import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Clock } from './adapters';
import { hashPassword, verifyPassword } from './crypto';
import { AppError } from './errors';
import { getMakkahCommitmentDate, getMakkahDayOfWeek } from './makkah-time';
import { initializeSchema } from './schema';
import {
  DEFAULT_MEALS,
  DEFAULT_PRE_PRAYER_MINUTES,
  DEFAULT_SECTION_LAYOUT,
  STARTER_WORKOUT_TEMPLATE,
} from './seed';
import type {
  ActivityType,
  AuthSessionResult,
  ChangePasswordInput,
  DashboardBootstrap,
  LoginUserInput,
  RegisterUserInput,
  SectionLayoutItem,
  ThemeMode,
  UpdatePreferencesInput,
  UserPreferences,
  UserProfile,
  WorkoutDay,
  WorkoutExercise,
} from './types';

interface UserRow {
  id: string;
  username: string;
  username_normalized: string;
  password_hash: string;
  created_at_ms: number;
}

interface PreferencesRow {
  user_id: string;
  theme: ThemeMode;
  pre_prayer_minutes: number;
  prayer_notifications_enabled: number;
  meal_notifications_enabled: number;
  custom_notifications_enabled: number;
  sound_enabled: number;
  breakfast_time: string;
  lunch_time: string;
  dinner_time: string;
  section_layout_json: string;
  updated_at_ms: number;
}

interface WorkoutDayRow {
  id: string;
  user_id: string;
  day_of_week: number;
  activity_type: ActivityType;
}

interface WorkoutExerciseRow {
  id: string;
  user_id: string;
  day_of_week: number;
  title: string;
  activity_type: ActivityType;
  video_url: string;
  sort_order: number;
  created_at_ms: number;
}

const USERNAME_PATTERN = /^[\p{L}\p{N}._-]{3,32}$/u;
const TIME_HHMM_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function normalizeUsername(raw: string): { display: string; normalized: string } {
  const display = raw.trim();
  if (!USERNAME_PATTERN.test(display)) {
    throw new AppError(
      'VALIDATION_ERROR',
      'يجب أن يتكون اسم المستخدم من 3 إلى 32 حرفاً أو رقماً (بدون مسافات).',
      400,
    );
  }
  return {
    display,
    normalized: display.toLowerCase(),
  };
}

function validatePassword(password: string, fieldLabel = 'كلمة المرور'): void {
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    throw new AppError(
      'VALIDATION_ERROR',
      `يجب أن تتكون ${fieldLabel} من 6 أحرف على الأقل.`,
      400,
    );
  }
}

function mapUser(row: UserRow): UserProfile {
  return {
    id: row.id,
    username: row.username,
    createdAtMs: row.created_at_ms,
  };
}

function mapPreferences(row: PreferencesRow): UserPreferences {
  let parsedLayout: SectionLayoutItem[] = DEFAULT_SECTION_LAYOUT;
  try {
    const candidate = JSON.parse(row.section_layout_json) as unknown;
    if (Array.isArray(candidate)) {
      parsedLayout = candidate.filter(
        (item): item is SectionLayoutItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as SectionLayoutItem).key === 'string' &&
          typeof (item as SectionLayoutItem).collapsed === 'boolean',
      );
    }
  } catch {
    parsedLayout = DEFAULT_SECTION_LAYOUT;
  }

  return {
    userId: row.user_id,
    theme: row.theme,
    prePrayerMinutes: row.pre_prayer_minutes,
    prayerNotificationsEnabled: row.prayer_notifications_enabled === 1,
    mealNotificationsEnabled: row.meal_notifications_enabled === 1,
    customNotificationsEnabled: row.custom_notifications_enabled === 1,
    soundEnabled: row.sound_enabled === 1,
    breakfastTime: row.breakfast_time,
    lunchTime: row.lunch_time,
    dinnerTime: row.dinner_time,
    sectionLayout: parsedLayout,
    updatedAtMs: row.updated_at_ms,
  };
}

function mapWorkoutDay(row: WorkoutDayRow): WorkoutDay {
  return {
    id: row.id,
    userId: row.user_id,
    dayOfWeek: row.day_of_week,
    activityType: row.activity_type,
  };
}

function mapWorkoutExercise(row: WorkoutExerciseRow): WorkoutExercise {
  return {
    id: row.id,
    userId: row.user_id,
    dayOfWeek: row.day_of_week,
    title: row.title,
    activityType: row.activity_type,
    videoUrl: row.video_url,
    sortOrder: row.sort_order,
    createdAtMs: row.created_at_ms,
  };
}

export interface AppCore {
  registerUser(input: RegisterUserInput): AuthSessionResult;
  loginUser(input: LoginUserInput): AuthSessionResult;
  changePassword(input: ChangePasswordInput): void;
  getUserSessionData(userId: string): AuthSessionResult;
  updatePreferences(userId: string, patch: UpdatePreferencesInput): UserPreferences;
  getDashboardBootstrap(userId: string): DashboardBootstrap;
}

export function createAppCore(db: DatabaseSync, clock: Clock): AppCore {
  initializeSchema(db);

  function getPreferencesOrThrow(userId: string): UserPreferences {
    const prefRow = db
      .prepare('SELECT * FROM user_preferences WHERE user_id = ?')
      .get(userId) as PreferencesRow | undefined;
    if (!prefRow) {
      throw new AppError('USER_NOT_FOUND', 'المستخدم غير موجود.', 404);
    }
    return mapPreferences(prefRow);
  }

  function getUserOrThrow(userId: string): UserProfile {
    const userRow = db
      .prepare('SELECT id, username, username_normalized, password_hash, created_at_ms FROM users WHERE id = ?')
      .get(userId) as UserRow | undefined;
    if (!userRow) {
      throw new AppError('USER_NOT_FOUND', 'المستخدم غير موجود.', 404);
    }
    return mapUser(userRow);
  }

  function runInTransaction<T>(fn: () => T): T {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return {
    registerUser(input: RegisterUserInput): AuthSessionResult {
      const { display, normalized } = normalizeUsername(input.username);
      validatePassword(input.password);

      const existing = db
        .prepare('SELECT id FROM users WHERE username_normalized = ?')
        .get(normalized) as { id: string } | undefined;
      if (existing) {
        throw new AppError('USERNAME_TAKEN', 'اسم المستخدم مستخدم بالفعل.', 409);
      }

      const nowMs = clock.now().getTime();
      const userId = crypto.randomUUID();
      const passwordHash = hashPassword(input.password);

      runInTransaction(() => {
        db.prepare(
          `INSERT INTO users (id, username, username_normalized, password_hash, created_at_ms)
           VALUES (?, ?, ?, ?, ?)`,
        ).run(userId, display, normalized, passwordHash, nowMs);

        db.prepare(
          `INSERT INTO user_preferences (
            user_id, theme, pre_prayer_minutes,
            prayer_notifications_enabled, meal_notifications_enabled, custom_notifications_enabled,
            sound_enabled, breakfast_time, lunch_time, dinner_time,
            section_layout_json, updated_at_ms
          ) VALUES (?, 'light', ?, 1, 1, 1, 1, ?, ?, ?, ?, ?)`,
        ).run(
          userId,
          DEFAULT_PRE_PRAYER_MINUTES,
          DEFAULT_MEALS.breakfastTime,
          DEFAULT_MEALS.lunchTime,
          DEFAULT_MEALS.dinnerTime,
          JSON.stringify(DEFAULT_SECTION_LAYOUT),
          nowMs,
        );

        const insertDay = db.prepare(
          `INSERT INTO workout_days (id, user_id, day_of_week, activity_type)
           VALUES (?, ?, ?, ?)`,
        );
        const insertExercise = db.prepare(
          `INSERT INTO workout_exercises (
            id, user_id, day_of_week, title, activity_type, video_url, sort_order, created_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        );

        for (const day of STARTER_WORKOUT_TEMPLATE) {
          insertDay.run(crypto.randomUUID(), userId, day.dayOfWeek, day.activityType);
          day.exercises.forEach((ex, index) => {
            insertExercise.run(
              crypto.randomUUID(),
              userId,
              day.dayOfWeek,
              ex.title,
              day.activityType,
              ex.videoUrl,
              index,
              nowMs,
            );
          });
        }
      });

      return {
        user: getUserOrThrow(userId),
        preferences: getPreferencesOrThrow(userId),
      };
    },

    loginUser(input: LoginUserInput): AuthSessionResult {
      const normalized = input.username.trim().toLowerCase();
      if (!normalized || !input.password) {
        throw new AppError('INVALID_CREDENTIALS', 'اسم المستخدم أو كلمة المرور غير صحيحة.', 401);
      }

      const row = db
        .prepare('SELECT * FROM users WHERE username_normalized = ?')
        .get(normalized) as UserRow | undefined;

      if (!row || !verifyPassword(input.password, row.password_hash)) {
        throw new AppError('INVALID_CREDENTIALS', 'اسم المستخدم أو كلمة المرور غير صحيحة.', 401);
      }

      return {
        user: mapUser(row),
        preferences: getPreferencesOrThrow(row.id),
      };
    },

    changePassword(input: ChangePasswordInput): void {
      validatePassword(input.newPassword, 'كلمة المرور الجديدة');

      const row = db
        .prepare('SELECT * FROM users WHERE id = ?')
        .get(input.userId) as UserRow | undefined;
      if (!row) {
        throw new AppError('USER_NOT_FOUND', 'المستخدم غير موجود.', 404);
      }

      if (!verifyPassword(input.currentPassword, row.password_hash)) {
        throw new AppError('INVALID_CURRENT_PASSWORD', 'كلمة المرور الحالية غير صحيحة.', 400);
      }

      const newHash = hashPassword(input.newPassword);
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, input.userId);
    },

    getUserSessionData(userId: string): AuthSessionResult {
      return {
        user: getUserOrThrow(userId),
        preferences: getPreferencesOrThrow(userId),
      };
    },

    updatePreferences(userId: string, patch: UpdatePreferencesInput): UserPreferences {
      const current = getPreferencesOrThrow(userId);
      const nowMs = clock.now().getTime();

      const nextTheme = patch.theme ?? current.theme;
      if (nextTheme !== 'light' && nextTheme !== 'dark') {
        throw new AppError('VALIDATION_ERROR', 'المظهر يجب أن يكون فاتحاً أو داكناً.', 400);
      }

      const nextPrePrayer = patch.prePrayerMinutes ?? current.prePrayerMinutes;
      if (!Number.isInteger(nextPrePrayer) || nextPrePrayer < 1 || nextPrePrayer > 60) {
        throw new AppError('VALIDATION_ERROR', 'دقائق التنبيه قبل الصلاة يجب أن تكون بين 1 و 60.', 400);
      }

      const nextBreakfast = patch.breakfastTime ?? current.breakfastTime;
      const nextLunch = patch.lunchTime ?? current.lunchTime;
      const nextDinner = patch.dinnerTime ?? current.dinnerTime;
      for (const time of [nextBreakfast, nextLunch, nextDinner]) {
        if (!TIME_HHMM_PATTERN.test(time)) {
          throw new AppError('VALIDATION_ERROR', 'صيغة الوقت غير صالحة (المطلوب HH:MM).', 400);
        }
      }

      const nextPrayerNotif = patch.prayerNotificationsEnabled ?? current.prayerNotificationsEnabled;
      const nextMealNotif = patch.mealNotificationsEnabled ?? current.mealNotificationsEnabled;
      const nextCustomNotif = patch.customNotificationsEnabled ?? current.customNotificationsEnabled;
      const nextSound = patch.soundEnabled ?? current.soundEnabled;
      const nextLayout = patch.sectionLayout ?? current.sectionLayout;

      db.prepare(
        `UPDATE user_preferences
         SET theme = ?,
             pre_prayer_minutes = ?,
             prayer_notifications_enabled = ?,
             meal_notifications_enabled = ?,
             custom_notifications_enabled = ?,
             sound_enabled = ?,
             breakfast_time = ?,
             lunch_time = ?,
             dinner_time = ?,
             section_layout_json = ?,
             updated_at_ms = ?
         WHERE user_id = ?`,
      ).run(
        nextTheme,
        nextPrePrayer,
        nextPrayerNotif ? 1 : 0,
        nextMealNotif ? 1 : 0,
        nextCustomNotif ? 1 : 0,
        nextSound ? 1 : 0,
        nextBreakfast,
        nextLunch,
        nextDinner,
        JSON.stringify(nextLayout),
        nowMs,
        userId,
      );

      return getPreferencesOrThrow(userId);
    },

    getDashboardBootstrap(userId: string): DashboardBootstrap {
      const user = getUserOrThrow(userId);
      const preferences = getPreferencesOrThrow(userId);
      const now = clock.now();
      const commitmentDate = getMakkahCommitmentDate(now);
      const makkahDayOfWeek = getMakkahDayOfWeek(now);

      const dayRows = db
        .prepare('SELECT * FROM workout_days WHERE user_id = ? ORDER BY day_of_week ASC')
        .all(userId) as unknown as WorkoutDayRow[];

      const exerciseRows = db
        .prepare(
          'SELECT * FROM workout_exercises WHERE user_id = ? AND day_of_week = ? ORDER BY sort_order ASC',
        )
        .all(userId, makkahDayOfWeek) as unknown as WorkoutExerciseRow[];

      return {
        user,
        preferences,
        commitmentDate,
        makkahDayOfWeek,
        workoutDays: dayRows.map(mapWorkoutDay),
        todayExercises: exerciseRows.map(mapWorkoutExercise),
        meals: [
          { key: 'breakfast', label: 'الفطور', time: preferences.breakfastTime },
          { key: 'lunch', label: 'الغداء', time: preferences.lunchTime },
          { key: 'dinner', label: 'العشاء', time: preferences.dinnerTime },
        ],
      };
    },
  };
}
