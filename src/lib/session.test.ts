import { describe, expect, it } from 'vitest';
import { signSessionToken, verifySessionToken } from './session';

describe('Session Token Signing', () => {
  const secret = 'test-secret-key-at-least-32-chars-long';

  it('signs and verifies a valid session token', () => {
    const now = 1_700_000_000_000;
    const token = signSessionToken('user-123', secret, now);
    const verified = verifySessionToken(token, secret, now + 1000);
    expect(verified?.userId).toBe('user-123');
  });

  it('rejects tampered or expired session tokens', () => {
    const now = 1_700_000_000_000;
    const token = signSessionToken('user-123', secret, now);
    const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a');

    expect(verifySessionToken(tampered, secret, now + 1000)).toBeNull();
    expect(verifySessionToken(token, 'wrong-secret', now + 1000)).toBeNull();
    expect(verifySessionToken(token, secret, now + 31 * 24 * 60 * 60 * 1000)).toBeNull();
  });
});
