import { ShieldAlert } from 'lucide-react';
import { ANSWERS, PRODUCTS, RATINGS, MIN_FOR_AVERAGE, UNSAFE_MIN, RECENT_DAYS, timeAgo } from '../lib/aggregate';

const COLOR = { available: 'bg-yes', sometimes: 'bg-some', unavailable: 'bg-no' };
// Shape differs as well as colour, so the strip reads without colour vision.
const HEIGHT = { available: 'h-5', sometimes: 'h-3.5', unavailable: 'h-2' };
const MAX_MARKS = 12;

function ReportStrip({ reports }) {
  const shown = reports.slice(0, MAX_MARKS).reverse();
  const text = shown.map((r) => `${ANSWERS[r.answer]}, ${timeAgo(r.date)}`).join('; ');
  return (
    <div className="mt-1.5 flex h-5 items-end gap-1" role="img" aria-label={`Reports, oldest to newest: ${text}`}>
      {shown.map((r, i) => (
        <span key={i} title={`${ANSWERS[r.answer]}, ${timeAgo(r.date)}`} className={`w-2.5 rounded-sm ${COLOR[r.answer]} ${HEIGHT[r.answer]}`} />
      ))}
    </div>
  );
}

export default function ReviewSummary({ summary }) {
  const { overall, products, ratings, count, safety } = summary;
  return (
    <>
      {safety.recent > 0 && (
        <div role="note" className={`mb-3 flex gap-3 rounded-xl border p-3 ${safety.marked ? 'border-no bg-no/10' : 'border-some/40 bg-some/10'}`}>
          <ShieldAlert size={22} className={`mt-0.5 shrink-0 ${safety.marked ? 'text-no' : 'text-some'}`} />
          <p className="text-sm">
            {safety.marked
              ? <><strong>Marked unsafe.</strong> {safety.recent} people reported feeling unsafe here in the last {RECENT_DAYS} days.</>
              : <><strong>1 recent safety report.</strong> One person felt unsafe here in the last {RECENT_DAYS} days. A shop is marked unsafe after {UNSAFE_MIN} reports.</>}
          </p>
        </div>
      )}
      <p className="mt-1">
        <strong>{count}</strong> community review{count === 1 ? '' : 's'}
        {overall.average != null
          ? <>, rated <strong>{overall.average.toFixed(1)}</strong> out of 5 from {overall.count}</>
          : <span className="text-muted">. An overall rating appears after {MIN_FOR_AVERAGE} rated reviews.</span>}
      </p>

      <section className="mt-5">
        <h3 className="font-bold">Product availability</h3>
        <ul className="mt-1 divide-y divide-line">
          {PRODUCTS.map((p) => {
            const s = products[p.key];
            return (
              <li key={p.key} className="py-2.5">
                <div className="font-semibold">{p.label}</div>
                <div className="text-sm">{s.headline}</div>
                {s.reports.length > 0 && (
                  <>
                    <ReportStrip reports={s.reports} />
                    <div className="mt-1 text-xs text-muted">{s.reports.length} report{s.reports.length === 1 ? '' : 's'}, latest {timeAgo(s.latest.date)}</div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted">Each mark is one report, newest on the right. Tall: available. Medium: sometimes. Short: unavailable. Stock can change.</p>
      </section>

      <section className="mt-5">
        <h3 className="font-bold">Buying experience</h3>
        <dl className="mt-1 space-y-3">
          {RATINGS.map((r) => {
            const s = ratings[r.key];
            return (
              <div key={r.key}>
                <dt className="flex justify-between gap-3">
                  <span>{r.label}</span>
                  {s.average != null && <strong className="whitespace-nowrap">{s.average.toFixed(1)} / 5</strong>}
                </dt>
                <dd>
                  {s.average != null && (
                    <div className="mt-1 h-2 rounded-full bg-lavender" aria-hidden="true"><div className="h-2 rounded-full bg-plum" style={{ width: `${(s.average / 5) * 100}%` }} /></div>
                  )}
                  <span className="text-xs text-muted">
                    {s.count === 0 ? 'No ratings yet'
                      : s.average != null ? `${s.count} ratings`
                      : `${s.count} rating${s.count === 1 ? '' : 's'} (${s.values.join(', ')} out of 5), too few to average`}
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
    </>
  );
}
