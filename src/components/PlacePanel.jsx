import { X, PencilLine } from 'lucide-react';
import ReviewSummary from './ReviewSummary';
import { ANSWERS, PRODUCTS, RATINGS, reviewDate, summarizePlace } from '../lib/aggregate';

function ReviewItem({ review, mine }) {
  const facts = [
    ...PRODUCTS.filter((p) => review[p.key]).map((p) => `${p.label}: ${ANSWERS[review[p.key]].toLowerCase()}`),
    ...RATINGS.filter((r) => review[r.key]).map((r) => `${r.label}: ${review[r.key]}/5`),
  ];
  const edited = review.updated_at !== review.created_at;
  return (
    <li className="py-3">
      <p className="text-sm text-muted">
        {edited ? 'Updated' : 'Posted'} {reviewDate(review).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        {mine && <strong className="ml-2 text-plum">Your review</strong>}
      </p>
      {review.written_review && <p className="mt-1 break-words whitespace-pre-line">{review.written_review}</p>}
      {review.unsafe && <p className="mt-1 text-sm font-semibold text-no">Reported feeling unsafe here</p>}
      <ul className="mt-1 text-sm text-muted">{facts.map((f) => <li key={f}>{f}</li>)}</ul>
    </li>
  );
}

export default function PlacePanel({ shop, reviews, status, myReview, onReview, onRetry, onClose }) {
  const sorted = [...reviews].sort((a, b) => reviewDate(b) - reviewDate(a));
  return (
    <aside aria-label="Shop details" className="floating fixed inset-x-0 bottom-0 z-20 flex max-h-[68dvh] flex-col rounded-t-2xl sm:top-20 sm:right-auto sm:bottom-4 sm:left-4 sm:max-h-none sm:w-[25rem] sm:rounded-2xl">
      <div className="flex items-start gap-2 border-b border-line py-3 pr-2 pl-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl leading-tight font-bold break-words">{shop.name}</h2>
          <p className="mt-1 text-sm text-muted">{shop.address}</p>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close shop details"><X size={20} /></button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-3">
        {status === 'loading' && <p role="status" className="text-muted">Loading community reviews…</p>}
        {status === 'error' && (
          <div role="alert" className="error-box">
            Community reviews could not be loaded, so we don’t know whether this shop has any.
            <button className="btn-quiet mt-2" onClick={onRetry}>Try again</button>
          </div>
        )}
        {status === 'ready' && reviews.length === 0 && (
          <p className="rounded-lg bg-lavender p-4">No community reviews yet. Be the first to share your experience.</p>
        )}
        {status === 'ready' && reviews.length > 0 && (
          <>
            <ReviewSummary summary={summarizePlace(reviews)} />
            <section className="mt-5">
              <h3 className="font-bold">Recent reviews</h3>
              <ul className="divide-y divide-line">
                {sorted.slice(0, 20).map((r) => <ReviewItem key={r.id} review={r} mine={r.id === myReview?.id} />)}
              </ul>
            </section>
          </>
        )}
        <p className="mt-4 text-xs break-all text-muted">Name and address © OpenStreetMap contributors. Place ID: {shop.id}</p>
      </div>

      <div className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button className="btn-primary w-full" onClick={onReview} disabled={status !== 'ready'}>
          <PencilLine size={18} /> {myReview ? 'Edit your review' : 'Add a review'}
        </button>
      </div>
    </aside>
  );
}
