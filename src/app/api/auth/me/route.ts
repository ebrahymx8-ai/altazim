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
    const data = core.getUserSessionData(userId);
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
