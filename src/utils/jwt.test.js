import { describe, expect, it } from 'vitest';
import { decodeJwt } from './jwt';

function makeToken(payload) {
  const base64url = (obj) => btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url(payload)}.signature`;
}

describe('decodeJwt', () => {
  it('decodes a well-formed JWT payload', () => {
    const token = makeToken({ sub: 'user-1', clinicId: 'clinic-1', role: 'physician', userCode: 'HG001-DOC' });
    expect(decodeJwt(token)).toEqual({ sub: 'user-1', clinicId: 'clinic-1', role: 'physician', userCode: 'HG001-DOC' });
  });

  it('returns null for a malformed token instead of throwing', () => {
    expect(decodeJwt('not-a-valid-jwt')).toBeNull();
  });
});
