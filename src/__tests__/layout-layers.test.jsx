// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import Layout from '@/Layout';

vi.mock('@/components/ThemeContext', () => ({
  ThemeProvider: ({ children }) => children,
  useTheme: () => ({ isDark: false }),
}));

// Pop-ups (Radix dialogs, bottom sheets, the profile editor) sit at z-index 50.
// If the bottom menu is above them it covers their buttons, as on iPhones
// where it is taller because of the home bar.
it('keeps the bottom menu under pop-ups', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<MemoryRouter><Layout>content</Layout></MemoryRouter>));
  const nav = document.querySelector('nav');
  const css = [...document.querySelectorAll('style')].map((s) => s.textContent).join('');
  const classZ = Number(css.match(/\.bottom-navigation\s*{[^}]*z-index:\s*(\d+)/)?.[1]);
  expect(Number(nav.style.zIndex)).toBeLessThan(50);
  expect(classZ).toBeLessThan(50);
  await act(async () => root.unmount());
});
