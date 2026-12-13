'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ActivityType, DashboardBootstrap } from '@/core/types';
import { ThemeToggle } from './ThemeToggle';

interface DashboardShellProps {
  initialData: DashboardBootstrap;
  arabicDateLabel: string;
}

const ARABIC_WEEKDAYS: Array<{ dayOfWeek: number; label: string }> = [
  { dayOfWeek: 6, label: 'السبت' },
  { dayOfWeek: 0, label: 'الأحد' },
  { dayOfWeek: 1, label: 'الإثنين' },
  { dayOfWeek: 2, label: 'الثلاثاء' },
  { dayOfWeek: 3, label: 'الأربعاء' },
  { dayOfWeek: 4, label: 'الخميس' },
  { dayOfWeek: 5, label: 'الجمعة' },
];

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  weights: 'حديد',
  cardio: 'كارديو',
  rest: 'راحة',
  swimming: 'سباحة',
};

function formatTimeArabic(hhmm: string): string {
  const [hourStr, minStr] = hhmm.split(':');
  const hour = Number(hourStr);
  if (Number.isNaN(hour)) return hhmm;
  const period = hour < 12 ? 'صباحاً' : hour < 17 ? 'ظهراً' : 'مساءً';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(hour12).padStart(2, '0')}:${minStr} ${period}`;
}

export function DashboardShell({ initialData, arabicDateLabel }: DashboardShellProps) {
  const router = useRouter();
  const [selectedDay, setSelectedDay] = useState<number>(initialData.makkahDayOfWeek);
  const [loggingOut, setLoggingOut] = useState(false);

  const selectedDayInfo = initialData.workoutDays.find((d) => d.dayOfWeek === selectedDay);
  const selectedActivity: ActivityType = selectedDayInfo?.activityType ?? 'rest';

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <main className="app-wrap">
      <header className="dash-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="logo-box">ت</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>أهلاً، {initialData.user.username}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {arabicDateLabel} • يوم الالتزام ({initialData.commitmentDate}) بتوقيت مكة المكرمة
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <ThemeToggle initialTheme={initialData.preferences.theme} />
          <Link href="/settings" className="btn btn-soft">
            الإعدادات وكلمة المرور
          </Link>
          <button
            type="button"
            className="btn btn-danger-soft"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? 'جاري الخروج...' : 'تسجيل الخروج'}
          </button>
        </div>
      </header>

      <div className="sections-grid">
        {/* 1. قسم الصلاة */}
        <article className="card">
          <div className="card-head">
            <h2 className="card-title">
              <span
                className="icon-badge"
                style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
              >
                🕌
              </span>
              الصلاة
            </h2>
            <span className="chip green">
              توقيت مكة • إشعار قبل {initialData.preferences.prePrayerMinutes} د
            </span>
          </div>
          <div className="item-list">
            {['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'].map((prayer) => (
              <div className="item-row" key={prayer}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{prayer}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    تقويم أم القرى بتوقيت مكة المكرمة
                  </div>
                </div>
                <span className="chip">جاهز للتفعيل</span>
              </div>
            ))}
          </div>
        </article>

        {/* 2. قسم الرياضة */}
        <article className="card">
          <div className="card-head">
            <h2 className="card-title">
              <span
                className="icon-badge"
                style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}
              >
                🏋️
              </span>
              الرياضة
            </h2>
            <span className="chip blue">
              {selectedDay === initialData.makkahDayOfWeek ? 'اليوم: ' : 'النشاط: '}
              {ACTIVITY_LABELS[selectedActivity]}
            </span>
          </div>

          <div className="week-strip" role="tablist" aria-label="الجدول الأسبوعي للتمارين">
            {ARABIC_WEEKDAYS.map((day) => (
              <button
                key={day.dayOfWeek}
                type="button"
                className={`day-pill ${selectedDay === day.dayOfWeek ? 'active' : ''}`}
                onClick={() => setSelectedDay(day.dayOfWeek)}
              >
                {day.label}
              </button>
            ))}
          </div>

          {selectedActivity === 'rest' ? (
            <div
              style={{
                background: 'var(--surface-soft)',
                borderRadius: 14,
                padding: 18,
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 22 }}>🌿</div>
              <div style={{ fontWeight: 700 }}>يوم راحة واستشفاء</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                امنح عضلاتك وقتاً للتعافي، واشرب ماءً كافياً.
              </div>
            </div>
          ) : selectedDay === initialData.makkahDayOfWeek &&
            initialData.todayExercises.length > 0 ? (
            <div className="item-list">
              {initialData.todayExercises.map((ex) => (
                <div className="item-row" key={ex.id}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{ex.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {ACTIVITY_LABELS[ex.activityType]} • رابط شرح مهيأ
                    </div>
                  </div>
                  <span className="chip blue">مُهيأ</span>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                background: 'var(--surface-soft)',
                borderRadius: 14,
                padding: 14,
                fontSize: 13,
                color: 'var(--text-muted)',
              }}
            >
              تم تهيئة نشاط هذا اليوم ({ACTIVITY_LABELS[selectedActivity]}) ضمن الجدول الأسبوعي
              للتمارين (7 أيام).
            </div>
          )}
        </article>

        {/* 3. قسم الوجبات */}
        <article className="card">
          <div className="card-head">
            <h2 className="card-title">
              <span
                className="icon-badge"
                style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}
              >
                🍽️
              </span>
              الوجبات
            </h2>
            <span className="chip amber">3 وجبات يومية</span>
          </div>
          <div className="item-list">
            {initialData.meals.map((meal) => (
              <div className="item-row" key={meal.key}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{meal.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {formatTimeArabic(meal.time)} ({meal.time})
                  </div>
                </div>
                <span className="chip amber">مُهيأ</span>
              </div>
            ))}
          </div>
        </article>

        {/* 4. قسم ترك عادة سيئة */}
        <article className="card">
          <div className="card-head">
            <h2 className="card-title">
              <span
                className="icon-badge"
                style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
              >
                🛡️
              </span>
              ترك عادة سيئة
            </h2>
            <span className="chip danger">التدخل عند الانتكاس • 24 ساعة</span>
          </div>
          <div
            style={{
              background: 'var(--surface-soft)',
              borderRadius: 14,
              padding: 16,
              fontSize: 13,
              color: 'var(--text-muted)',
            }}
          >
            هذا القسم مهيأ لإضافة <strong>العادات المستهدفة بالترك</strong> مع زر{' '}
            <strong>التدخل عند الانتكاس</strong> («رح انتكس») ومؤقت{' '}
            <strong>اجتياز 24 ساعة نظيفة</strong> («عدت على خير»).
          </div>
        </article>
      </div>
    </main>
  );
}
