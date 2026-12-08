// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OnboardingModal from '@/components/onboarding/OnboardingModal';
import { db } from '@/components/supabaseApi';
import { needsProfileSetup } from '@/lib/profile-setup';

vi.mock('@/components/supabaseApi', () => ({ db: { UserProfile: { upsert: vi.fn() } } }));
vi.mock('@/components/profile/ProfileAvatarPicker', () => ({ default: () => null }));

const user = { id: 'u1', email: 'a.very.long.email.prefix@example.com' };
const existing = { id: 'u1', display_name: 'Ana', avatar_url: 'photo.jpg', height: 165, age: 30, current_weight: 82, target_weight: 65 };
let root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text));
async function finish() {
  await act(async () => root.render(
    <QueryClientProvider client={new QueryClient()}>
      <OnboardingModal user={user} profile={existing} isOpen onComplete={() => {}} />
    </QueryClientProvider>,
  ));
  for (let step = 1; step < 6; step += 1) await act(async () => button('Continuar').click());
  await act(async () => button('Começar!').click());
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}

describe('profile setup', () => {
  it('is needed until goal and weight are known', () => {
    expect(needsProfileSetup(null)).toBe(true);
    expect(needsProfileSetup({ id: 'u1' })).toBe(true);
    expect(needsProfileSetup({ goal: 'weight_loss', current_weight: 82 })).toBe(false);
  });

  it('completes an existing row and keeps what it already had', async () => {
    db.UserProfile.upsert.mockResolvedValue({});
    await finish();
    expect(db.UserProfile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'u1', display_name: 'Ana', avatar_url: 'photo.jpg', weight: 82, objective: 'weight_loss' }),
      'id',
    );
  });

  it('never traps the user when saving fails', async () => {
    db.UserProfile.upsert.mockRejectedValue(new Error('column does not exist'));
    await finish();
    expect(document.querySelector('[role="alert"]')).not.toBeNull();
    await act(async () => button('Pular por agora').click());
    expect(button('Começar!')).toBeUndefined();
  });
});
