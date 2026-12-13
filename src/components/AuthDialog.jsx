import { useState } from 'react';
import Dialog from './Dialog';
import { supabase, friendlyError } from '../lib/supabase';

export default function AuthDialog({ reason, onClose }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const signingUp = mode === 'signup';

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data, error: authError } = signingUp
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      if (data.session) onClose(true);
      else setSent(true);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <Dialog title="Check your email" onClose={() => onClose(false)}>
        <p>If <strong className="break-all">{email}</strong> is new here, a confirmation link is on its way. Open it, then log in. If you already have an account, just log in.</p>
        <button className="btn-primary mt-4 w-full" onClick={() => { setSent(false); setMode('login'); }}>Back to log in</button>
      </Dialog>
    );
  }
  return (
    <Dialog title={signingUp ? 'Create an account' : 'Log in'} onClose={() => onClose(false)}>
      {reason && <p className="mb-4 text-muted">{reason}</p>}
      <form onSubmit={submit} className="space-y-4">
        <label className="block font-semibold">Email
          <input className="input mt-1 font-normal" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block font-semibold">Password
          <input className="input mt-1 font-normal" type="password" required minLength={signingUp ? 8 : undefined} autoComplete={signingUp ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          {signingUp && <span className="text-sm font-normal text-muted">At least 8 characters</span>}
        </label>
        {error && <p role="alert" className="error-box">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : signingUp ? 'Create account' : 'Log in'}</button>
      </form>
      <button type="button" className="mt-3 min-h-11 w-full font-semibold text-plum underline" onClick={() => { setMode(signingUp ? 'login' : 'signup'); setError(''); }}>
        {signingUp ? 'I already have an account' : 'Create an account'}
      </button>
      <p className="mt-2 text-sm text-muted">Your email is never shown with your reviews.</p>
    </Dialog>
  );
}
