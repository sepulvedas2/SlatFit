import { invokeFunction, request } from './transport';
import { entities } from './createEntityAPI';
import { saveUser, clearUser, getStoredToken } from '@/components/auth';

async function me() {
  const json = await request('/auth/me');
  const user = json?.user;
  if (!user) throw new Error('Not authenticated');
  const token = getStoredToken();
  if (token) saveUser(user, token);
  return user;
}

async function login(email, password) {
  const { data } = await invokeFunction('supabaseAuth', { action: 'login', email, password });
  if (data?.error) throw new Error(data.error);
  saveUser(data.user, data.token, data.refreshToken);
  return data.user;
}

async function register(email, password, full_name) {
  const { data } = await invokeFunction('supabaseAuth', {
    action: 'register',
    email,
    password,
    // The profile form limits the public name to 20 characters.
    full_name: (full_name ?? email.split('@')[0]).slice(0, 20),
  });
  if (data?.error) throw new Error(data.error);
  saveUser(data.user, data.token, data.refreshToken);
  return data.user;
}

async function logout() {
  // Revoke on the server without making the user wait for it. request() reads
  // the token before clearUser() removes it.
  if (getStoredToken()) {
    request('/auth/logout', { method: 'POST', retryAuth: false }).catch(() => {});
  }
  clearUser();
}

async function getBillingPlans() {
  return request('/billing/plans');
}

async function getSubscription() {
  const json = await request('/billing/subscription');
  return json?.subscription ?? null;
}

// -> { url } of the hosted Stripe Checkout page (url is null when already subscribed)
async function createCheckoutSession(plan) {
  return request('/billing/checkout-session', {
    method: 'POST',
    body: { plan },
  });
}

// Called after Stripe redirects back, so access unlocks without waiting on the webhook.
async function syncCheckout(sessionId) {
  const json = await request('/billing/sync-checkout', {
    method: 'POST',
    body: { sessionId },
  });
  return json?.subscription ?? null;
}

async function createPortalSession() {
  return request('/billing/portal-session', { method: 'POST' });
}

async function requestRefund() {
  return request('/billing/refund', { method: 'POST' });
}

export const api = {
  functions: { invoke: invokeFunction },
  auth: { me, login, register, logout },
  billing: {
    getPlans: getBillingPlans,
    getSubscription,
    createCheckoutSession,
    syncCheckout,
    createPortalSession,
    requestRefund,
  },
  entities,
};
