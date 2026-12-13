import { forwardRef, useRef, useState } from 'react';
import { Droplet, Search, X, SlidersHorizontal } from 'lucide-react';
import { categoryOf, searchError, searchPlaces, shopsInArea } from '../lib/osm';
import { boundsOf } from './MapView';

const SearchBar = forwardRef(function SearchBar({ map, onSelect, onResults, filterCount, filtersOpen, onToggleFilters }, inputRef) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  function reset() {
    latest.current++;
    if (results) onResults([]);
    setResults(null);
    setMessage('');
    setBusy(false);
  }

  function choose(place) {
    setOpen(false);
    onSelect(place);
  }

  // Search runs only when asked: Nominatim does not allow search-as-you-type.
  async function submit(e) {
    e.preventDefault();
    const text = query.trim();
    if (!map || !text || busy) return;
    const run = ++latest.current;
    setOpen(true);
    setBusy(true);
    setMessage('Searching…');
    try {
      const category = categoryOf(text);
      const found = category ? await shopsInArea(category, boundsOf(map)) : await searchPlaces(text, boundsOf(map));
      if (run !== latest.current) return;
      setResults(found);
      onResults(found.filter((p) => p.reviewable));
      setMessage(found.length ? '' : `Nothing found for “${text}”. Try another name, or move the map.`);
    } catch (err) {
      if (run === latest.current) setMessage(searchError(err));
    } finally {
      if (run === latest.current) setBusy(false);
    }
  }

  return (
    <div className="relative min-w-0 flex-1 sm:max-w-[25rem]">
      <form role="search" onSubmit={submit} className="floating flex items-center rounded-2xl">
        <span aria-hidden="true" className="font-display hidden items-center gap-1.5 border-r border-line py-1 pr-3 pl-4 text-lg font-extrabold text-plum sm:flex">
          <Droplet size={18} className="fill-rose text-rose" />FlowMap
        </span>
        <button type="submit" className="icon-btn text-muted" aria-label="Search" disabled={!map || busy}><Search size={18} /></button>
        <input
          ref={inputRef}
          className="min-h-12 w-full min-w-0 bg-transparent px-2 text-base outline-none"
          aria-label="Search for a shop or pharmacy"
          placeholder="Search, then press Enter"
          enterKeyHint="search"
          value={query}
          disabled={!map}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          onChange={(e) => { setQuery(e.target.value); reset(); setOpen(true); }}
        />
        {query && <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => { setQuery(''); reset(); }}><X size={18} /></button>}
        <button type="button" className={`icon-btn relative ${filterCount ? 'bg-lavender text-plum' : ''}`} aria-label={`Filters, ${filterCount} on`} aria-expanded={filtersOpen} onClick={() => { setOpen(false); onToggleFilters(); }}>
          <SlidersHorizontal size={18} />
          {filterCount > 0 && <span className="absolute top-0.5 right-0.5 rounded-full bg-plum px-1.5 text-xs font-bold text-white">{filterCount}</span>}
        </button>
      </form>
      {open && (results?.length > 0 || message) && (
        <div className="floating absolute inset-x-0 top-full z-30 mt-2 max-h-[55dvh] overflow-y-auto rounded-xl py-1">
          {message && <p role="status" className="px-4 py-3 text-sm">{message}</p>}
          <ul>
            {results?.map((r) => (
              <li key={r.id}>
                <button type="button" className="block min-h-12 w-full px-4 py-2 text-left hover:bg-lavender" onClick={() => choose(r)}>
                  <span className="block font-semibold">{r.name}</span>
                  <span className="block text-sm text-muted">{r.address}</span>
                </button>
              </li>
            ))}
          </ul>
          {results?.length > 0 && <p className="px-4 py-1 text-right text-xs text-muted">Data © OpenStreetMap contributors</p>}
        </div>
      )}
    </div>
  );
});
export default SearchBar;
