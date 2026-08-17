import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, setTokens } from './api';

describe('api client', () => {
  beforeEach(() => {
    localStorage.clear();
    setTokens(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('attaches the bearer token to authenticated requests', async () => {
    setTokens({ accessToken: 'test-access-token', refreshToken: 'test-refresh-token' });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true, message: 'OK', data: { hello: 'world' } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await api.get('/patients');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers.Authorization).toBe('Bearer test-access-token');
    expect(result).toEqual({ hello: 'world' });
  });

  it('throws with the server-provided message on a non-2xx response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false, message: 'Patient not found', error: 'NotFoundException', statusCode: 404 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.get('/patients/does-not-exist')).rejects.toThrow('Patient not found');
  });
});
