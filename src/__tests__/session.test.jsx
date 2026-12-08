// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '@/api/transport';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { getStoredRefreshToken, getStoredToken, saveUser } from '@/components/auth';

const user = { id: 'u1', email: 'a@b.com' };
const reply = (status, body = {}) => ({ ok: status < 400, status, statusText: '', json: async () => body });

// Backend where only "new-token" is valid, and /auth/refresh answers `refreshStatus`.
function backend({ refreshStatus = 200, meStatus } = {}) {
  const fetch = vi.fn(async (url, { headers }) => {
    if (url.endsWith('/auth/refresh')) {
      return reply(refreshStatus, { user, token: 'new-token', refreshToken: 'new-refresh' });
    }
    if (meStatus) return reply(meStatus);
    return headers.Authorization === 'Bearer new-token' ? reply(200, { user }) : reply(401);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
const refreshCalls = (fetch) => fetch.mock.calls.filter(([url]) => url.endsWith('/auth/refresh')).length;

beforeEach(() => {
  localStorage.clear();
  saveUser(user, 'old-token', 'old-refresh');
});
afterEach(() => vi.unstubAllGlobals());

describe('expired access token', () => {
  it('is renewed once and the requests are retried', async () => {
    const fetch = backend();
    await expect(Promise.all([request('/a'), request('/b')])).resolves.toEqual([{ user }, { user }]);
    expect(refreshCalls(fetch)).toBe(1);
    expect(getStoredToken()).toBe('new-token');
    expect(getStoredRefreshToken()).toBe('new-refresh');
  });

  it('ends the session when it cannot be renewed', async () => {
    backend({ refreshStatus: 401 });
    const expired = vi.fn();
    window.addEventListener('slatfit:session-expired', expired);
    await expect(request('/a')).rejects.toMatchObject({ status: 401 });
    window.removeEventListener('slatfit:session-expired', expired);
    expect(getStoredToken()).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when the renewal hits a server error', async () => {
    backend({ refreshStatus: 503 });
    await expect(request('/a')).rejects.toMatchObject({ status: 503 });
    expect(getStoredRefreshToken()).toBe('old-refresh');
  });
});

describe('opening the app', () => {
  async function open() {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    const root = createRoot(container);
    const Probe = () => <span>{String(useAuth().isAuthenticated)}</span>;
    await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>));
    const text = container.textContent;
    await act(async () => root.unmount());
    return text;
  }

  it('stays signed in when the server is failing', async () => {
    backend({ meStatus: 500 });
    expect(await open()).toBe('true');
    expect(getStoredToken()).toBe('old-token');
  });

  it('stays signed in when the network is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    expect(await open()).toBe('true');
  });

  it('signs out when the session is really over', async () => {
    backend({ refreshStatus: 401 });
    expect(await open()).toBe('false');
    expect(getStoredToken()).toBeNull();
  });
});
