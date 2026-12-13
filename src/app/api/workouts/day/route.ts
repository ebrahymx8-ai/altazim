import { NextResponse } from 'next/server';
import type { ActivityType } from '@/core/types';
import { handleApiError } from '@/lib/api-response';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

const VALID_TYPES = new Set<ActivityType>(['weights', 'cardio', 'rest', 'swimming']);

export async function PATCH(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return NextResponse.json({ error: 'غير مصرح.' }, { status: 401 });

    const body = (await request.json()) as { dayOfWeek?: number; activityType?: string };
    if (
      typeof body.dayOfWeek !== 'number' ||
      !body.activityType ||
      !VALID_TYPES.has(body.activityType as ActivityType)
    ) {
      return NextResponse.json({ error: 'بيانات اليوم غير صالحة.' }, { status: 400 });
    }

    const updated = getServerCore().setWorkoutDayActivity(
      userId,
      body.dayOfWeek,
      body.activityType as ActivityType,
    );
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
