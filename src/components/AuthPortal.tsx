'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ThemeToggle } from './ThemeToggle';

type AuthMode = 'register' | 'login';

export function AuthPortal() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'تعذر إتمام الطلب، يرجى المحاولة مرة أخرى.');
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="app-wrap">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <ThemeToggle initialTheme="light" persistToServer={false} />
      </div>

      <section className="auth-shell">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <div className="logo-box">ت</div>
          <div>
            <h1 style={{ margin: 0, fontSize: 20 }}>مشروع التزم</h1>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              تنظيم صلاتك، رياضتك، وجباتك، وثباتك ضمن يوم الالتزام
            </div>
          </div>
        </div>

        <div className="auth-switch" role="tablist" aria-label="اختيار وضع الدخول">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'active' : ''}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            تسجيل جديد
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            دخول
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="username">اسم المستخدم</label>
            <input
              id="username"
              name="username"
              type="text"
              className="input"
              placeholder="مثال: ibrahim"
              autoComplete="username"
              required
              minLength={3}
              maxLength={32}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="password">كلمة المرور</label>
            <input
              id="password"
              name="password"
              type="password"
              className="input"
              placeholder="••••••••"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error ? (
            <div className="alert-error" style={{ marginBottom: 14 }} role="alert">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 6 }}
            disabled={submitting}
          >
            {submitting
              ? 'جاري التنفيذ...'
              : mode === 'register'
                ? 'تسجيل المستخدم والبدء'
                : 'تسجيل الدخول'}
          </button>
        </form>

        <p
          style={{
            fontSize: 12,
            color: 'var(--text-muted)',
            textAlign: 'center',
            margin: '14px 0 0',
          }}
        >
          يتم تجهيز الأقسام الأربعة وقالب الجدول الأسبوعي للتمارين ومواعيد الوجبات تلقائياً فور
          التسجيل.
        </p>
      </section>
    </main>
  );
}
