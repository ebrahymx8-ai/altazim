import type { ActivityType, SectionLayoutItem } from './types';

export const DEFAULT_SECTION_LAYOUT: SectionLayoutItem[] = [
  { key: 'prayer', collapsed: false },
  { key: 'sport', collapsed: false },
  { key: 'meals', collapsed: false },
  { key: 'habits', collapsed: false },
];

export const DEFAULT_MEALS = {
  breakfastTime: '06:00',
  lunchTime: '14:00',
  dinnerTime: '20:00',
} as const;

export const DEFAULT_PRE_PRAYER_MINUTES = 15;

export interface StarterWorkoutDay {
  dayOfWeek: number;
  activityType: ActivityType;
  exercises: Array<{
    title: string;
    videoUrl: string;
  }>;
}

export const STARTER_WORKOUT_TEMPLATE: StarterWorkoutDay[] = [
  {
    dayOfWeek: 6, // السبت
    activityType: 'swimming',
    exercises: [
      {
        title: 'سباحة حرة متواصلة (20 دقيقة)',
        videoUrl: 'https://www.youtube.com/watch?v=5HLW2AI1Ink',
      },
      {
        title: 'إطالات الكتف والظهر بعد السباحة',
        videoUrl: 'https://www.youtube.com/watch?v=L_xrDAtykMI',
      },
    ],
  },
  {
    dayOfWeek: 0, // الأحد
    activityType: 'weights',
    exercises: [
      {
        title: 'ضغط صدر بالبار (Bench Press)',
        videoUrl: 'https://www.youtube.com/watch?v=rT7DgCr-3pg',
      },
      {
        title: 'سحب علوي للظهر (Lat Pulldown)',
        videoUrl: 'https://www.youtube.com/watch?v=CAwf7n6Luuc',
      },
      {
        title: 'سكوات حر (Squats)',
        videoUrl: 'https://www.youtube.com/watch?v=ultWZbUMPL8',
      },
    ],
  },
  {
    dayOfWeek: 1, // الإثنين
    activityType: 'cardio',
    exercises: [
      {
        title: 'جري أو مشي سريع (30 دقيقة)',
        videoUrl: 'https://www.youtube.com/watch?v=brFHyOtTwH4',
      },
      {
        title: 'تمرين البلانك وثبات الجذع',
        videoUrl: 'https://www.youtube.com/watch?v=pSHjTRCQxIw',
      },
    ],
  },
  {
    dayOfWeek: 2, // الثلاثاء
    activityType: 'rest',
    exercises: [],
  },
  {
    dayOfWeek: 3, // الأربعاء
    activityType: 'weights',
    exercises: [
      {
        title: 'ضغط أكتاف بالدمبل (Shoulder Press)',
        videoUrl: 'https://www.youtube.com/watch?v=qEwKCR5JCog',
      },
      {
        title: 'تجديف بالبار للظهر (Barbell Row)',
        videoUrl: 'https://www.youtube.com/watch?v=FWJR5Ve8bnQ',
      },
      {
        title: 'اندفاع للأرجل (Lunges)',
        videoUrl: 'https://www.youtube.com/watch?v=QOVaHwm-Q6U',
      },
    ],
  },
  {
    dayOfWeek: 4, // الخميس
    activityType: 'cardio',
    exercises: [
      {
        title: 'دراجة هوائية أو نط حبل (25 دقيقة)',
        videoUrl: 'https://www.youtube.com/watch?v=u3zgHI8QnqE',
      },
    ],
  },
  {
    dayOfWeek: 5, // الجمعة
    activityType: 'rest',
    exercises: [],
  },
];
