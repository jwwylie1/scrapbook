import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMemoryStats, getRestaurantCount } from '../api';

const ANNIVERSARY = new Date('2024-03-22T00:00:00');

function getDiff(now) {
  const ms = now - ANNIVERSARY;
  const totalSecs = Math.floor(ms / 1000);
  const ss = totalSecs % 60;
  const totalMins = Math.floor(totalSecs / 60);
  const mm = totalMins % 60;
  const totalHours = Math.floor(totalMins / 60);
  const hh = totalHours % 24;
  const dd = Math.floor(totalHours / 24);
  return { dd, hh, mm, ss, totalDays: dd };
}

function getDiffYMD(now) {
  let y = now.getFullYear() - ANNIVERSARY.getFullYear();
  let mo = now.getMonth() - ANNIVERSARY.getMonth();
  let d = now.getDate() - ANNIVERSARY.getDate();
  if (d < 0) { mo--; const prev = new Date(now.getFullYear(), now.getMonth(), 0); d += prev.getDate(); }
  if (mo < 0) { y--; mo += 12; }
  const hh = now.getHours();
  const mm = now.getMinutes();
  const ss = now.getSeconds();
  return { y, mo, d, hh, mm, ss };
}

function pad(n, w = 2) { return String(n).padStart(w, '0'); }

export default function HomePage() {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState('ddhhmm'); // 'ddhhmm' | 'yymmddhhmm'
  const [tick, setTick] = useState(new Date());
  const [stats, setStats] = useState({ countries: 0, states: 0, cities: 0, countryList: [], stateList: [], cityList: [] });
  const [restCount, setRestCount] = useState(0);
  const intervalRef = useRef(null);

  useEffect(() => {
    getMemoryStats().then(r => setStats(r.data)).catch(() => {});
    getRestaurantCount().then(r => setRestCount(r.data.count)).catch(() => {});
  }, []);

  useEffect(() => {
    if (expanded) {
      intervalRef.current = setInterval(() => setTick(new Date()), 1000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [expanded]);

  const diff = getDiff(tick);
  const ymd = getDiffYMD(tick);

  const timerDisplay = mode === 'ddhhmm'
    ? `${diff.dd}d ${pad(diff.hh)}h ${pad(diff.mm)}m ${pad(diff.ss)}s`
    : `${ymd.y}y ${pad(ymd.mo)}m ${pad(ymd.d)}d ${pad(ymd.hh)}h ${pad(ymd.mm)}m ${pad(ymd.ss)}s`;

  return (
    <div>
      <div className="home-header">
        <div className="home-names">Jonathan & Panayiota</div>
        <div className="home-date">Together since March 22, 2024</div>
      </div>

      <div className="widgets-grid">
        {/* Days together */}
        {!expanded ? (
          <div className="widget wide" onClick={() => setExpanded(true)}>
            <div className="widget-icon">💕</div>
            <div className="widget-number">{diff.totalDays}</div>
            <div className="widget-label">Days Together</div>
          </div>
        ) : (
          <div className="days-expanded">
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8, textAlign: 'center' }}>Time together</div>
            <div className="days-timer">{timerDisplay}</div>
            <div className="days-toggle">
              <button className={mode === 'ddhhmm' ? 'active' : ''} onClick={() => setMode('ddhhmm')}>DD:HH:MM:SS</button>
              <button className={mode === 'yymmddhhmm' ? 'active' : ''} onClick={() => setMode('yymmddhhmm')}>YY:MM:DD:HH:MM</button>
            </div>
            <button className="btn-secondary" style={{ marginTop: 12, padding: '8px 0' }} onClick={() => setExpanded(false)}>
              Collapse
            </button>
          </div>
        )}

        {/* Countries */}
        <div className="widget" onClick={() => navigate('/memories', { state: { filterType: 'country' } })}>
          <div className="widget-icon">🌍</div>
          <div className="widget-number">{stats.countries}</div>
          <div className="widget-label">Countries</div>
        </div>

        {/* States */}
        <div className="widget" onClick={() => navigate('/memories', { state: { filterType: 'state' } })}>
          <div className="widget-icon">🗺️</div>
          <div className="widget-number">{stats.states}</div>
          <div className="widget-label">States</div>
        </div>

        {/* Cities */}
        <div className="widget" onClick={() => navigate('/memories', { state: { filterType: 'city' } })}>
          <div className="widget-icon">🏙️</div>
          <div className="widget-number">{stats.cities}</div>
          <div className="widget-label">Cities</div>
        </div>

        {/* Restaurants */}
        <div className="widget" onClick={() => navigate('/restaurants')}>
          <div className="widget-icon">🍽️</div>
          <div className="widget-number">{restCount}</div>
          <div className="widget-label">Restaurants</div>
        </div>
      </div>
    </div>
  );
}
