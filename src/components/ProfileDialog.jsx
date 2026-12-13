import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import Dialog from './Dialog';
import { supabase, friendlyError } from '../lib/supabase';
import { getShop } from '../lib/osm';
import { timeAgo } from '../lib/aggregate';

function ShopName({ placeId }) {
  const [name, setName] = useState('Loading shop name…');
  useEffect(() => {
    getShop(placeId).then((s) => setName(s.name), () => setName('Shop name unavailable'));
  }, [placeId]);
  return <span className="font-semibold">{name}</span>;
}

export default function ProfileDialog({ user, myReviews, onOpenShop, onClose, onLoggedOut }) {
  const [error, setError] = useState('');
  async function logOut() {
    const { error: e } = await supabase.auth.signOut({ scope: 'local' });
    if (e) setError(friendlyError(e));
    else onLoggedOut();
  }
  return (
    <Dialog title="Your profile" onClose={onClose}>
      <p className="font-semibold break-all">{user.email}</p>
      <p className="text-sm text-muted">Joined {new Date(user.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}. Only you can see this.</p>
      <h3 className="mt-5 mb-1 font-bold">Your reviews ({myReviews.length})</h3>
      {myReviews.length === 0 && <p className="text-muted">You have not reviewed a shop yet.</p>}
      <ul className="divide-y divide-line">
        {myReviews.map((r) => (
          <li key={r.id}>
            <button className="flex min-h-14 w-full flex-col items-start justify-center text-left hover:bg-lavender" onClick={() => onOpenShop(r.place_id)}>
              <ShopName placeId={r.place_id} />
              <span className="text-sm text-muted">Updated {timeAgo(r.updated_at)}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="error-box mt-3">{error}</p>}
      <button className="btn-quiet mt-5 w-full" onClick={logOut}><LogOut size={18} /> Log out</button>
    </Dialog>
  );
}
