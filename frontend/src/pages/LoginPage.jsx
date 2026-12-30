import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  return (
    <div className="login-page">
      <div>
        <div className="login-title">Jonayota 💕</div>
        <div className="login-subtitle" style={{ marginTop: 8 }}>Who are you?</div>
      </div>
      <div className="login-buttons">
        <button className="btn-login" onClick={() => login('Jonathan')}>Jonathan</button>
        <button className="btn-login" onClick={() => login('Panayiota')}>Panayiota</button>
      </div>
    </div>
  );
}
