import { format, subDays } from 'date-fns';

const day = (date) => format(date, 'yyyy-MM-dd');

// One date per finished workout. Every completion (own, AI or ready-made plan)
// writes workout_logs; daily_workouts only has plan days, a few without a log.
export function sessionDates(workoutLogs, dailyWorkouts) {
  const count = (rows) => rows.reduce((map, row) => {
    if (row.completed_date) map.set(row.completed_date, (map.get(row.completed_date) || 0) + 1);
    return map;
  }, new Map());
  const logged = count(workoutLogs);
  const planned = count(dailyWorkouts.filter((row) => row.completed));
  return [...new Set([...logged.keys(), ...planned.keys()])]
    .sort()
    .flatMap((date) => Array(Math.max(logged.get(date) || 0, planned.get(date) || 0)).fill(date));
}

// Consecutive training days up to today; still alive if the last one was yesterday.
export function streakDays(dates, today = new Date()) {
  const trained = new Set(dates);
  let cursor = trained.has(day(today)) ? today : subDays(today, 1);
  let streak = 0;
  while (trained.has(day(cursor))) {
    streak += 1;
    cursor = subDays(cursor, 1);
  }
  return streak;
}
