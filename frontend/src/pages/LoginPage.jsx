import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const [name, setName] = useState(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(name, password);
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't reach the server. Try again.");
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div>
        <div className="login-title">Jonayota 💕</div>
        <div className="login-subtitle" style={{ marginTop: 8 }}>{name ? `Hi ${name}!` : 'Who are you?'}</div>
      </div>
      {!name ? (
        <div className="login-buttons">
          <button className="btn-login" onClick={() => setName('Jonathan')}>Jonathan</button>
          <button className="btn-login" onClick={() => setName('Panayiota')}>Panayiota</button>
        </div>
      ) : (
        <form className="login-buttons" onSubmit={submit}>
          <input type="password" aria-label="Password" placeholder="Password" autoComplete="current-password"
            autoFocus value={password} onChange={e => setPassword(e.target.value)} />
          {error && <div role="alert" style={{ color: '#dc2626', fontSize: 14, textAlign: 'center' }}>{error}</div>}
          <button className="btn-login" type="submit" disabled={loading || !password}>
            {loading ? 'Signing in…' : 'Enter'}
          </button>
          <button className="btn-secondary" type="button" disabled={loading}
            onClick={() => { setName(null); setPassword(''); setError(''); }}>Back</button>
        </form>
      )}
    </div>
  );
}
