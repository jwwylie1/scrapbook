import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);

const BookIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>
  </svg>
);

const ForkIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>
    <line x1="12" y1="7" x2="12" y2="13"/><line x1="12" y1="13" x2="6" y2="17"/><line x1="12" y1="13" x2="18" y2="17"/>
  </svg>
);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
  </svg>
);

export default function Navbar() {
  const { user, logout } = useAuth();
  return (
    <nav className="navbar">
      <span className="nav-brand">Jonayota 💕</span>
      <NavLink to="/" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`} end>
        <HomeIcon /><span>Home</span>
      </NavLink>
      <NavLink to="/memories" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
        <BookIcon /><span>Memories</span>
      </NavLink>
      <NavLink to="/restaurants" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
        <ForkIcon /><span>Eats</span>
      </NavLink>
      <button className="nav-item" onClick={logout} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
        <UserIcon /><span className="nav-user-short">{user?.split('')[0]}…</span><span className="nav-user-full">{user}</span>
      </button>
    </nav>
  );
}
