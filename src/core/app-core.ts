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
import { getMakkahPrayerSchedule } from './prayers';
import type {
  ActivityType,
  AuthSessionResult,
  BadHabit,
  ChangePasswordInput,
  CheckInItemType,
  CommitmentHistory,
  CustomSection,
  CustomSectionItem,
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
  toggleCheckIn(
    userId: string,
    itemType: CheckInItemType,
    itemKey: string,
  ): { completed: boolean; commitmentDate: string };
  setWorkoutDayActivity(userId: string, dayOfWeek: number, activityType: ActivityType): WorkoutDay;
  createWorkoutExercise(
    userId: string,
    input: { dayOfWeek: number; title: string; activityType: ActivityType; videoUrl: string },
  ): WorkoutExercise;
  updateWorkoutExercise(
    userId: string,
    exerciseId: string,
    input: { title: string; activityType: ActivityType; videoUrl: string },
  ): WorkoutExercise;
  deleteWorkoutExercise(userId: string, exerciseId: string): void;
  createBadHabit(userId: string, input: { name: string; reasons: string[] }): BadHabit;
  deleteBadHabit(userId: string, habitId: string): void;
  claimHabitCleanDay(userId: string, habitId: string): BadHabit;
  recordHabitRelapse(userId: string, habitId: string): BadHabit;
  createCustomSection(userId: string, input: { title: string }): CustomSection;
  deleteCustomSection(userId: string, sectionId: string): void;
  createCustomItem(
    userId: string,
    input: {
      sectionId: string;
      title: string;
      scheduledTime?: string | null;
      notifyEnabled?: boolean;
    },
  ): CustomSectionItem;
  deleteCustomItem(userId: string, itemId: string): void;
  getCommitmentHistory(userId: string, days?: number): CommitmentHistory;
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

      const allExerciseRows = db
        .prepare(
          'SELECT * FROM workout_exercises WHERE user_id = ? ORDER BY day_of_week ASC, sort_order ASC',
        )
        .all(userId) as unknown as WorkoutExerciseRow[];

      const prayerSchedule = getMakkahPrayerSchedule(now);
      const checkInRows = db
        .prepare(
          'SELECT item_type, item_key FROM check_ins WHERE user_id = ? AND commitment_date = ?',
        )
        .all(userId, commitmentDate) as unknown as Array<{ item_type: string; item_key: string }>;

      const completedSet = new Set(checkInRows.map((r) => `${r.item_type}:${r.item_key}`));
      const completedExerciseIds = checkInRows
        .filter((r) => r.item_type === 'exercise')
        .map((r) => r.item_key);

      const habitRows = db
        .prepare('SELECT * FROM bad_habits WHERE user_id = ? ORDER BY created_at_ms ASC')
        .all(userId) as unknown as Array<{
          id: string;
          user_id: string;
          name: string;
          reasons_json: string;
          clean_days: number;
          best_streak: number;
          cooldown_started_at_ms: number;
          created_at_ms: number;
        }>;

      const badHabits: BadHabit[] = habitRows.map((h) => ({
        id: h.id,
        userId: h.user_id,
        name: h.name,
        reasons: JSON.parse(h.reasons_json) as string[],
        cleanDays: h.clean_days,
        bestStreak: h.best_streak,
        cooldownStartedAtMs: h.cooldown_started_at_ms,
        createdAtMs: h.created_at_ms,
      }));

      const customSectionRows = db
        .prepare('SELECT * FROM custom_sections WHERE user_id = ? ORDER BY sort_order ASC, created_at_ms ASC')
        .all(userId) as unknown as Array<{
          id: string;
          user_id: string;
          title: string;
          sort_order: number;
        }>;

      const customItemRows = db
        .prepare(
          'SELECT * FROM custom_section_items WHERE user_id = ? ORDER BY sort_order ASC, created_at_ms ASC',
        )
        .all(userId) as unknown as Array<{
          id: string;
          section_id: string;
          title: string;
          scheduled_time: string | null;
          notification_enabled: number;
          sort_order: number;
        }>;

      const customSections: CustomSection[] = customSectionRows.map((sec) => ({
        id: sec.id,
        userId: sec.user_id,
        title: sec.title,
        sortOrder: sec.sort_order,
        items: customItemRows
          .filter((it) => it.section_id === sec.id)
          .map((it) => ({
            id: it.id,
            sectionId: it.section_id,
            title: it.title,
            scheduledTime: it.scheduled_time,
            notifyEnabled: Boolean(it.notification_enabled),
            sortOrder: it.sort_order,
            completed: completedSet.has(`custom_item:${it.id}`),
          })),
      }));

      return {
        user,
        preferences,
        commitmentDate,
        makkahDayOfWeek,
        prayers: prayerSchedule.prayers.map((p) => ({
          ...p,
          completed: completedSet.has(`prayer:${p.key}`),
        })),
        nextPrayer: prayerSchedule.nextPrayer,
        workoutDays: dayRows.map(mapWorkoutDay),
        todayExercises: exerciseRows.map(mapWorkoutExercise),
        allExercises: allExerciseRows.map(mapWorkoutExercise),
        completedExerciseIds,
        badHabits,
        customSections,
        meals: [
          {
            key: 'breakfast',
            label: 'الفطور',
            time: preferences.breakfastTime,
            completed: completedSet.has('meal:breakfast'),
          },
          {
            key: 'lunch',
            label: 'الغداء',
            time: preferences.lunchTime,
            completed: completedSet.has('meal:lunch'),
          },
          {
            key: 'dinner',
            label: 'العشاء',
            time: preferences.dinnerTime,
            completed: completedSet.has('meal:dinner'),
          },
        ],
      };
    },

    toggleCheckIn(
      userId: string,
      itemType: CheckInItemType,
      itemKey: string,
    ): { completed: boolean; commitmentDate: string } {
      getUserOrThrow(userId);
      const now = clock.now();
      const commitmentDate = getMakkahCommitmentDate(now);

      const existing = db
        .prepare(
          'SELECT id FROM check_ins WHERE user_id = ? AND item_type = ? AND item_key = ? AND commitment_date = ?',
        )
        .get(userId, itemType, itemKey, commitmentDate) as { id: string } | undefined;

      if (existing) {
        db.prepare('DELETE FROM check_ins WHERE id = ?').run(existing.id);
        return { completed: false, commitmentDate };
      }

      db.prepare(
        'INSERT INTO check_ins (id, user_id, item_type, item_key, commitment_date, completed_at_ms) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(crypto.randomUUID(), userId, itemType, itemKey, commitmentDate, now.getTime());

      return { completed: true, commitmentDate };
    },

    setWorkoutDayActivity(
      userId: string,
      dayOfWeek: number,
      activityType: ActivityType,
    ): WorkoutDay {
      getUserOrThrow(userId);
      if (dayOfWeek < 0 || dayOfWeek > 6) {
        throw new AppError('INVALID_DAY', 'يوم الأسبوع غير صالح.', 400);
      }
      db.prepare(
        'UPDATE workout_days SET activity_type = ? WHERE user_id = ? AND day_of_week = ?',
      ).run(activityType, userId, dayOfWeek);

      const row = db
        .prepare('SELECT * FROM workout_days WHERE user_id = ? AND day_of_week = ?')
        .get(userId, dayOfWeek) as WorkoutDayRow | undefined;
      if (!row) {
        throw new AppError('DAY_NOT_FOUND', 'اليوم غير موجود.', 404);
      }
      return mapWorkoutDay(row);
    },

    createWorkoutExercise(
      userId: string,
      input: { dayOfWeek: number; title: string; activityType: ActivityType; videoUrl: string },
    ): WorkoutExercise {
      getUserOrThrow(userId);
      const title = input.title.trim();
      if (!title) {
        throw new AppError('INVALID_EXERCISE', 'عنوان التمرين مطلوب.', 400);
      }
      const id = crypto.randomUUID();
      const nowMs = clock.now().getTime();
      const maxRow = db
        .prepare(
          'SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM workout_exercises WHERE user_id = ? AND day_of_week = ?',
        )
        .get(userId, input.dayOfWeek) as { max_order: number };
      const sortOrder = maxRow.max_order + 1;

      db.prepare(
        'INSERT INTO workout_exercises (id, user_id, day_of_week, title, activity_type, video_url, sort_order, created_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(
        id,
        userId,
        input.dayOfWeek,
        title,
        input.activityType,
        input.videoUrl.trim(),
        sortOrder,
        nowMs,
      );

      const row = db
        .prepare('SELECT * FROM workout_exercises WHERE id = ?')
        .get(id) as unknown as WorkoutExerciseRow;
      return mapWorkoutExercise(row);
    },

    updateWorkoutExercise(
      userId: string,
      exerciseId: string,
      input: { title: string; activityType: ActivityType; videoUrl: string },
    ): WorkoutExercise {
      const title = input.title.trim();
      if (!title) {
        throw new AppError('INVALID_EXERCISE', 'عنوان التمرين مطلوب.', 400);
      }
      const res = db
        .prepare(
          'UPDATE workout_exercises SET title = ?, activity_type = ?, video_url = ? WHERE id = ? AND user_id = ?',
        )
        .run(title, input.activityType, input.videoUrl.trim(), exerciseId, userId);

      if (res.changes === 0) {
        throw new AppError('EXERCISE_NOT_FOUND', 'التمرين غير موجود.', 404);
      }

      const row = db
        .prepare('SELECT * FROM workout_exercises WHERE id = ?')
        .get(exerciseId) as unknown as WorkoutExerciseRow;
      return mapWorkoutExercise(row);
    },

    deleteWorkoutExercise(userId: string, exerciseId: string): void {
      const res = db
        .prepare('DELETE FROM workout_exercises WHERE id = ? AND user_id = ?')
        .run(exerciseId, userId);
      if (res.changes === 0) {
        throw new AppError('EXERCISE_NOT_FOUND', 'التمرين غير موجود.', 404);
      }
    },

    createBadHabit(userId: string, input: { name: string; reasons: string[] }): BadHabit {
      getUserOrThrow(userId);
      const name = input.name.trim();
      if (!name) {
        throw new AppError('INVALID_HABIT', 'اسم العادة مطلوب.', 400);
      }
      const id = crypto.randomUUID();
      const nowMs = clock.now().getTime();
      const reasons = input.reasons.map((r) => r.trim()).filter(Boolean);

      db.prepare(
        'INSERT INTO bad_habits (id, user_id, name, reasons_json, clean_days, best_streak, cooldown_started_at_ms, created_at_ms) VALUES (?, ?, ?, ?, 0, 0, ?, ?)',
      ).run(id, userId, name, JSON.stringify(reasons), nowMs, nowMs);

      return {
        id,
        userId,
        name,
        reasons,
        cleanDays: 0,
        bestStreak: 0,
        cooldownStartedAtMs: nowMs,
        createdAtMs: nowMs,
      };
    },

    deleteBadHabit(userId: string, habitId: string): void {
      const res = db
        .prepare('DELETE FROM bad_habits WHERE id = ? AND user_id = ?')
        .run(habitId, userId);
      if (res.changes === 0) {
        throw new AppError('HABIT_NOT_FOUND', 'العادة غير موجودة.', 404);
      }
    },

    claimHabitCleanDay(userId: string, habitId: string): BadHabit {
      const row = db
        .prepare('SELECT * FROM bad_habits WHERE id = ? AND user_id = ?')
        .get(habitId, userId) as
        | {
            id: string;
            user_id: string;
            name: string;
            reasons_json: string;
            clean_days: number;
            best_streak: number;
            cooldown_started_at_ms: number;
            created_at_ms: number;
          }
        | undefined;
      if (!row) {
        throw new AppError('HABIT_NOT_FOUND', 'العادة غير موجودة.', 404);
      }
      const nowMs = clock.now().getTime();
      if (nowMs - row.cooldown_started_at_ms < 86_400_000) {
        throw new AppError('COOLDOWN_ACTIVE', 'لم تمر 24 ساعة كاملة بعد.', 409);
      }
      const nextClean = row.clean_days + 1;
      const nextBest = Math.max(row.best_streak, nextClean);

      db.prepare(
        'UPDATE bad_habits SET clean_days = ?, best_streak = ?, cooldown_started_at_ms = ? WHERE id = ?',
      ).run(nextClean, nextBest, nowMs, habitId);

      db.prepare(
        'INSERT INTO bad_habit_events (id, habit_id, user_id, event_type, occurred_at_ms) VALUES (?, ?, ?, ?, ?)',
      ).run(crypto.randomUUID(), habitId, userId, 'clean_24h', nowMs);

      return {
        id: row.id,
        userId: row.user_id,
        name: row.name,
        reasons: JSON.parse(row.reasons_json) as string[],
        cleanDays: nextClean,
        bestStreak: nextBest,
        cooldownStartedAtMs: nowMs,
        createdAtMs: row.created_at_ms,
      };
    },

    recordHabitRelapse(userId: string, habitId: string): BadHabit {
      const row = db
        .prepare('SELECT * FROM bad_habits WHERE id = ? AND user_id = ?')
        .get(habitId, userId) as
        | {
            id: string;
            user_id: string;
            name: string;
            reasons_json: string;
            clean_days: number;
            best_streak: number;
            cooldown_started_at_ms: number;
            created_at_ms: number;
          }
        | undefined;
      if (!row) {
        throw new AppError('HABIT_NOT_FOUND', 'العادة غير موجودة.', 404);
      }
      const nowMs = clock.now().getTime();

      db.prepare(
        'UPDATE bad_habits SET clean_days = 0, cooldown_started_at_ms = ? WHERE id = ?',
      ).run(nowMs, habitId);

      db.prepare(
        'INSERT INTO bad_habit_events (id, habit_id, user_id, event_type, occurred_at_ms) VALUES (?, ?, ?, ?, ?)',
      ).run(crypto.randomUUID(), habitId, userId, 'relapse', nowMs);

      return {
        id: row.id,
        userId: row.user_id,
        name: row.name,
        reasons: JSON.parse(row.reasons_json) as string[],
        cleanDays: 0,
        bestStreak: row.best_streak,
        cooldownStartedAtMs: nowMs,
        createdAtMs: row.created_at_ms,
      };
    },

    createCustomSection(userId: string, input: { title: string }): CustomSection {
      getUserOrThrow(userId);
      const title = input.title.trim();
      if (!title) {
        throw new AppError('INVALID_SECTION', 'اسم القسم مطلوب.', 400);
      }
      const id = crypto.randomUUID();
      const nowMs = clock.now().getTime();
      const maxRow = db
        .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM custom_sections WHERE user_id = ?')
        .get(userId) as { max_order: number };
      const sortOrder = maxRow.max_order + 1;

      db.prepare(
        'INSERT INTO custom_sections (id, user_id, title, sort_order, created_at_ms) VALUES (?, ?, ?, ?, ?)',
      ).run(id, userId, title, sortOrder, nowMs);

      return { id, userId, title, sortOrder, items: [] };
    },

    deleteCustomSection(userId: string, sectionId: string): void {
      const res = db
        .prepare('DELETE FROM custom_sections WHERE id = ? AND user_id = ?')
        .run(sectionId, userId);
      if (res.changes === 0) {
        throw new AppError('SECTION_NOT_FOUND', 'القسم غير موجود.', 404);
      }
    },

    createCustomItem(
      userId: string,
      input: {
        sectionId: string;
        title: string;
        scheduledTime?: string | null;
        notifyEnabled?: boolean;
      },
    ): CustomSectionItem {
      const sec = db
        .prepare('SELECT id FROM custom_sections WHERE id = ? AND user_id = ?')
        .get(input.sectionId, userId) as { id: string } | undefined;
      if (!sec) {
        throw new AppError('SECTION_NOT_FOUND', 'القسم غير موجود.', 404);
      }
      const title = input.title.trim();
      if (!title) {
        throw new AppError('INVALID_ITEM', 'عنوان البند مطلوب.', 400);
      }
      const id = crypto.randomUUID();
      const nowMs = clock.now().getTime();
      const maxRow = db
        .prepare(
          'SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM custom_section_items WHERE section_id = ?',
        )
        .get(input.sectionId) as { max_order: number };
      const sortOrder = maxRow.max_order + 1;
      const scheduledTime = input.scheduledTime?.trim() || null;
      const notifyEnabled = Boolean(input.notifyEnabled);

      db.prepare(
        'INSERT INTO custom_section_items (id, section_id, user_id, title, scheduled_time, notification_enabled, sort_order, created_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(
        id,
        input.sectionId,
        userId,
        title,
        scheduledTime,
        notifyEnabled ? 1 : 0,
        sortOrder,
        nowMs,
      );

      return {
        id,
        sectionId: input.sectionId,
        title,
        scheduledTime,
        notifyEnabled,
        sortOrder,
        completed: false,
      };
    },

    deleteCustomItem(userId: string, itemId: string): void {
      const res = db
        .prepare('DELETE FROM custom_section_items WHERE id = ? AND user_id = ?')
        .run(itemId, userId);
      if (res.changes === 0) {
        throw new AppError('ITEM_NOT_FOUND', 'البند غير موجود.', 404);
      }
    },

    getCommitmentHistory(userId: string, days = 14): CommitmentHistory {
      getUserOrThrow(userId);
      const now = clock.now();
      const dateList: string[] = [];
      for (let i = 0; i < days; i++) {
        dateList.push(getMakkahCommitmentDate(new Date(now.getTime() - i * 86_400_000)));
      }

      const rows = db
        .prepare(
          `SELECT commitment_date, item_type, COUNT(*) AS cnt
           FROM check_ins
           WHERE user_id = ?
           GROUP BY commitment_date, item_type`,
        )
        .all(userId) as unknown as Array<{
          commitment_date: string;
          item_type: CheckInItemType;
          cnt: number;
        }>;

      const byDate = new Map<string, Record<CheckInItemType, number>>();
      for (const r of rows) {
        const entry = byDate.get(r.commitment_date) ?? {
          prayer: 0,
          meal: 0,
          exercise: 0,
          custom_item: 0,
        };
        entry[r.item_type] = r.cnt;
        byDate.set(r.commitment_date, entry);
      }

      return {
        days: dateList.map((date) => {
          const entry = byDate.get(date);
          return {
            date,
            prayersCompleted: entry?.prayer ?? 0,
            mealsCompleted: entry?.meal ?? 0,
            exercisesCompleted: entry?.exercise ?? 0,
            customCompleted: entry?.custom_item ?? 0,
          };
        }),
      };
    },
  };
}
