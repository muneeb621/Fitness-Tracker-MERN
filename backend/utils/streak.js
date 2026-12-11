const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

/**
 * Compute current and longest streak from an array of workout dates.
 * The current streak counts consecutive days ending today or yesterday.
 */
const computeStreak = (dates) => {
  if (!dates.length) return { current: 0, longest: 0 };

  const unique = [...new Set(dates.map(dayKey))].sort().reverse();
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 86400000));

  let current = 0;
  const cursor = unique[0] === today || unique[0] === yesterday ? unique[0] : null;
  if (cursor) {
    const set = new Set(unique);
    let d = new Date(`${cursor}T00:00:00.000Z`);
    while (set.has(dayKey(d))) {
      current += 1;
      d = new Date(d.getTime() - 86400000);
    }
  }

  let longest = 1;
  let run = 1;
  const asc = [...unique].sort();
  for (let i = 1; i < asc.length; i += 1) {
    const prev = new Date(`${asc[i - 1]}T00:00:00.000Z`);
    const diff = (new Date(`${asc[i]}T00:00:00.000Z`) - prev) / 86400000;
    run = diff === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  return { current, longest: Math.max(longest, current) };
};

module.exports = { computeStreak, dayKey };
