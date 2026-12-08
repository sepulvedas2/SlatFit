// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LoginScreen from '@/components/auth/LoginScreen';

const auth = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), authError: '' }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth }));

let root;
let container;
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<MemoryRouter><LoginScreen /></MemoryRouter>));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function submit() {
  await act(async () => container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
}
const alertText = () => container.querySelector('[role="alert"]')?.textContent;

describe('login screen errors', () => {
  it('says the email or password is wrong', async () => {
    auth.login.mockRejectedValue(new Error('Email ou senha incorretos.'));
    await submit();
    expect(alertText()).toBe('Email ou senha incorretos.');
  });

  it('moves an existing email to Entrar, where password recovery is', async () => {
    const message = 'Este email já tem conta. Entre ou use "Esqueci minha senha".';
    auth.register.mockRejectedValue(new Error(message));
    const registerTab = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Criar Conta');
    await act(async () => registerTab.click());
    await submit();
    expect(alertText()).toBe(message);
    expect(container.querySelector('a[href="/RecuperarSenha"]')).not.toBeNull();
  });
});
