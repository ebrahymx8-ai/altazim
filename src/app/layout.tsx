import type { Metadata } from 'next';
import type { ThemeMode } from '@/core/types';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';
import './globals.css';

export const metadata: Metadata = {
  title: 'مشروع التزم — يوم الالتزام',
  description:
    'منصة شخصية لتنظيم الالتزامات الدينية والبدنية والغذائية والتخلص من العادات السلبية ضمن يوم التزام واحد متكامل بتوقيت مكة المكرمة.',
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialTheme: ThemeMode = 'light';
  try {
    const userId = await getAuthenticatedUserId();
    if (userId) {
      const session = getServerCore().getUserSessionData(userId);
      initialTheme = session.preferences.theme;
    }
  } catch {
    initialTheme = 'light';
  }

  return (
    <html lang="ar" dir="rtl" data-theme={initialTheme}>
      <body>{children}</body>
    </html>
  );
}
