import { redirect } from 'next/navigation';
import { SettingsShell } from '@/components/SettingsShell';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    redirect('/login');
  }

  const session = getServerCore().getUserSessionData(userId);
  return <SettingsShell initialSession={session} />;
}
