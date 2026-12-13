import { NextResponse } from 'next/server';
import { handleApiError, unauthorizedResponse } from '@/lib/api-response';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return unauthorizedResponse();
    }
    const core = getServerCore();
    const dashboard = core.getDashboardBootstrap(userId);
    return NextResponse.json(dashboard, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
