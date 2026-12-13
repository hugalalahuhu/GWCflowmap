import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, PencilLine, CircleUserRound, CircleHelp, Store } from 'lucide-react';
import MapView, { boundsOf } from './components/MapView';
import SearchBar from './components/SearchBar';
import FilterPanel from './components/FilterPanel';
import PlacePanel from './components/PlacePanel';
import ReviewForm from './components/ReviewForm';
import AuthDialog from './components/AuthDialog';
import ProfileDialog from './components/ProfileDialog';
import WelcomeGuide, { guideSeen, markGuideSeen } from './components/WelcomeGuide';
import { useCommunity } from './lib/useCommunity';
import { getShop, lookupShops, remember, searchError, shopsInArea } from './lib/osm';
import { saveLocation } from './lib/reviews';
import { groupByPlace, matchesFilters, summarizePlace } from './lib/aggregate';

const MAX_LOOKUPS = 50; // one lookup request per visit for places with no saved location
const MIN_AREA_ZOOM = 15; // keeps "shops in this area" requests small

export default function App() {
  const community = useCommunity();
  const { user, reviews, status, locations, myReviews } = community;
  const [map, setMap] = useState(null);
  const [zoom, setZoom] = useState(15);
  const [areaBusy, setAreaBusy] = useState(false);
  const [shop, setShop] = useState(null);
  const [results, setResults] = useState([]);
  const [area, setArea] = useState([]);
  const [filters, setFilters] = useState(() => new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [dialog, setDialog] = useState(() => (guideSeen() ? null : 'help')); // 'help' | 'auth' | 'profile' | 'review'
  const [wantsReview, setWantsReview] = useState(false);
  const [toast, setToast] = useState('');
  const [position, setPosition] = useState(null);
  const [locating, setLocating] = useState(false);
  const [looked, setLooked] = useState({});
  const searchRef = useRef(null);
  const asked = useRef(new Set());
  const selection = useRef(0);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const byPlace = useMemo(() => groupByPlace(reviews), [reviews]);
  const summaries = useMemo(
    () => new Map([...byPlace].map(([id, list]) => [id, summarizePlace(list)])), [byPlace]);
  const matching = useMemo(
    () => [...summaries].filter(([, s]) => matchesFilters(s, filters)).map(([id]) => id), [summaries, filters]);
  const saved = useMemo(
    () => new Map(locations.map((l) => [l.place_id, { lat: l.latitude, lng: l.longitude }])), [locations]);

  // Reviewed places with no saved location (expired or never saved): ask OpenStreetMap once.
  useEffect(() => {
    if (status !== 'ready') return;
    const ids = matching.filter((id) => !saved.has(id) && !asked.current.has(id))
      .slice(0, Math.max(0, MAX_LOOKUPS - asked.current.size));
    if (!ids.length) return;
    ids.forEach((id) => asked.current.add(id));
    lookupShops(ids).then((found) => {
      setLooked((l) => ({ ...l, ...Object.fromEntries(found.map((s) => [s.id, s.location])) }));
      found.filter((s) => myReviews.some((r) => r.place_id === s.id))
        .forEach((s) => saveLocation(s.id, s.location).catch(() => {}));
    }).catch(() => setToast('Some reviewed shops could not be placed on the map.'));
  }, [status, matching, saved, myReviews]);

  const markers = useMemo(() => {
    const items = [];
    const placed = new Set();
    for (const id of matching) {
      const at = saved.get(id) ?? looked[id];
      if (!at) continue;
      placed.add(id);
      const { count, safety } = summaries.get(id);
      const kind = id === shop?.id ? 'pin-selected' : safety.marked ? 'pin-unsafe' : '';
      const title = `${safety.marked ? 'Marked unsafe. ' : ''}${count} community review${count === 1 ? '' : 's'}`;
      items.push({ id, position: at, count, kind, title });
    }
    // Unreviewed search results and the selected shop. Filters hide the former.
    const extras = [...(filters.size ? [] : [...results, ...area]), ...(shop ? [shop] : [])];
    for (const s of extras) {
      if (!s.location || placed.has(s.id)) continue;
      placed.add(s.id);
      items.push({ id: s.id, position: s.location, kind: s.id === shop?.id ? 'pin-selected' : 'pin-result', title: s.name });
    }
    return items;
  }, [matching, saved, looked, summaries, results, area, shop, filters]);

  const select = useCallback((next) => {
    selection.current++;
    setShowFilters(false);
    if (!next.reviewable) {
      // A town or road: just move the map there.
      setShop(null);
      if (next.bounds) map.fitBounds(next.bounds, { maxZoom: 17 });
      return;
    }
    // Never cache a placeholder: only places with real details.
    if (next.address) remember(next);
    setShop(next);
    const z = Math.max(map.getZoom(), 16);
    // On phones, centre the pin in the part of the map above the shop sheet.
    const lift = window.innerWidth < 640 ? map.getSize().y * 0.3 : 0;
    map.setView(map.unproject(map.project(next.location, z).add([0, lift]), z), z);
  }, [map]);

  // Used by markers and the profile list.
  const openPlace = useCallback(async (placeId) => {
    if (!map) return;
    const run = ++selection.current;
    const known = [...results, ...area].find((s) => s.id === placeId);
    try {
      // An Overpass result may lack an address, so look it up if so.
      const next = known?.address ? known : await getShop(placeId).catch((e) => { if (known) return known; throw e; });
      if (run === selection.current) select(next);
    } catch {
      if (run !== selection.current) return;
      const at = saved.get(placeId);
      // Keep the reviews readable even if OpenStreetMap cannot be reached.
      if (at) select({ id: placeId, name: 'Shop name unavailable', address: '', location: at, reviewable: true });
      else setToast('Could not load that shop. Check your connection and try again.');
    }
  }, [map, results, area, saved, select]);

  async function findNearby() {
    setAreaBusy(true);
    try {
      const found = await shopsInArea('all', boundsOf(map));
      setArea(found);
      setToast(found.length
        ? `${found.length} shop${found.length === 1 ? '' : 's'} found. Tap a marker to see its reviews.`
        : 'OpenStreetMap has no pharmacies or grocery shops mapped in this area.');
    } catch (e) {
      setToast(searchError(e));
    } finally {
      setAreaBusy(false);
    }
  }

  useEffect(() => {
    if (!map || !results.length) return;
    map.fitBounds(results.map((s) => [s.location.lat, s.location.lng]), { padding: [80, 80], maxZoom: 17 });
  }, [map, results]);

  const myReview = myReviews.find((r) => r.place_id === shop?.id);

  function startReview() {
    if (!shop) {
      setToast('First choose a shop: search for it, or show the shops in this area and tap one.');
      searchRef.current?.focus();
    } else if (!user) {
      setWantsReview(true);
      setDialog('auth');
    } else {
      setDialog('review');
    }
  }

  // After logging in from "Add a review", open the form once own reviews are known.
  useEffect(() => {
    if (wantsReview && user && community.myReviewsReady) {
      setWantsReview(false);
      if (shop) setDialog('review');
    }
  }, [wantsReview, user, community.myReviewsReady, shop]);

  function locate() {
    if (!navigator.geolocation) return setToast('This browser cannot share your location. Search for an area instead.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const here = { lat: coords.latitude, lng: coords.longitude };
        setLocating(false);
        setPosition(here);
        map.setView(here, 16);
      },
      (error) => {
        setLocating(false);
        setToast(error.code === 1
          ? 'Location is blocked. Allow it in your browser settings, or search for an area instead.'
          : 'Your location could not be found. Try again, or search for an area.');
      },
      { timeout: 10000 },
    );
  }

  async function afterSave(message) {
    setDialog(null);
    setToast(message);
    if (shop.location) await saveLocation(shop.id, shop.location).catch(() => {});
    await community.refresh();
  }

  return (
    <main className={`relative h-full overflow-hidden ${shop ? 'shop-open' : ''}`}>
      <h1 className="sr-only">FlowMap</h1>
      <MapView onReady={setMap} onMove={setZoom} markers={markers} position={position} onMarkerClick={openPlace} />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start gap-2 p-3 sm:p-4 [&>*]:pointer-events-auto">
        <SearchBar ref={searchRef} map={map} onSelect={select} onResults={setResults}
          filterCount={filters.size} filtersOpen={showFilters} onToggleFilters={() => setShowFilters((v) => !v)} />
        <div className="ml-auto flex shrink-0 gap-2">
          <button className="floating btn min-h-12 rounded-2xl px-3" onClick={() => setDialog('help')}>
            <CircleHelp size={20} />
            <span className="max-sm:sr-only">How it works</span>
          </button>
          <button className="floating btn min-h-12 rounded-2xl px-3" onClick={() => setDialog(user ? 'profile' : 'auth')}>
            <CircleUserRound size={20} />
            <span className="max-sm:sr-only">{user ? 'Profile' : 'Log in'}</span>
          </button>
        </div>
      </header>

      {showFilters && <FilterPanel active={filters} onChange={setFilters} matches={matching.length} status={status} />}

      <div className="pointer-events-none absolute inset-x-3 top-20 z-10 flex flex-col items-center gap-2 sm:top-4 sm:left-[27rem] sm:right-36 [&>*]:pointer-events-auto">
        {status === 'error' && (
          <div role="alert" className="error-box floating max-w-lg bg-white">
            {community.error} <button className="font-bold underline" onClick={community.retry}>Try again</button>
          </div>
        )}
        {!shop && !showFilters && (
          <button className="floating btn rounded-full" onClick={findNearby} disabled={!map || areaBusy || zoom < MIN_AREA_ZOOM}>
            <Store size={18} /> {areaBusy ? 'Finding shops…' : zoom < MIN_AREA_ZOOM ? 'Zoom in to find shops' : 'Show shops in this area'}
          </button>
        )}
      </div>

      <div className={`absolute right-3 z-10 flex flex-col items-end gap-3 sm:right-16 sm:bottom-6 ${shop ? 'max-sm:hidden' : 'bottom-8'}`}>
        <button className="floating icon-btn size-12 rounded-xl" onClick={locate} disabled={!map || locating} aria-label="Show my location">
          <LocateFixed size={22} className={locating ? 'animate-pulse' : ''} />
        </button>
        {!shop && <button className="btn-primary min-h-12 rounded-2xl shadow-lg shadow-rose/30" onClick={startReview}><PencilLine size={18} /> Add a review</button>}
      </div>

      {shop && (
        <PlacePanel shop={shop} reviews={byPlace.get(shop.id) ?? []} status={status} myReview={myReview}
          onReview={startReview} onRetry={community.retry} onClose={() => { selection.current++; setShop(null); }} />
      )}

      {toast && (
        <div role="status" className="fixed inset-x-3 top-20 z-40 mx-auto max-w-md rounded-xl bg-ink px-4 py-3 text-center text-white shadow-lg">{toast}</div>
      )}

      {dialog === 'help' && (
        <WelcomeGuide onClose={() => { markGuideSeen(); setDialog(null); }} />
      )}
      {dialog === 'auth' && (
        <AuthDialog reason={wantsReview ? 'Log in to post a review. Browsing needs no account.' : ''}
          onClose={(ok) => { setDialog((d) => (d === 'auth' ? null : d)); if (!ok) setWantsReview(false); }} />
      )}
      {dialog === 'profile' && user && (
        <ProfileDialog user={user} myReviews={myReviews} onClose={() => setDialog(null)}
          onOpenShop={(id) => { setDialog(null); openPlace(id); }}
          onLoggedOut={() => { setDialog(null); setToast('Logged out'); }} />
      )}
      {dialog === 'review' && shop && user && (
        <ReviewForm shop={shop} existing={myReview} onClose={() => setDialog(null)} onSaved={afterSave} />
      )}
    </main>
  );
}
