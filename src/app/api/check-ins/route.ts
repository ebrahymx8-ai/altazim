import { NextResponse } from 'next/server';
import type { CheckInItemType } from '@/core/types';
import { handleApiError } from '@/lib/api-response';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

const VALID_ITEM_TYPES = new Set<CheckInItemType>(['prayer', 'exercise', 'meal', 'custom_item']);

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'غير مصرح.' }, { status: 401 });
    }

    const body = (await request.json()) as { itemType?: string; itemKey?: string };
    if (!body.itemType || !VALID_ITEM_TYPES.has(body.itemType as CheckInItemType) || !body.itemKey) {
      return NextResponse.json({ error: 'بيانات الإتمام غير صالحة.' }, { status: 400 });
    }

    const result = getServerCore().toggleCheckIn(
      userId,
      body.itemType as CheckInItemType,
      body.itemKey,
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
