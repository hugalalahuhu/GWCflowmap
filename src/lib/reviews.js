import { supabase } from './supabase';
import { PRODUCTS, RATINGS } from './aggregate';

const PAGE = 1000;
const FIELDS = [...PRODUCTS.map((p) => p.key), ...RATINGS.map((r) => r.key), 'written_review', 'unsafe'];

async function fetchAll(table, columns, order) {
  const rows = [];
  for (;;) {
    const { data, error } = await supabase
      .from(table).select(columns).order(order).range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

export const fetchReviews = () => fetchAll('public_reviews', '*', 'id');
export const fetchLocations = () => fetchAll('place_locations', 'place_id,latitude,longitude', 'place_id');

// Row level security limits this to the signed-in person's own rows.
export const fetchMyReviews = () => fetchAll('reviews', '*', 'id');

export async function saveReview(placeId, form, existingId) {
  const values = Object.fromEntries(FIELDS.map((k) => [k, form[k] ?? null]));
  values.written_review = values.written_review?.trim() || null;
  values.unsafe = form.unsafe === true;
  const query = existingId
    ? supabase.from('reviews').update(values).eq('id', existingId)
    : supabase.from('reviews').insert({ ...values, place_id: placeId });
  const { error } = await query.select('id').single();
  if (error) throw error;
}

export async function deleteReview(id) {
  const { error } = await supabase.from('reviews').delete().eq('id', id).select('id').single();
  if (error) throw error;
}

export async function saveLocation(placeId, { lat, lng }) {
  const { error } = await supabase.rpc('save_place_location', {
    p_place_id: placeId, p_latitude: lat, p_longitude: lng,
  });
  if (error) throw error;
}
