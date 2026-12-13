import { FILTERS, RECENT_DAYS } from '../lib/aggregate';

export default function FilterPanel({ active, onChange, matches, status }) {
  const toggle = (id) => {
    const next = new Set(active);
    if (next.has(id)) next.delete(id); else next.add(id);
    onChange(next);
  };
  return (
    <div role="group" aria-label="Filters" className="floating absolute top-20 right-3 left-3 z-30 rounded-xl p-3 sm:right-auto sm:left-4 sm:w-[25rem]">
      {FILTERS.map((f) => (
        <label key={f.id} className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-plum" checked={active.has(f.id)} onChange={() => toggle(f.id)} />
          {f.label}
        </label>
      ))}
      <p className="mt-1 text-xs text-muted">Product filters use the newest report from the last {RECENT_DAYS} days. Privacy needs at least 3 ratings.</p>
      <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
        <p role="status" className="text-sm font-semibold">
          {status !== 'ready' ? 'Reviews not loaded' : `${matches} reviewed shop${matches === 1 ? '' : 's'} match${matches === 1 ? 'es' : ''}`}
        </p>
        <button className="btn-quiet" disabled={!active.size} onClick={() => onChange(new Set())}>Clear</button>
      </div>
    </div>
  );
}
