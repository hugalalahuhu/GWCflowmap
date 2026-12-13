import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import Dialog from './Dialog';
import { ANSWERS, PRODUCTS, RATINGS, UNSAFE_MIN, hasAnswer } from '../lib/aggregate';
import { friendlyError } from '../lib/supabase';
import { saveReview, deleteReview } from '../lib/reviews';

const chip = 'flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-line px-2 text-center text-sm has-checked:border-plum has-checked:bg-plum has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-plum';

// Radio buttons drawn as chips. "Clear" lets people skip after choosing.
function Choice({ legend, name, options, value, onChange, columns }) {
  return (
    <fieldset>
      <legend className="flex w-full items-baseline justify-between font-semibold">
        {legend}
        {value != null && <button type="button" className="px-2 text-sm font-normal text-plum underline" onClick={() => onChange(null)} aria-label={`Clear ${legend}`}>Clear</button>}
      </legend>
      <div className={`mt-1 grid gap-2 ${columns}`}>
        {options.map(([v, label]) => (
          <label key={v} className={chip}>
            <input type="radio" className="sr-only" name={name} checked={value === v} onChange={() => onChange(v)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function ReviewForm({ shop, existing, onClose, onSaved }) {
  const [form, setForm] = useState(() => existing ?? {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  async function run(action, message) {
    setBusy(true);
    setError('');
    try {
      await action();
      await onSaved(message);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    if (!hasAnswer(form)) {
      setError('Answer at least one question, or report the place as unsafe.');
      return;
    }
    run(() => saveReview(shop.id, form, existing?.id), existing ? 'Review updated' : 'Review posted. Thank you.');
  }

  return (
    <Dialog title={existing ? 'Edit your review' : 'Add a review'} onClose={onClose}>
      <p className="font-semibold">{shop.name}</p>
      <p className="mb-4 text-sm text-muted">Answer only what you know. Everything here is public, without your name.</p>
      <form onSubmit={submit} className="space-y-6">
        <div className="space-y-4">
          <h3 className="text-base font-bold">What could you buy there?</h3>
          {PRODUCTS.map((p) => (
            <Choice key={p.key} legend={p.label} name={p.key} value={form[p.key]} onChange={set(p.key)} options={Object.entries(ANSWERS)} columns="grid-cols-2 sm:grid-cols-4" />
          ))}
        </div>
        <div className="space-y-4">
          <h3 className="text-base font-bold">How was buying it? <span className="text-sm font-normal text-muted">1 is poor, 5 is excellent</span></h3>
          {RATINGS.map((r) => (
            <Choice key={r.key} legend={r.label} name={r.key} value={form[r.key]} onChange={set(r.key)} options={[1, 2, 3, 4, 5].map((n) => [n, n])} columns="grid-cols-5" />
          ))}
        </div>
        <div className="rounded-xl border border-no/30 bg-no/5 p-4">
          <label className="flex cursor-pointer items-start gap-3 font-semibold">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-no" checked={form.unsafe === true} onChange={(e) => set('unsafe')(e.target.checked)} />
            <span className="flex items-center gap-1.5"><ShieldAlert size={18} className="text-no" />I felt unsafe at this place</span>
          </label>
          <p className="mt-2 pl-8 text-sm text-muted">Tick this only if the place or its surroundings felt dangerous, for example because of harassment, threats, or poor lighting. After {UNSAFE_MIN} recent reports, the shop is marked unsafe on the map.</p>
        </div>
        <label className="block font-semibold">Anything else? <span className="font-normal text-muted">Optional</span>
          <textarea className="input mt-1 py-2 font-normal" rows={3} maxLength={1000} value={form.written_review ?? ''} onChange={(e) => set('written_review')(e.target.value)} />
          <span className="text-sm font-normal text-muted">Please don’t name staff or include personal details.</span>
        </label>
        {error && <p role="alert" className="error-box">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : existing ? 'Save changes' : 'Post review'}</button>
        {existing && (
          <button type="button" disabled={busy} className="min-h-11 w-full font-semibold text-no underline" onClick={() => (confirming ? run(() => deleteReview(existing.id), 'Review deleted') : setConfirming(true))}>
            {confirming ? 'Tap again to delete permanently' : 'Delete review'}
          </button>
        )}
      </form>
    </Dialog>
  );
}
