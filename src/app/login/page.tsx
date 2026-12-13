import { redirect } from 'next/navigation';
import { AuthPortal } from '@/components/AuthPortal';
import { getAuthenticatedUserId } from '@/lib/server-core';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const userId = await getAuthenticatedUserId();
  if (userId) {
    redirect('/');
  }

  return <AuthPortal />;
}
