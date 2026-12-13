import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return NextResponse.json({ error: 'غير مصرح.' }, { status: 401 });

    const body = (await request.json()) as { title?: string };
    const created = getServerCore().createCustomSection(userId, { title: body.title ?? '' });
    return NextResponse.json(created, { status: 201 });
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
      return NextResponse.json({ error: 'معرف القسم مطلوب.' }, { status: 400 });
    }
    getServerCore().deleteCustomSection(userId, body.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
