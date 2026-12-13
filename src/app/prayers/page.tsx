import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/DashboardShell';
import { formatMakkahArabicHeaderDate } from '@/core/makkah-time';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export const dynamic = 'force-dynamic';

export default async function PrayersPage() {
  const userId = await getAuthenticatedUserId();
  if (!userId) redirect('/login');

  try {
    const data = getServerCore().getDashboardBootstrap(userId);
    return (
      <DashboardShell
        initialData={data}
        arabicDateLabel={formatMakkahArabicHeaderDate(new Date())}
        activeSection="prayer"
      />
    );
  } catch {
    redirect('/login');
  }
}
