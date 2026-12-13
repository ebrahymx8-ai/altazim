import { NextResponse } from 'next/server';
import type { ActivityType } from '@/core/types';
import { handleApiError } from '@/lib/api-response';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return NextResponse.json({ error: 'غير مصرح.' }, { status: 401 });

    const body = (await request.json()) as {
      dayOfWeek?: number;
      title?: string;
      activityType?: ActivityType;
      videoUrl?: string;
    };

    const created = getServerCore().createWorkoutExercise(userId, {
      dayOfWeek: Number(body.dayOfWeek ?? 0),
      title: body.title ?? '',
      activityType: body.activityType ?? 'weights',
      videoUrl: body.videoUrl ?? '',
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

    const body = (await request.json()) as {
      id?: string;
      title?: string;
      activityType?: ActivityType;
      videoUrl?: string;
    };

    if (!body.id) {
      return NextResponse.json({ error: 'معرف التمرين مطلوب.' }, { status: 400 });
    }

    const updated = getServerCore().updateWorkoutExercise(userId, body.id, {
      title: body.title ?? '',
      activityType: body.activityType ?? 'weights',
      videoUrl: body.videoUrl ?? '',
    });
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
      return NextResponse.json({ error: 'معرف التمرين مطلوب.' }, { status: 400 });
    }

    getServerCore().deleteWorkoutExercise(userId, body.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
