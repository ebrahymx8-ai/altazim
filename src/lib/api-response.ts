import { NextResponse } from 'next/server';
import { AppError } from '@/core/errors';

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.statusCode },
    );
  }
  console.error('[API Error]', err);
  return NextResponse.json(
    { error: 'حدث خطأ غير متوقع في الخادم.', code: 'INTERNAL_ERROR' },
    { status: 500 },
  );
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: 'يجب تسجيل الدخول أولاً.', code: 'UNAUTHORIZED' },
    { status: 401 },
  );
}
