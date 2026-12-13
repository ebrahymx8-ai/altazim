import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/DashboardShell';
import { formatMakkahArabicHeaderDate } from '@/core/makkah-time';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    redirect('/login');
  }

  try {
    const data = getServerCore().getDashboardBootstrap(userId);
    const arabicDateLabel = formatMakkahArabicHeaderDate(new Date());
    return <DashboardShell initialData={data} arabicDateLabel={arabicDateLabel} />;
  } catch {
    redirect('/login');
  }
}
