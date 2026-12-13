import { describe, expect, it } from 'vitest';
import { hasAnswer, matchesFilters, summarizePlace, summarizeSafety } from '../src/lib/aggregate';
import { configProblems } from '../src/lib/config';

const now = new Date('2026-12-13T12:00:00Z');
const review = (daysAgo, fields = {}) => {
  const d = new Date(now - daysAgo * 86_400_000).toISOString();
  return { created_at: d, updated_at: d, ...fields };
};
const pads = (list) => summarizePlace(list, now).products.pads_availability;

describe('aggregation', () => {
  it('claims nothing with no reviews', () => {
    const s = summarizePlace([], now);
    expect(s.count).toBe(0);
    expect(s.overall.average).toBeNull();
    expect(s.products.pads_availability.headline).toBe('No reports yet');
  });

  it('does not average a single review', () => {
    const s = summarizePlace([review(1, { privacy_rating: 5, pads_availability: 'available' })], now);
    expect(s.ratings.privacy_rating).toMatchObject({ count: 1, average: null, values: [5] });
    expect(s.overall.average).toBeNull();
    expect(s.products.pads_availability.headline).toBe('Reported available yesterday');
  });

  it('averages from three ratings and ignores skipped answers', () => {
    const list = [5, 4, 3].map((n) => review(1, { privacy_rating: n })).concat(review(1, { comfort_rating: 1 }));
    const s = summarizePlace(list, now);
    expect(s.ratings.privacy_rating).toMatchObject({ count: 3, average: 4 });
    expect(s.overall).toMatchObject({ count: 4, average: 3.25 });
  });

  it('says "usually" only with a recent majority', () => {
    const a = (d, v) => review(d, { pads_availability: v });
    expect(pads([a(1, 'available'), a(2, 'available'), a(3, 'unavailable')]).headline).toBe('Usually available');
    expect(pads([a(1, 'available'), a(2, 'sometimes'), a(3, 'unavailable')]).headline).toBe('Reports differ');
    expect(pads([a(100, 'available'), a(120, 'available'), a(130, 'available')]).headline).toMatch(/^No recent reports/);
    expect(pads([a(1, 'not_sure')]).headline).toBe('No reports yet');
  });

  it('handles twelve reviews', () => {
    const list = Array.from({ length: 12 }, (_, i) => review(i, { privacy_rating: i % 2 ? 5 : 4, tampons_availability: 'sometimes' }));
    const s = summarizePlace(list, now);
    expect(s.ratings.privacy_rating).toMatchObject({ count: 12, average: 4.5 });
    expect(s.products.tampons_availability.headline).toBe('Sometimes available');
  });

  it('filters on the newest recent report and on enough privacy ratings', () => {
    const match = (list, id) => matchesFilters(summarizePlace(list, now), new Set([id]));
    const a = (d, v) => review(d, { pads_availability: v });
    expect(match([a(5, 'available')], 'pads_availability')).toBe(true);
    expect(match([a(1, 'unavailable'), a(5, 'available')], 'pads_availability')).toBe(false);
    expect(match([a(200, 'available')], 'pads_availability')).toBe(false);
    expect(match([review(1, { privacy_rating: 5 })], 'privacy')).toBe(false);
    expect(match([1, 2, 3].map(() => review(1, { privacy_rating: 4 })), 'privacy')).toBe(true);
  });

  it('requires a real answer', () => {
    expect(hasAnswer({ written_review: 'hi', pads_availability: 'not_sure' })).toBe(false);
    expect(hasAnswer({ comfort_rating: 1 })).toBe(true);
  });

  it('rejects secret Supabase keys', () => {
    const base = { supabaseUrl: 'https://x.supabase.co' };
    const jwt = `a.${btoa(JSON.stringify({ role: 'service_role' }))}.c`;
    expect(configProblems({ ...base, supabaseKey: 'sb_secret_x' })).toHaveLength(1);
    expect(configProblems({ ...base, supabaseKey: jwt })).toHaveLength(1);
    expect(configProblems({ ...base, supabaseKey: 'sb_publishable_x' })).toHaveLength(0);
  });

  it('marks a place unsafe only after enough recent reports', () => {
    const flag = (d) => review(d, { unsafe: true });
    expect(summarizeSafety([flag(1)], now)).toEqual({ recent: 1, marked: false });
    expect(summarizeSafety([flag(1), flag(10)], now)).toEqual({ recent: 2, marked: true });
    expect(summarizeSafety([flag(1), flag(120)], now)).toEqual({ recent: 1, marked: false });
    expect(summarizeSafety([review(1, { unsafe: false, privacy_rating: 5 })], now).recent).toBe(0);
    const match = (list) => matchesFilters(summarizePlace(list, now), new Set(['unsafe']));
    expect(match([flag(1), flag(2)])).toBe(true);
    expect(match([flag(1)])).toBe(false);
  });

  it('accepts an unsafe report as a real answer on its own', () => {
    expect(hasAnswer({ unsafe: true })).toBe(true);
    expect(hasAnswer({ unsafe: false })).toBe(false);
  });
});
