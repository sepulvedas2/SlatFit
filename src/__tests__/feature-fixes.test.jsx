// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as ai from '@/api/ai';
import { entities } from '@/api/createEntityAPI';
import MealGenerator from '@/components/nutrition/MealGenerator';
import { portionGrams } from '@/lib/portion';
import { sessionDates, streakDays } from '@/lib/workout-stats';

const reply = (body, status = 200) => ({ ok: status < 400, status, statusText: '', json: async () => body });
const stub = (response) => {
  const fetch = vi.fn(async () => response);
  vi.stubGlobal('fetch', fetch);
  return () => JSON.parse(fetch.mock.calls[0][1].body);
};
afterEach(() => vi.unstubAllGlobals());

describe('profile fields', () => {
  it('exposes the stored columns under the names the screens read', async () => {
    stub(reply({ data: [{ id: 'u1', objective: 'weight_loss', weight: 82, goal_weight: 65, biotype: 'endomorph' }] }));
    const [profile] = await entities.UserProfile.filter({ id: 'u1' });
    expect(profile).toMatchObject({ goal: 'weight_loss', current_weight: 82, target_weight: 65, body_type: 'endomorph' });
  });
});

describe('AI requests', () => {
  it('leaves out empty profile fields the server would reject', async () => {
    const sent = stub(reply({ result: 'ok' }));
    await ai.mealPlan({ mode: 'suggestion', gender: null, goal: undefined, weight: 82 });
    expect(sent()).toEqual({ mode: 'suggestion', weight: 82 });
  });

  it('keeps a long chat within the server limit', async () => {
    const sent = stub(reply({ result: 'ok' }));
    const history = Array.from({ length: 31 }, (_, i) => ({ role: i % 2 ? 'user' : 'assistant', content: `m${i}` }));
    await ai.chat({ persona: 'assistant', message: 'oi', history, context: {} });
    expect(sent().history).toHaveLength(20);
    expect(sent().history.at(-1).content).toBe('m30');
  });

  it('shows an error instead of spinning when the meal plan fails', async () => {
    stub(reply({ error: 'Invalid input' }, 400));
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => root.render(<MealGenerator userProfile={null} />));
    const button = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('sugestão pronta'));
    await act(async () => button.click());
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).not.toContain('Gerando');
    await act(async () => root.unmount());
  });
});

describe('finished workouts', () => {
  it('counts own and plan workouts once each', () => {
    const logs = [{ completed_date: '2026-12-08' }, { completed_date: '2026-12-08' }];
    const plan = [{ completed: true, completed_date: '2026-12-08' }, { completed: true, completed_date: '2026-12-01' }];
    expect(sessionDates(logs, plan)).toEqual(['2026-12-01', '2026-12-08', '2026-12-08']);
  });

  it('counts a streak in local days', () => {
    const today = new Date(2026, 11, 8, 22);
    expect(streakDays(['2026-12-07', '2026-12-08'], today)).toBe(2);
    expect(streakDays(['2026-12-07'], today)).toBe(1);
    expect(streakDays(['2026-12-05'], today)).toBe(0);
  });
});

describe('portion weight', () => {
  it('reads the grams, not the unit count', () => {
    expect(portionGrams('1 unidade média (118g)')).toBe(118);
    expect(portionGrams('300 ml')).toBe(300);
    expect(portionGrams('1 prato')).toBeNull();
  });
});
