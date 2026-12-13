import { NextResponse } from 'next/server';
import { buildClearedSessionCookie } from '@/lib/server-core';

export async function POST(req: Request) {
  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(buildClearedSessionCookie(req));
  return response;
}
