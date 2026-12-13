import { NextResponse } from 'next/server';
import type { UpdatePreferencesInput } from '@/core/types';
import { handleApiError, unauthorizedResponse } from '@/lib/api-response';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export async function PATCH(req: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return unauthorizedResponse();
    }

    const body = (await req.json()) as UpdatePreferencesInput;
    const core = getServerCore();
    const preferences = core.updatePreferences(userId, body);
    return NextResponse.json({ preferences }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
