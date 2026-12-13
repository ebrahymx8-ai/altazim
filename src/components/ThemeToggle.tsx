'use client';

import { useState } from 'react';
import type { ThemeMode } from '@/core/types';

interface ThemeToggleProps {
  initialTheme?: ThemeMode;
  persistToServer?: boolean;
  onThemeChanged?: (theme: ThemeMode) => void;
}

export function ThemeToggle({
  initialTheme = 'light',
  persistToServer = true,
  onThemeChanged,
}: ThemeToggleProps) {
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const [saving, setSaving] = useState(false);

  async function handleToggle() {
    const nextTheme: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    onThemeChanged?.(nextTheme);

    if (!persistToServer) {
      return;
    }

    setSaving(true);
    try {
      await fetch('/api/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: nextTheme }),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <button
      type="button"
      className="btn btn-soft"
      onClick={handleToggle}
      disabled={saving}
      data-testid="theme-toggle"
      aria-label={theme === 'light' ? 'تفعيل الوضع الداكن' : 'تفعيل الوضع الفاتح'}
    >
      {theme === 'light' ? '🌙 الوضع الداكن' : '☀️ الوضع الفاتح'}
    </button>
  );
}
