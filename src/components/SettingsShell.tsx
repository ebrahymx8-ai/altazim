'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import type { AuthSessionResult } from '@/core/types';
import {
  playGentleChime,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from '@/lib/notifications';
import { ThemeToggle } from './ThemeToggle';

interface SettingsShellProps {
  initialSession: AuthSessionResult;
}

export function SettingsShell({ initialSession }: SettingsShellProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const [prePrayerMinutes, setPrePrayerMinutes] = useState(
    initialSession.preferences.prePrayerMinutes,
  );
  const [breakfastTime, setBreakfastTime] = useState(initialSession.preferences.breakfastTime);
  const [lunchTime, setLunchTime] = useState(initialSession.preferences.lunchTime);
  const [dinnerTime, setDinnerTime] = useState(initialSession.preferences.dinnerTime);
  const [prefMessage, setPrefMessage] = useState<string | null>(null);
  const [prefError, setPrefError] = useState<string | null>(null);
  const [savingPref, setSavingPref] = useState(false);

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (newPassword !== confirmPassword) {
      setPwError('كلمة المرور الجديدة وتأكيدها غير متطابقين.');
      return;
    }

    setSavingPw(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPwError(data.error ?? 'تعذر تغيير كلمة المرور.');
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess('تم تغيير كلمة المرور بنجاح.');
    } catch {
      setPwError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSavingPw(false);
    }
  }

  async function handlePreferencesSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPrefMessage(null);
    setPrefError(null);
    setSavingPref(true);

    try {
      const res = await fetch('/api/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prePrayerMinutes: Number(prePrayerMinutes),
          breakfastTime,
          lunchTime,
          dinnerTime,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPrefError(data.error ?? 'تعذر حفظ الإعدادات.');
        return;
      }
      setPrefMessage('تم حفظ الإعدادات بنجاح.');
    } catch {
      setPrefError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSavingPref(false);
    }
  }

  return (
    <main className="app-wrap">
      <header className="dash-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="logo-box">ت</div>
          <div>
            <h1 style={{ margin: 0, fontSize: 18 }}>الإعدادات وكلمة المرور</h1>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              المستخدم: {initialSession.user.username}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <ThemeToggle initialTheme={initialSession.preferences.theme} />
          <Link href="/" className="btn btn-soft">
            العودة للوحة الرئيسية
          </Link>
        </div>
      </header>

      <div className="two-col">
        <section className="card">
          <h2 className="card-title">🔐 تغيير كلمة المرور</h2>
          <form onSubmit={handlePasswordSubmit}>
            <div className="field">
              <label htmlFor="currentPassword">كلمة المرور الحالية</label>
              <input
                id="currentPassword"
                type="password"
                className="input"
                placeholder="••••••••"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="newPassword">كلمة المرور الجديدة</label>
              <input
                id="newPassword"
                type="password"
                className="input"
                placeholder="••••••••"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="confirmPassword">تأكيد كلمة المرور الجديدة</label>
              <input
                id="confirmPassword"
                type="password"
                className="input"
                placeholder="••••••••"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            {pwError ? (
              <div className="alert-error" style={{ marginBottom: 12 }} role="alert">
                {pwError}
              </div>
            ) : null}
            {pwSuccess ? (
              <div className="alert-success" style={{ marginBottom: 12 }} role="status">
                {pwSuccess}
              </div>
            ) : null}

            <button type="submit" className="btn btn-primary" disabled={savingPw}>
              {savingPw ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title">🔔 تفضيلات التنبيه وأوقات الوجبات</h2>
          <form onSubmit={handlePreferencesSubmit}>
            <div className="field">
              <label htmlFor="prePrayerMinutes">تنبيه اقتراب الصلاة (بالدقائق)</label>
              <input
                id="prePrayerMinutes"
                type="number"
                className="input"
                min={1}
                max={60}
                value={prePrayerMinutes}
                onChange={(e) => setPrePrayerMinutes(Number(e.target.value))}
              />
            </div>

            <div className="two-col" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="breakfastTime">الفطور</label>
                <input
                  id="breakfastTime"
                  type="time"
                  className="input"
                  value={breakfastTime}
                  onChange={(e) => setBreakfastTime(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="lunchTime">الغداء</label>
                <input
                  id="lunchTime"
                  type="time"
                  className="input"
                  value={lunchTime}
                  onChange={(e) => setLunchTime(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="dinnerTime">العشاء</label>
              <input
                id="dinnerTime"
                type="time"
                className="input"
                value={dinnerTime}
                onChange={(e) => setDinnerTime(e.target.value)}
              />
            </div>

            {prefError ? (
              <div className="alert-error" style={{ marginBottom: 12 }} role="alert">
                {prefError}
              </div>
            ) : null}
            {prefMessage ? (
              <div className="alert-success" style={{ marginBottom: 12 }} role="status">
                {prefMessage}
              </div>
            ) : null}

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary" disabled={savingPref}>
                {savingPref ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
              </button>
              <button
                type="button"
                className="btn btn-soft"
                onClick={async () => {
                  const perm = await requestBrowserNotificationPermission();
                  playGentleChime();
                  sendBrowserNotification(
                    'اختبار إشعارات التزم',
                    'تم تفعيل التنبيهات بنجاح بتوقيت مكة المكرمة.',
                  );
                  setPrefMessage(
                    perm === 'granted'
                      ? 'تم إرسال إشعار تجريبي وصوت التنبيه بنجاح.'
                      : 'تم تشغيل التنبيه الصوتي (صلاحية إشعارات المتصفح: ' + perm + ').',
                  );
                }}
              >
                🔔 اختبار الإشعارات
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
