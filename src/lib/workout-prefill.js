const GOALS = new Set(['weight_loss', 'muscle_gain', 'maintenance']);
const LEVELS = { iniciante: 'iniciante', intermediario: 'intermediario', avancado: 'avancado' };

// Answers to the workout builder that the profile already holds.
export function workoutAnswersFromProfile(profile) {
  const answers = {};
  if (GOALS.has(profile?.goal)) answers.objetivo = profile.goal;
  // Profile levels are written "Intermediário"; the builder uses "intermediario".
  const level = String(profile?.fitness_level ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (LEVELS[level]) answers.nivel = LEVELS[level];
  return answers;
}
