import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return NextResponse.json({ error: 'غير مصرح.' }, { status: 401 });

    const body = (await request.json()) as { name?: string; reasons?: string[] };
    const created = getServerCore().createBadHabit(userId, {
      name: body.name ?? '',
      reasons: Array.isArray(body.reasons) ? body.reasons : [],
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return NextResponse.json({ error: 'غير مصرح.' }, { status: 401 });

    const body = (await request.json()) as { id?: string; action?: 'claim' | 'relapse' };
    if (!body.id || (body.action !== 'claim' && body.action !== 'relapse')) {
      return NextResponse.json({ error: 'طلب غير صالح.' }, { status: 400 });
    }

    const core = getServerCore();
    const updated =
      body.action === 'claim'
        ? core.claimHabitCleanDay(userId, body.id)
        : core.recordHabitRelapse(userId, body.id);

    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return NextResponse.json({ error: 'غير مصرح.' }, { status: 401 });

    const body = (await request.json()) as { id?: string };
    if (!body.id) {
      return NextResponse.json({ error: 'معرف العادة مطلوب.' }, { status: 400 });
    }

    getServerCore().deleteBadHabit(userId, body.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
