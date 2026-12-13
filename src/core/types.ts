export type ThemeMode = 'light' | 'dark';

export type CoreSectionKey = 'prayer' | 'sport' | 'meals' | 'habits';

export interface SectionLayoutItem {
  key: string;
  collapsed: boolean;
}

export type ActivityType = 'weights' | 'cardio' | 'rest' | 'swimming';

export type CheckInItemType = 'prayer' | 'exercise' | 'meal' | 'custom_item';

export interface UserProfile {
  id: string;
  username: string;
  createdAtMs: number;
}

export interface UserPreferences {
  userId: string;
  theme: ThemeMode;
  prePrayerMinutes: number;
  prayerNotificationsEnabled: boolean;
  mealNotificationsEnabled: boolean;
  customNotificationsEnabled: boolean;
  soundEnabled: boolean;
  breakfastTime: string;
  lunchTime: string;
  dinnerTime: string;
  sectionLayout: SectionLayoutItem[];
  updatedAtMs: number;
}

export interface WorkoutDay {
  id: string;
  userId: string;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  activityType: ActivityType;
}

export interface WorkoutExercise {
  id: string;
  userId: string;
  dayOfWeek: number;
  title: string;
  activityType: ActivityType;
  videoUrl: string;
  sortOrder: number;
  createdAtMs: number;
}

export interface AuthSessionResult {
  user: UserProfile;
  preferences: UserPreferences;
}

export interface RegisterUserInput {
  username: string;
  password: string;
}

export interface LoginUserInput {
  username: string;
  password: string;
}

export interface ChangePasswordInput {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

export interface UpdatePreferencesInput {
  theme?: ThemeMode;
  prePrayerMinutes?: number;
  prayerNotificationsEnabled?: boolean;
  mealNotificationsEnabled?: boolean;
  customNotificationsEnabled?: boolean;
  soundEnabled?: boolean;
  breakfastTime?: string;
  lunchTime?: string;
  dinnerTime?: string;
  sectionLayout?: SectionLayoutItem[];
}

export interface PrayerItem {
  key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  label: string;
  timestampMs: number;
  timeFormatted: string;
  completed: boolean;
}

export interface NextPrayerInfo {
  key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  label: string;
  timestampMs: number;
  timeFormatted: string;
}

export interface BadHabit {
  id: string;
  userId: string;
  name: string;
  reasons: string[];
  cleanDays: number;
  bestStreak: number;
  cooldownStartedAtMs: number;
  createdAtMs: number;
}

export interface CustomSectionItem {
  id: string;
  sectionId: string;
  title: string;
  scheduledTime: string | null;
  notifyEnabled: boolean;
  sortOrder: number;
  completed: boolean;
}

export interface CustomSection {
  id: string;
  userId: string;
  title: string;
  sortOrder: number;
  items: CustomSectionItem[];
}

export interface CommitmentHistoryDay {
  date: string;
  prayersCompleted: number;
  mealsCompleted: number;
  exercisesCompleted: number;
  customCompleted: number;
}

export interface CommitmentHistory {
  days: CommitmentHistoryDay[];
}

export interface DashboardBootstrap {
  user: UserProfile;
  preferences: UserPreferences;
  commitmentDate: string;
  makkahDayOfWeek: number;
  prayers: PrayerItem[];
  nextPrayer: NextPrayerInfo;
  workoutDays: WorkoutDay[];
  todayExercises: WorkoutExercise[];
  allExercises: WorkoutExercise[];
  completedExerciseIds: string[];
  badHabits: BadHabit[];
  customSections: CustomSection[];
  meals: Array<{
    key: 'breakfast' | 'lunch' | 'dinner';
    label: string;
    time: string;
    completed: boolean;
  }>;
}
