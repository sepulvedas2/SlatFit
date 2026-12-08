// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Subscription from '@/pages/Subscription';

vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ logout: vi.fn() }) }));
vi.mock('@/api/client', () => ({
  api: {
    billing: {
      getPlans: vi.fn(async () => ({ plans: [] })),
      getSubscription: vi.fn(async () => ({ hasAccess: false })),
      // No url and no navigation: the button stays locked, as when leaving for Stripe.
      createCheckoutSession: vi.fn(() => new Promise(() => {})),
    },
  },
}));

let root;
let container;
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><Subscription /></MemoryRouter>
    </QueryClientProvider>,
  ));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const button = (text) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text));

it('unlocks the payment button when the browser restores the page after Back', async () => {
  await act(async () => button('Ir para o pagamento').click());
  expect(button('Abrindo pagamento seguro').disabled).toBe(true);

  const restored = new Event('pageshow');
  Object.defineProperty(restored, 'persisted', { value: true });
  await act(async () => { window.dispatchEvent(restored); });

  expect(button('Ir para o pagamento')?.disabled).toBe(false);
});
