import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { buildSessionCookie, getServerCore } from '@/lib/server-core';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const core = getServerCore();
    const result = core.registerUser({
      username: typeof body.username === 'string' ? body.username : '',
      password: typeof body.password === 'string' ? body.password : '',
    });

    const response = NextResponse.json(result, { status: 201 });
    response.cookies.set(buildSessionCookie(result.user.id, req));
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
