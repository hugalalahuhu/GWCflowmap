import { useCallback, useEffect, useState } from 'react';
import { supabase, friendlyError } from './supabase';
import { fetchLocations, fetchMyReviews, fetchReviews } from './reviews';

// Session, public reviews, marker locations and the signed-in person's own reviews.
export function useCommunity() {
  const [data, setData] = useState({ reviews: [], locations: [], status: 'loading', error: '' });
  const [user, setUser] = useState(null);
  const [mine, setMine] = useState({ userId: null, rows: [] });

  const reload = useCallback(async () => {
    try {
      const [reviews, locations] = await Promise.all([fetchReviews(), fetchLocations()]);
      setData({ reviews, locations, status: 'ready', error: '' });
    } catch (e) {
      setData((d) => ({ ...d, status: 'error', error: friendlyError(e) }));
    }
  }, []);

  const reloadMine = useCallback(async (userId) => {
    if (!userId) return setMine({ userId: null, rows: [] });
    try {
      setMine({ userId, rows: await fetchMyReviews() });
    } catch (e) {
      setData((d) => ({ ...d, status: 'error', error: friendlyError(e) }));
    }
  }, []);

  useEffect(() => {
    reload();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    window.addEventListener('online', reload);
    return () => {
      listener.subscription.unsubscribe();
      window.removeEventListener('online', reload);
    };
  }, [reload]);

  useEffect(() => { reloadMine(user?.id); }, [user?.id, reloadMine]);

  return {
    ...data,
    user,
    // Never show one account's reviews to the next one.
    myReviews: user && mine.userId === user.id ? mine.rows : [],
    myReviewsReady: !user || mine.userId === user.id,
    retry: () => { setData((d) => ({ ...d, status: 'loading', error: '' })); reload(); reloadMine(user?.id); },
    refresh: () => Promise.all([reload(), reloadMine(user?.id)]),
  };
}
