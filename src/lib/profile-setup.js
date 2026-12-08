// Signup creates an empty profile row, so a row existing doesn't mean the user
// ever told us their goal and weight.
export function needsProfileSetup(profile) {
  return !profile?.goal || !profile?.current_weight;
}
