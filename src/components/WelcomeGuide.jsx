import { useState } from 'react';
import { ChevronLeft, ChevronRight, Droplet, MapPin, PencilLine, Search, ShieldAlert, SlidersHorizontal, Store } from 'lucide-react';
import Dialog from './Dialog';

const KEY = 'flowmap:guide-seen';
export function guideSeen() {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function markGuideSeen() {
  try { localStorage.setItem(KEY, '1'); } catch { /* storage unavailable */ }
}

function Pin({ kind = '', children }) {
  const size = kind === 'pin-result' ? 24 : 36;
  return (
    <div className="grid shrink-0 place-items-center" style={{ width: 44, height: 44 }}>
      <div className={`pin ${kind}`} style={{ width: size, height: size }}><span>{children}</span></div>
    </div>
  );
}

const STEPS = [
  {
    title: 'Welcome to FlowMap',
    icon: Droplet,
    body: (
      <>
        <p><strong>The problem:</strong> Have you ever went to a shop to a buy tampons? Or anything girl related for that matter. It can be awkward specially if the person behind the counter doesn't respond well. Worse even, they might be some creep. Women aren't harrassed in some secret places. Its in these public places where people can be a little discreet..</p>
        <p className="mt-3"><strong>FlowMap:</strong> a community map where people report which shops sell pads, tampons, and cups, how private and comfortable the visit was, and whether the place felt unsafe.</p>
        <p className="mt-3 text-sm text-muted">Browsing needs no account. Reviews never show a name.</p>
        <p>THIS IS A DEMO NOT A PUBLIC WEBSITE JUST YET. HENCE THERE IS NO DATA. BUT YOU CAN START THE CYCLE WITH THE SHOPS YOU VISITED. I ASK OF YOU TO DO SO.</p>

      </>
    ),
  },
  {
    title: 'Find a shop',
    icon: Search,
    body: (
      <ul className="space-y-3">
        <li className="flex gap-3"><Search size={20} className="mt-0.5 shrink-0 text-plum" /><span>Type a shop name or a place, then press <strong>Enter</strong>.</span></li>
        <li className="flex gap-3"><Store size={20} className="mt-0.5 shrink-0 text-plum" /><span>Search for “pharmacy” to list pharmacies on the map.</span></li>
        <li className="flex gap-3"><MapPin size={20} className="mt-0.5 shrink-0 text-plum" /><span>Zoom in, then tap <strong>Show shops in this area</strong>.</span></li>
      </ul>
    ),
  },
  {
    title: 'Read the pins',
    icon: MapPin,
    body: (
      <>
        <ul className="space-y-1">
          <li className="flex items-center gap-3"><Pin>3</Pin><span>A shop with reviews. The number is how many.</span></li>
          <li className="flex items-center gap-3"><Pin kind="pin-result" /><span>A shop on the map with no reviews yet.</span></li>
          <li className="flex items-center gap-3"><Pin kind="pin-unsafe">!</Pin><span>A shop the community marked as unsafe.</span></li>
          <li className="flex items-center gap-3"><Pin kind="pin-selected" /><span>The shop you opened.</span></li>
        </ul>
        <p className="mt-3">Tap any pin to see which products are available and how people rated privacy, staff, and comfort.</p>
      </>
    ),
  },
  {
    title: 'Share your experience',
    icon: PencilLine,
    body: (
      <>
        <p>Choose a shop, tap <strong>Add a review</strong>, and log in. Answer only what you know: product availability, ratings from 1 to 5, and whether you felt safe.</p>
        <p className="mt-3">Your review is public, but your name and account are never shown. You can edit or delete it later from your profile.</p>
      </>
    ),
  },
  {
    title: 'Report unsafe places',
    icon: ShieldAlert,
    body: (
      <>
        <p>If a shop or its surroundings felt dangerous, tick <strong>I felt unsafe at this place</strong> in your review.</p>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>One report adds a warning to the shop’s page.</li>
          <li>Two reports within 90 days mark the shop with a dark “!” pin.</li>
          <li>Reports expire after 90 days, so a place that improves is not marked forever.</li>
        </ul>
      </>
    ),
  },
  {
    title: 'Filter the map',
    icon: SlidersHorizontal,
    body: (
      <>
        <p>Open the filter button in the search bar to show only shops that match what you need, such as pads, tampons, cups, a high privacy rating, or places marked unsafe.</p>
        <p className="mt-3">Reports older than 90 days are not counted as current.</p>
      </>
    ),
  },
];

export default function WelcomeGuide({ onClose }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const Icon = current.icon;
  const last = step === STEPS.length - 1;

  return (
    <Dialog title="How FlowMap works" onClose={onClose}>
      <div key={step} className="guide-step">
        <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-blush text-rose">
          <Icon size={28} />
        </div>
        <h3 className="mb-3 text-2xl font-extrabold">{current.title}</h3>
        <div className="max-w-[32rem] text-base leading-relaxed">{current.body}</div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <div className="flex gap-1.5" role="img" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span key={s.title} className={`h-2 rounded-full transition-all ${i === step ? 'w-6 bg-rose' : 'w-2 bg-line'}`} />
          ))}
        </div>
        <div className="flex gap-2">
          {step > 0 && (
            <button className="btn-quiet" onClick={() => setStep(step - 1)}><ChevronLeft size={18} />Back</button>
          )}
          {last
            ? <button className="btn-primary" onClick={onClose}>Start exploring</button>
            : <button className="btn-primary" onClick={() => setStep(step + 1)}>Next<ChevronRight size={18} /></button>}
        </div>
      </div>
      {!last && (
        <button className="mt-4 text-sm font-semibold text-muted underline" onClick={onClose}>Skip the guide</button>
      )}
    </Dialog>
  );
}
