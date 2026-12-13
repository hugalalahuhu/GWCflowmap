// Turns raw reviews into summaries. Pure functions: no network, no React.
export const PRODUCTS = [
  { key: 'pads_availability', label: 'Sanitary pads' },
  { key: 'tampons_availability', label: 'Tampons' },
  { key: 'cups_availability', label: 'Menstrual cups' },
  { key: 'other_availability', label: 'Other products' },
];
export const RATINGS = [
  { key: 'privacy_rating', label: 'Privacy and discretion' },
  { key: 'respectful_treatment_rating', label: 'Respectful treatment by staff' },
  { key: 'comfort_rating', label: 'Comfort while purchasing' },
];
export const ANSWERS = {
  available: 'Available',
  sometimes: 'Sometimes available',
  unavailable: 'Unavailable',
  not_sure: 'Not sure',
};
const USUALLY = {
  available: 'Usually available',
  sometimes: 'Sometimes available',
  unavailable: 'Usually unavailable',
};

export const RECENT_DAYS = 90;
export const MIN_FOR_AVERAGE = 3;
export const PRIVACY_THRESHOLD = 4;
export const UNSAFE_MIN = 2; // recent unsafe reports needed before a place is marked unsafe
const DAY = 86_400_000;

export const reviewDate = (r) => new Date(r.updated_at ?? r.created_at);
const newestFirst = (a, b) => reviewDate(b) - reviewDate(a);
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
const known = (v) => v && v !== 'not_sure';

export function timeAgo(date, now = new Date()) {
  const days = Math.floor((now - new Date(date)) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  if (days < 365) {
    const months = Math.floor(days / 30);
    return months === 1 ? '1 month ago' : `${months} months ago`;
  }
  const years = Math.floor(days / 365);
  return years === 1 ? '1 year ago' : `${years} years ago`;
}

export function summarizeProduct(reviews, key, now = new Date()) {
  const reports = reviews
    .filter((r) => known(r[key]))
    .sort(newestFirst)
    .map((r) => ({ answer: r[key], date: reviewDate(r) }));
  const recent = reports.filter((r) => now - r.date <= RECENT_DAYS * DAY);
  const latest = reports[0] ?? null;
  let headline = 'No reports yet';
  let tone = null;

  if (latest && recent.length === 0) {
    headline = `No recent reports. Last one, ${timeAgo(latest.date, now)}: ${ANSWERS[latest.answer].toLowerCase()}`;
  } else if (recent.length >= MIN_FOR_AVERAGE) {
    const counts = {};
    recent.forEach((r) => { counts[r.answer] = (counts[r.answer] ?? 0) + 1; });
    const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const majority = n > recent.length / 2;
    headline = majority ? USUALLY[top] : 'Reports differ';
    tone = majority ? top : 'sometimes';
  } else if (recent.length > 0) {
    headline = `Reported ${ANSWERS[latest.answer].toLowerCase()} ${timeAgo(latest.date, now)}`;
    tone = latest.answer;
  }
  return { headline, tone, reports, recentCount: recent.length, latest };
}

export function summarizeRating(reviews, key) {
  const values = [...reviews].sort(newestFirst).map((r) => r[key]).filter((v) => v != null);
  return {
    count: values.length,
    average: values.length >= MIN_FOR_AVERAGE ? mean(values) : null,
    values,
  };
}

// Unsafe reports count only while recent. One report is shown as a warning; UNSAFE_MIN mark the place.
export function summarizeSafety(reviews, now = new Date()) {
  const recent = reviews.filter((r) => r.unsafe === true && now - reviewDate(r) <= RECENT_DAYS * DAY).length;
  return { recent, marked: recent >= UNSAFE_MIN };
}

export function summarizePlace(reviews, now = new Date()) {
  const perReview = reviews
    .map((r) => RATINGS.map((x) => r[x.key]).filter((v) => v != null))
    .filter((v) => v.length)
    .map(mean);
  return {
    count: reviews.length,
    safety: summarizeSafety(reviews, now),
    overall: {
      count: perReview.length,
      average: perReview.length >= MIN_FOR_AVERAGE ? mean(perReview) : null,
    },
    products: Object.fromEntries(PRODUCTS.map((p) => [p.key, summarizeProduct(reviews, p.key, now)])),
    ratings: Object.fromEntries(RATINGS.map((r) => [r.key, summarizeRating(reviews, r.key)])),
    latest: reviews.length ? reviewDate([...reviews].sort(newestFirst)[0]) : null,
  };
}

export function groupByPlace(reviews) {
  const map = new Map();
  for (const r of reviews) {
    if (!map.has(r.place_id)) map.set(r.place_id, []);
    map.get(r.place_id).push(r);
  }
  return map;
}

export const FILTERS = [
  { id: 'reviewed', label: 'Has community reviews' },
  { id: 'pads_availability', label: 'Sanitary pads reported' },
  { id: 'tampons_availability', label: 'Tampons reported' },
  { id: 'cups_availability', label: 'Menstrual cups reported' },
  { id: 'privacy', label: `Privacy ${PRIVACY_THRESHOLD}.0 or higher` },
  { id: 'unsafe', label: 'Marked unsafe by the community' },
];

// A product counts as "reported" when the newest recent answer is available or sometimes.
export function matchesFilters(summary, active) {
  return [...active].every((id) => {
    if (id === 'reviewed') return summary.count > 0;
    if (id === 'unsafe') return summary.safety.marked;
    if (id === 'privacy') {
      const { average } = summary.ratings.privacy_rating;
      return average != null && average >= PRIVACY_THRESHOLD;
    }
    const p = summary.products[id];
    return p.recentCount > 0 && ['available', 'sometimes'].includes(p.latest.answer);
  });
}

export const hasAnswer = (form) =>
  form.unsafe === true || PRODUCTS.some((p) => known(form[p.key])) || RATINGS.some((r) => form[r.key] != null);
