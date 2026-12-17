// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AIWorkoutWizard from '@/components/workouts/AIWorkoutWizard';
import { db } from '@/components/supabaseApi';
import { workoutAnswersFromProfile } from '@/lib/workout-prefill';

vi.mock('@/components/supabaseApi', () => ({ db: { UserProfile: { filter: vi.fn() } } }));
vi.mock('@/api/ai', () => ({ workoutPlan: vi.fn() }));

describe('workout builder answers from the profile', () => {
  it('maps goal and level, ignoring what it does not know', () => {
    expect(workoutAnswersFromProfile({ goal: 'muscle_gain', fitness_level: 'Intermediário' }))
      .toEqual({ objetivo: 'muscle_gain', nivel: 'intermediario' });
    expect(workoutAnswersFromProfile({ goal: 'whatever', fitness_level: null })).toEqual({});
    expect(workoutAnswersFromProfile(null)).toEqual({});
  });
});

describe('workout builder', () => {
  let root;
  afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

  it('shows the profile goal already chosen, and level on its step', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    db.UserProfile.filter.mockResolvedValue([{ goal: 'muscle_gain', fitness_level: 'Avançado' }]);
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => root.render(
      <QueryClientProvider client={new QueryClient()}>
        <AIWorkoutWizard userId="u1" onClose={() => {}} onWorkoutsGenerated={() => {}} />
      </QueryClientProvider>,
    ));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
    const chosen = () => [...document.querySelectorAll('button')].filter((b) => b.className.includes('bg-[#CEF17B]/15')).map((b) => b.textContent);
    expect(chosen().join()).toContain('Ganho de Massa');
    expect(document.body.textContent).toContain('Do seu perfil');
  });
});
