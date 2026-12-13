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

export interface DashboardBootstrap {
  user: UserProfile;
  preferences: UserPreferences;
  commitmentDate: string;
  makkahDayOfWeek: number;
  workoutDays: WorkoutDay[];
  todayExercises: WorkoutExercise[];
  meals: Array<{
    key: 'breakfast' | 'lunch' | 'dinner';
    label: string;
    time: string;
  }>;
}
