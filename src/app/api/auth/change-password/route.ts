import { NextResponse } from 'next/server';
import { handleApiError, unauthorizedResponse } from '@/lib/api-response';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export async function POST(req: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return unauthorizedResponse();
    }

    const body = (await req.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    const core = getServerCore();
    core.changePassword({
      userId,
      currentPassword: typeof body.currentPassword === 'string' ? body.currentPassword : '',
      newPassword: typeof body.newPassword === 'string' ? body.newPassword : '',
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
