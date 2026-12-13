'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type {
  ActivityType,
  BadHabit,
  CheckInItemType,
  CustomSection,
  CustomSectionItem,
  DashboardBootstrap,
  PrayerItem,
  WorkoutDay,
  WorkoutExercise,
} from '@/core/types';
import {
  formatCountdown,
  playGentleChime,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from '@/lib/notifications';
import { parseVideoUrl } from '@/lib/video';
import { SectionIcon } from './SectionIcon';
import { ThemeToggle } from './ThemeToggle';

export type ActiveSection =
  | 'home'
  | 'prayer'
  | 'sport'
  | 'meals'
  | 'habits'
  | { customId: string };

interface DashboardShellProps {
  initialData: DashboardBootstrap;
  arabicDateLabel: string;
  activeSection?: ActiveSection;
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

export function DashboardShell({
  initialData,
  arabicDateLabel,
  activeSection = 'home',
}: DashboardShellProps) {
  const router = useRouter();
  const [selectedDay, setSelectedDay] = useState<number>(initialData.makkahDayOfWeek);
  const [loggingOut, setLoggingOut] = useState(false);
  const [prayers, setPrayers] = useState<PrayerItem[]>(initialData.prayers);
  const [workoutDays, setWorkoutDays] = useState<WorkoutDay[]>(initialData.workoutDays);
  const [exercises, setExercises] = useState<WorkoutExercise[]>(initialData.allExercises);
  const [completedExerciseIds, setCompletedExerciseIds] = useState<string[]>(
    initialData.completedExerciseIds,
  );
  const [videoExercise, setVideoExercise] = useState<WorkoutExercise | null>(null);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [newExTitle, setNewExTitle] = useState('');
  const [newExVideo, setNewExVideo] = useState('');
  const [badHabits, setBadHabits] = useState<BadHabit[]>(initialData.badHabits);
  const [relapseHabit, setRelapseHabit] = useState<BadHabit | null>(null);
  const [showAddHabit, setShowAddHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitReasons, setNewHabitReasons] = useState('');
  const [meals, setMeals] = useState(initialData.meals);
  const [customSections, setCustomSections] = useState<CustomSection[]>(
    initialData.customSections,
  );
  const [showAddSection, setShowAddSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [addingItemForSection, setAddingItemForSection] = useState<string | null>(null);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemTime, setNewItemTime] = useState('');
  const [newItemNotify, setNewItemNotify] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [liveAlert, setLiveAlert] = useState<string | null>(null);
  const firedAlertsRef = useRef<Set<string>>(new Set());

  const selectedDayInfo = workoutDays.find((d) => d.dayOfWeek === selectedDay);
  const selectedActivity: ActivityType = selectedDayInfo?.activityType ?? 'rest';
  const dayExercises = exercises.filter((e) => e.dayOfWeek === selectedDay);

  const todayDayInfo = workoutDays.find((d) => d.dayOfWeek === initialData.makkahDayOfWeek);
  const todayExercisesList =
    todayDayInfo?.activityType === 'rest'
      ? []
      : exercises.filter((e) => e.dayOfWeek === initialData.makkahDayOfWeek);
  const customItemsList = customSections.flatMap((s) => s.items);

  const totalDailyItems =
    prayers.length + todayExercisesList.length + meals.length + customItemsList.length;
  const completedDailyItems =
    prayers.filter((p) => p.completed).length +
    todayExercisesList.filter((e) => completedExerciseIds.includes(e.id)).length +
    meals.filter((m) => m.completed).length +
    customItemsList.filter((i) => i.completed).length;
  const completionPercent =
    totalDailyItems > 0 ? Math.round((completedDailyItems / totalDailyItems) * 100) : 0;

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      if (!initialData.preferences.prayerNotificationsEnabled) return;
      const leadMs = initialData.preferences.prePrayerMinutes * 60_000;

      for (const prayer of prayers) {
        const preKey = `pre:${initialData.commitmentDate}:${prayer.key}`;
        const atKey = `at:${initialData.commitmentDate}:${prayer.key}`;
        const diff = prayer.timestampMs - current;

        if (diff > 0 && diff <= leadMs && !firedAlertsRef.current.has(preKey)) {
          firedAlertsRef.current.add(preKey);
          const msg = `اقترب وقت صلاة ${prayer.label} (بعد ${Math.ceil(diff / 60_000)} دقيقة) بتوقيت مكة`;
          setLiveAlert(msg);
          sendBrowserNotification('اقتراب وقت الصلاة', msg);
          if (initialData.preferences.soundEnabled) playGentleChime();
        } else if (diff <= 0 && diff > -60_000 && !firedAlertsRef.current.has(atKey)) {
          firedAlertsRef.current.add(atKey);
          const msg = `حان الآن وقت صلاة ${prayer.label} بتوقيت مكة المكرمة`;
          setLiveAlert(msg);
          sendBrowserNotification('وقت الصلاة', msg);
          if (initialData.preferences.soundEnabled) playGentleChime();
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    initialData.commitmentDate,
    initialData.preferences.prayerNotificationsEnabled,
    initialData.preferences.prePrayerMinutes,
    initialData.preferences.soundEnabled,
    prayers,
  ]);

  async function toggleCheckIn(itemType: CheckInItemType, itemKey: string) {
    const res = await fetch('/api/check-ins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemType, itemKey }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { completed: boolean };
    if (itemType === 'prayer') {
      setPrayers((prev) =>
        prev.map((p) => (p.key === itemKey ? { ...p, completed: data.completed } : p)),
      );
    } else if (itemType === 'exercise') {
      setCompletedExerciseIds((prev) =>
        data.completed ? [...new Set([...prev, itemKey])] : prev.filter((id) => id !== itemKey),
      );
    } else if (itemType === 'meal') {
      setMeals((prev) =>
        prev.map((m) => (m.key === itemKey ? { ...m, completed: data.completed } : m)),
      );
    } else if (itemType === 'custom_item') {
      setCustomSections((prev) =>
        prev.map((sec) => ({
          ...sec,
          items: sec.items.map((it) =>
            it.id === itemKey ? { ...it, completed: data.completed } : it,
          ),
        })),
      );
    }
  }

  async function handleDayActivityChange(activityType: ActivityType) {
    const res = await fetch('/api/workouts/day', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dayOfWeek: selectedDay, activityType }),
    });
    if (!res.ok) return;
    const updated = (await res.json()) as WorkoutDay;
    setWorkoutDays((prev) => prev.map((d) => (d.dayOfWeek === selectedDay ? updated : d)));
  }

  async function handleAddExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!newExTitle.trim()) return;
    const res = await fetch('/api/workouts/exercises', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dayOfWeek: selectedDay,
        title: newExTitle.trim(),
        activityType: selectedActivity === 'rest' ? 'weights' : selectedActivity,
        videoUrl: newExVideo.trim(),
      }),
    });
    if (!res.ok) return;
    const created = (await res.json()) as WorkoutExercise;
    setExercises((prev) => [...prev, created]);
    setNewExTitle('');
    setNewExVideo('');
    setShowAddExercise(false);
  }

  async function handleDeleteExercise(id: string) {
    const res = await fetch('/api/workouts/exercises', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) return;
    setExercises((prev) => prev.filter((ex) => ex.id !== id));
  }

  async function handleAddHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!newHabitName.trim()) return;
    const reasons = newHabitReasons
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean);
    const res = await fetch('/api/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newHabitName.trim(), reasons }),
    });
    if (!res.ok) return;
    const created = (await res.json()) as BadHabit;
    setBadHabits((prev) => [...prev, created]);
    setNewHabitName('');
    setNewHabitReasons('');
    setShowAddHabit(false);
  }

  async function handleHabitAction(id: string, action: 'claim' | 'relapse') {
    const res = await fetch('/api/habits', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    });
    if (!res.ok) return;
    const updated = (await res.json()) as BadHabit;
    setBadHabits((prev) => prev.map((h) => (h.id === id ? updated : h)));
    if (action === 'relapse') {
      setRelapseHabit(null);
    }
  }

  async function handleDeleteHabit(id: string) {
    const res = await fetch('/api/habits', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) return;
    setBadHabits((prev) => prev.filter((h) => h.id !== id));
  }

  async function handleAddCustomSection(e: React.FormEvent) {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    const res = await fetch('/api/custom-sections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newSectionTitle.trim() }),
    });
    if (!res.ok) return;
    const created = (await res.json()) as CustomSection;
    setCustomSections((prev) => [...prev, created]);
    setNewSectionTitle('');
    setShowAddSection(false);
  }

  async function handleDeleteCustomSection(id: string) {
    const res = await fetch('/api/custom-sections', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) return;
    setCustomSections((prev) => prev.filter((s) => s.id !== id));
  }

  async function handleAddCustomItem(e: React.FormEvent, sectionId: string) {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    const res = await fetch('/api/custom-sections/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sectionId,
        title: newItemTitle.trim(),
        scheduledTime: newItemTime.trim() || null,
        notifyEnabled: newItemNotify,
      }),
    });
    if (!res.ok) return;
    const created = (await res.json()) as CustomSectionItem;
    setCustomSections((prev) =>
      prev.map((sec) => (sec.id === sectionId ? { ...sec, items: [...sec.items, created] } : sec)),
    );
    setNewItemTitle('');
    setNewItemTime('');
    setAddingItemForSection(null);
  }

  async function handleDeleteCustomItem(sectionId: string, itemId: string) {
    const res = await fetch('/api/custom-sections/items', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: itemId }),
    });
    if (!res.ok) return;
    setCustomSections((prev) =>
      prev.map((sec) =>
        sec.id === sectionId
          ? { ...sec, items: sec.items.filter((it) => it.id !== itemId) }
          : sec,
      ),
    );
  }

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
          <div className="logo-box" style={{ overflow: 'hidden', padding: 0 }}>
            <img
              src="/icon.jpg"
              alt="التزم"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>أهلاً، {initialData.user.username}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {arabicDateLabel} • يوم الالتزام ({initialData.commitmentDate}) بتوقيت مكة المكرمة
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
            padding: '10px 14px',
            borderRadius: 14,
          }}
        >
          <span>🕌</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>
              صلاة {initialData.nextPrayer.label} بعد{' '}
              {formatCountdown(initialData.nextPrayer.timestampMs, nowMs)}
            </div>
            <div style={{ fontSize: 12 }}>
              أذان {initialData.nextPrayer.label} بتوقيت مكة: {initialData.nextPrayer.timeFormatted}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => setShowAddSection((v) => !v)}
          >
            + إضافة قسم جديد
          </button>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => void requestBrowserNotificationPermission()}
          >
            🔔 تفعيل الإشعارات
          </button>
          <ThemeToggle initialTheme={initialData.preferences.theme} />
          <Link href="/history" className="btn btn-soft">
            السجل التاريخي
          </Link>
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

      {liveAlert ? (
        <div className="live-alert" role="status" style={{ marginBottom: 18 }}>
          <span>🔔 {liveAlert}</span>
          <button
            type="button"
            className="btn btn-soft"
            style={{ padding: '4px 10px', fontSize: 12 }}
            onClick={() => setLiveAlert(null)}
          >
            حسناً
          </button>
        </div>
      ) : null}

      <section
        className="card"
        style={{ marginBottom: 18, padding: '16px 20px', gap: 10 }}
        aria-label="نسبة الإنجاز اليومي"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>نسبة الإنجاز اليومي</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {completedDailyItems} من {totalDailyItems} التزام
            </span>
            <span className="chip green" style={{ fontSize: 13, fontWeight: 700 }}>
              {completionPercent}%
            </span>
          </div>
        </div>
        <div
          style={{
            height: 10,
            borderRadius: 999,
            background: 'var(--surface-soft)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${completionPercent}%`,
              height: '100%',
              background: 'var(--primary)',
              borderRadius: 999,
              transition: 'width 0.25s ease',
            }}
          />
        </div>
      </section>

      <div className="sections-grid">
        {activeSection === 'home' ? (
          <>
            <Link href="/prayers" className="floating-card">
              <div className="card-head">
                <h2 className="card-title">
                  <span
                    className="icon-badge"
                    style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
                  >
                    <SectionIcon kind="prayer" />
                  </span>
                  الصلاة
                </h2>
                <span className="chip green">{prayers.filter((p) => p.completed).length} / 5</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                أوقات مكة بتقويم أم القرى • القادمة: {initialData.nextPrayer.label}
              </div>
            </Link>

            <Link href="/sport" className="floating-card">
              <div className="card-head">
                <h2 className="card-title">
                  <span
                    className="icon-badge"
                    style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}
                  >
                    <SectionIcon kind="sport" />
                  </span>
                  الرياضة
                </h2>
                <span className="chip blue">{ACTIVITY_LABELS[selectedActivity]}</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                الجدول الأسبوعي للتمارين ومقاطع الشرح
              </div>
            </Link>

            <Link href="/meals" className="floating-card">
              <div className="card-head">
                <h2 className="card-title">
                  <span
                    className="icon-badge"
                    style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}
                  >
                    <SectionIcon kind="meals" />
                  </span>
                  الوجبات
                </h2>
                <span className="chip amber">{meals.filter((m) => m.completed).length} / 3</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                الفطور والغداء والعشاء في الأوقات المحددة
              </div>
            </Link>

            <Link href="/habits" className="floating-card">
              <div className="card-head">
                <h2 className="card-title">
                  <span
                    className="icon-badge"
                    style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                  >
                    <SectionIcon kind="habits" />
                  </span>
                  ترك عادة سيئة
                </h2>
                <span className="chip">{badHabits.length} عادة</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                التدخل عند الانتكاس ومؤقت 24 ساعة نظيفة
              </div>
            </Link>

            {customSections.map((section) => (
              <Link
                href={`/custom/${section.id}`}
                className="floating-card"
                key={section.id}
              >
                <div className="card-head">
                  <h2 className="card-title">
                    <span
                      className="icon-badge"
                      style={{ background: 'var(--violet-soft)', color: 'var(--violet)' }}
                    >
                      <SectionIcon kind="custom" />
                    </span>
                    {section.title}
                  </h2>
                  <span className="chip">
                    {section.items.filter((i) => i.completed).length} / {section.items.length}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>قسم مخصص</div>
              </Link>
            ))}
          </>
        ) : (
          <div style={{ gridColumn: '1 / -1', marginBottom: 4 }}>
            <Link href="/" className="btn btn-soft">
              ← العودة للوحة الرئيسية
            </Link>
          </div>
        )}

        {/* 1. قسم الصلاة */}
        {activeSection === 'prayer' ? (
        <article className="card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-head">
            <h2 className="card-title">
              <span
                className="icon-badge"
                style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
              >
                <SectionIcon kind="prayer" />
              </span>
              الصلاة
            </h2>
            <span className="chip green">
              توقيت مكة • {prayers.filter((p) => p.completed).length} / 5
            </span>
          </div>
          <div className="item-list">
            {prayers.map((prayer) => (
              <div
                className={`item-row ${prayer.completed ? 'done' : ''}`}
                key={prayer.key}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{prayer.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {prayer.timeFormatted} • إشعار قبل {initialData.preferences.prePrayerMinutes} د
                  </div>
                </div>
                <button
                  type="button"
                  className="done-btn"
                  onClick={() => void toggleCheckIn('prayer', prayer.key)}
                >
                  {prayer.completed ? 'تم ✓' : 'تم'}
                </button>
              </div>
            ))}
          </div>
        </article>
        ) : null}

        {/* 2. قسم الرياضة */}
        {activeSection === 'sport' ? (
        <article className="card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-head">
            <h2 className="card-title">
              <span
                className="icon-badge"
                style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}
              >
                <SectionIcon kind="sport" />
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

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              aria-label="نوع نشاط اليوم"
              className="input"
              style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
              value={selectedActivity}
              onChange={(e) => void handleDayActivityChange(e.target.value as ActivityType)}
            >
              <option value="weights">حديد</option>
              <option value="cardio">كارديو</option>
              <option value="swimming">سباحة</option>
              <option value="rest">راحة</option>
            </select>
            {selectedActivity !== 'rest' ? (
              <button
                type="button"
                className="btn btn-soft"
                style={{ padding: '6px 10px', fontSize: 12 }}
                onClick={() => setShowAddExercise((v) => !v)}
              >
                + إضافة تمرين
              </button>
            ) : null}
          </div>

          {showAddExercise && selectedActivity !== 'rest' ? (
            <form
              onSubmit={(e) => void handleAddExercise(e)}
              style={{
                background: 'var(--surface-soft)',
                padding: 12,
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <input
                className="input"
                placeholder="اسم التمرين (مثال: ضغط صدر)"
                value={newExTitle}
                onChange={(e) => setNewExTitle(e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="رابط فيديو الشرح (YouTube أو MP4)"
                value={newExVideo}
                onChange={(e) => setNewExVideo(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary" style={{ padding: '6px 12px' }}>
                  حفظ التمرين
                </button>
                <button
                  type="button"
                  className="btn btn-soft"
                  style={{ padding: '6px 12px' }}
                  onClick={() => setShowAddExercise(false)}
                >
                  إلغاء
                </button>
              </div>
            </form>
          ) : null}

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
          ) : dayExercises.length > 0 ? (
            <div className="item-list">
              {dayExercises.map((ex) => {
                const isDone = completedExerciseIds.includes(ex.id);
                return (
                  <div className={`item-row ${isDone ? 'done' : ''}`} key={ex.id}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{ex.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {ACTIVITY_LABELS[ex.activityType]}
                        {ex.videoUrl ? (
                          <>
                            {' • '}
                            <button
                              type="button"
                              onClick={() => setVideoExercise(ex)}
                              style={{
                                background: 'none',
                                border: 0,
                                padding: 0,
                                color: 'var(--blue)',
                                fontWeight: 600,
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                fontSize: 12,
                              }}
                            >
                              ▶ مشاهدة الشرح
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="done-btn"
                        onClick={() => void toggleCheckIn('exercise', ex.id)}
                      >
                        {isDone ? 'تم ✓' : 'تم'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-soft"
                        style={{ padding: '6px 9px', fontSize: 12 }}
                        aria-label={`حذف ${ex.title}`}
                        onClick={() => void handleDeleteExercise(ex.id)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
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
              لا توجد تمارين مضافة لهذا اليوم بعد. اضغط «+ إضافة تمرين» لإضافة أول تمرين.
            </div>
          )}
        </article>
        ) : null}

        {/* 3. قسم الوجبات */}
        {activeSection === 'meals' ? (
        <article className="card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-head">
            <h2 className="card-title">
              <span
                className="icon-badge"
                style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}
              >
                <SectionIcon kind="meals" />
              </span>
              الوجبات
            </h2>
            <span className="chip amber">
              {meals.filter((m) => m.completed).length} / 3 اليوم
            </span>
          </div>
          <div className="item-list">
            {meals.map((meal) => (
              <div className={`item-row ${meal.completed ? 'done' : ''}`} key={meal.key}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{meal.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {formatTimeArabic(meal.time)} ({meal.time})
                  </div>
                </div>
                <button
                  type="button"
                  className="done-btn"
                  onClick={() => void toggleCheckIn('meal', meal.key)}
                >
                  {meal.completed ? 'تم ✓' : 'تم'}
                </button>
              </div>
            ))}
          </div>
        </article>
        ) : null}

        {/* 4. قسم ترك عادة سيئة */}
        {activeSection === 'habits' ? (
        <article className="card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-head">
            <h2 className="card-title">
              <span
                className="icon-badge"
                style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
              >
                <SectionIcon kind="habits" />
              </span>
              ترك عادة سيئة
            </h2>
            <button
              type="button"
              className="btn btn-soft"
              style={{ padding: '5px 11px', fontSize: 12 }}
              onClick={() => setShowAddHabit((v) => !v)}
            >
              + إضافة عادة
            </button>
          </div>

          {showAddHabit ? (
            <form
              onSubmit={(e) => void handleAddHabit(e)}
              style={{
                background: 'var(--surface-soft)',
                padding: 12,
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <input
                className="input"
                placeholder="اسم العادة المستهدفة بالترك"
                value={newHabitName}
                onChange={(e) => setNewHabitName(e.target.value)}
                required
              />
              <textarea
                className="input"
                rows={3}
                placeholder="أسباب التوعية الشخصية (كل سبب في سطر)"
                value={newHabitReasons}
                onChange={(e) => setNewHabitReasons(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary" style={{ padding: '6px 12px' }}>
                  حفظ العادة
                </button>
                <button
                  type="button"
                  className="btn btn-soft"
                  style={{ padding: '6px 12px' }}
                  onClick={() => setShowAddHabit(false)}
                >
                  إلغاء
                </button>
              </div>
            </form>
          ) : null}

          {badHabits.length === 0 ? (
            <div
              style={{
                background: 'var(--surface-soft)',
                borderRadius: 14,
                padding: 16,
                fontSize: 13,
                color: 'var(--text-muted)',
              }}
            >
              لم تضف أي عادة مستهدفة بالترك بعد. اضغط «+ إضافة عادة» للبدء.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {badHabits.map((habit) => {
                const unlockAtMs = habit.cooldownStartedAtMs + 86_400_000;
                const isReady = nowMs >= unlockAtMs;
                return (
                  <div
                    key={habit.id}
                    style={{
                      background: 'var(--surface-soft)',
                      borderRadius: 14,
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{habit.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          أيام النجاة: <strong style={{ color: 'var(--primary)' }}>{habit.cleanDays}</strong>{' '}
                          • أفضل سلسلة: {habit.bestStreak}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-soft"
                        style={{ padding: '4px 9px', fontSize: 12 }}
                        aria-label={`حذف ${habit.name}`}
                        onClick={() => void handleDeleteHabit(habit.id)}
                      >
                        ✕
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        className="btn btn-danger-soft"
                        onClick={() => setRelapseHabit(habit)}
                      >
                        ⚠️ رح انتكس
                      </button>
                      <button
                        type="button"
                        className={`btn ${isReady ? 'btn-primary' : 'btn-soft'}`}
                        disabled={!isReady}
                        onClick={() => void handleHabitAction(habit.id, 'claim')}
                      >
                        {isReady
                          ? '✅ عدت على خير'
                          : `⏳ عدت على خير (${formatCountdown(unlockAtMs, nowMs)})`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
        ) : null}

        {typeof activeSection === 'object' && 'customId' in activeSection
          ? customSections
              .filter((s) => s.id === activeSection.customId)
              .map((section) => (
          <article className="card" key={section.id} style={{ gridColumn: '1 / -1' }}>
            <div className="card-head">
              <h2 className="card-title">
                <span
                  className="icon-badge"
                  style={{ background: 'var(--violet-soft)', color: 'var(--violet)' }}
                >
                  <SectionIcon kind="custom" />
                </span>
                {section.title}
                <span className="chip">قسم مخصص</span>
              </h2>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-soft"
                  style={{ padding: '5px 11px', fontSize: 12 }}
                  onClick={() =>
                    setAddingItemForSection((cur) => (cur === section.id ? null : section.id))
                  }
                >
                  + إضافة بند
                </button>
                <button
                  type="button"
                  className="btn btn-danger-soft"
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => void handleDeleteCustomSection(section.id)}
                >
                  حذف القسم
                </button>
              </div>
            </div>

            {addingItemForSection === section.id ? (
              <form
                onSubmit={(e) => void handleAddCustomItem(e, section.id)}
                style={{
                  background: 'var(--surface-soft)',
                  padding: 12,
                  borderRadius: 12,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  alignItems: 'center',
                }}
              >
                <input
                  className="input"
                  style={{ flex: '1 1 200px' }}
                  placeholder="عنوان البند (مثال: أذكار الصباح)"
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  required
                />
                <input
                  type="time"
                  className="input"
                  style={{ width: 140 }}
                  value={newItemTime}
                  onChange={(e) => setNewItemTime(e.target.value)}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={newItemNotify}
                    onChange={(e) => setNewItemNotify(e.target.checked)}
                  />
                  تنبيه
                </label>
                <button type="submit" className="btn btn-primary" style={{ padding: '8px 14px' }}>
                  حفظ البند
                </button>
              </form>
            ) : null}

            {section.items.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                لا توجد بنود في هذا القسم بعد.
              </div>
            ) : (
              <div
                className="item-list"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: 10,
                }}
              >
                {section.items.map((item) => (
                  <div className={`item-row ${item.completed ? 'done' : ''}`} key={item.id}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{item.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {item.scheduledTime ? formatTimeArabic(item.scheduledTime) : 'بدون وقت محدد'}
                        {item.notifyEnabled ? ' • تنبيه مفعّل' : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="done-btn"
                        onClick={() => void toggleCheckIn('custom_item', item.id)}
                      >
                        {item.completed ? 'تم ✓' : 'تم'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-soft"
                        style={{ padding: '6px 9px', fontSize: 12 }}
                        onClick={() => void handleDeleteCustomItem(section.id, item.id)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        ))
          : null}
      </div>

      {showAddSection ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10, 15, 12, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 60,
          }}
        >
          <form
            onSubmit={(e) => void handleAddCustomSection(e)}
            className="card"
            style={{ width: '100%', maxWidth: 420 }}
          >
            <h3 style={{ margin: 0, fontSize: 18 }}>✨ إضافة قسم مخصص جديد</h3>
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="newSectionTitle">اسم القسم</label>
              <input
                id="newSectionTitle"
                className="input"
                placeholder="مثال: الأذكار والقراءة"
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                required
              />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => setShowAddSection(false)}
              >
                إلغاء
              </button>
              <button type="submit" className="btn btn-primary">
                حفظ القسم
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {videoExercise ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10, 15, 12, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 60,
          }}
        >
          <div className="card" style={{ width: '100%', maxWidth: 540 }}>
            <div className="card-head">
              <h3 style={{ margin: 0, fontSize: 17 }}>▶ شرح التمرين: {videoExercise.title}</h3>
              <button
                type="button"
                className="btn btn-soft"
                style={{ padding: '4px 10px' }}
                onClick={() => setVideoExercise(null)}
              >
                ✕
              </button>
            </div>
            {(() => {
              const parsed = parseVideoUrl(videoExercise.videoUrl);
              if (parsed.kind === 'youtube') {
                return (
                  <iframe
                    title={videoExercise.title}
                    src={parsed.embedUrl}
                    style={{ width: '100%', aspectRatio: '16 / 9', border: 0, borderRadius: 12 }}
                    allowFullScreen
                  />
                );
              }
              if (parsed.kind === 'direct') {
                return (
                  <video
                    controls
                    src={parsed.embedUrl}
                    style={{ width: '100%', borderRadius: 12, background: '#000' }}
                  />
                );
              }
              return (
                <div style={{ padding: 16, background: 'var(--surface-soft)', borderRadius: 12 }}>
                  هذا الرابط خارجي، يمكنك فتحه مباشرة في نافذة جديدة.
                </div>
              );
            })()}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => setVideoExercise(null)}
              >
                إغلاق
              </button>
              <a
                href={videoExercise.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                فتح الرابط خارجياً ↗
              </a>
            </div>
          </div>
        </div>
      ) : null}
      {relapseHabit ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10, 15, 12, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 60,
          }}
        >
          <div className="card" style={{ width: '100%', maxWidth: 480 }}>
            <h3 style={{ margin: 0, fontSize: 18 }}>🛡️ تمهّل لحظة… أنت أقوى من هذه الرغبة</h3>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
              العادة: <strong>{relapseHabit.name}</strong> — تذكّر أسبابك:
            </p>
            <ul
              style={{
                background: 'var(--surface-soft)',
                borderRadius: 12,
                padding: '12px 24px',
                margin: 0,
                fontSize: 14,
              }}
            >
              {relapseHabit.reasons.map((r, idx) => (
                <li key={idx}>{r}</li>
              ))}
              <li>أنت واصلت {relapseHabit.cleanDays} أيام نظيفة — لحظة صبر تحفظ تعبك كله.</li>
              <li>غيّر مكانك فوراً أو توضأ أو اشرب كوب ماء وخذ نفساً عميقاً.</li>
            </ul>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setRelapseHabit(null)}
              >
                تماسكت ولن أنتكس 💪
              </button>
              <button
                type="button"
                className="btn btn-danger-soft"
                onClick={() => void handleHabitAction(relapseHabit.id, 'relapse')}
              >
                انتكست للأسف (إعادة التصفير)
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
