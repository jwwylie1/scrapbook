import { useState, useRef, useEffect, useCallback } from 'react';

const MAPBOX_TOKEN = process.env.REACT_APP_MAPBOX_TOKEN;

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

function parseContext(feature) {
  const ctx = feature.context || [];
  let city = '', state = '', country = '';

  // feature itself might be the city/place
  const type = feature.place_type?.[0];
  if (type === 'place' || type === 'locality') city = feature.text;

  ctx.forEach(c => {
    if (c.id.startsWith('place.') || c.id.startsWith('locality.')) city = city || c.text;
    if (c.id.startsWith('region.')) state = c.text;
    if (c.id.startsWith('country.')) country = c.text;
  });

  return { city, state, country };
}

export default function LocationSearch({ value, onChange }) {
  const [query, setQuery] = useState(value?.label || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef();

  useEffect(() => {
    if (value?.label && query !== value.label) setQuery(value.label);
  }, [value?.label]);

  useEffect(() => {
    function handleClick(e) {
      if (!containerRef.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const search = useCallback(debounce(async (q) => {
    if (q.length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json`
        + `?access_token=${MAPBOX_TOKEN}&limit=6&language=en`
        + `&types=country,region,place,locality,neighborhood,address,poi`;
      const res = await fetch(url);
      const data = await res.json();
      setResults(data.features || []);
      setOpen(true);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, 350), []);

  function handleInput(e) {
    const q = e.target.value;
    setQuery(q);
    if (!q) { onChange(null); setResults([]); setOpen(false); return; }
    search(q);
  }

  function select(feature) {
    const [lng, lat] = feature.center;
    const { city, state, country } = parseContext(feature);
    const label = feature.place_name;
    setQuery(label);
    setOpen(false);
    onChange({ label, city, state, country, lat, lng });
  }

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <div style={{ position: 'relative' }}>
        <input
          type="text"
          value={query}
          onChange={handleInput}
          onFocus={() => results.length && setOpen(true)}
          placeholder="Search a place…"
          style={{ paddingRight: 36 }}
        />
        {loading && (
          <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 12, color: 'var(--text-muted)' }}>…</span>
        )}
        {query && !loading && (
          <button onClick={() => { setQuery(''); onChange(null); setResults([]); setOpen(false); }}
            style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', fontSize: 16, color: 'var(--text-muted)', cursor: 'pointer', lineHeight: 1 }}>
            ×
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 500,
          background: 'white', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
          boxShadow: 'var(--shadow-lg)', marginTop: 4, overflow: 'hidden'
        }}>
          {results.map((r, i) => (
            <div key={r.id}
              onClick={() => select(r)}
              style={{
                padding: '10px 14px', cursor: 'pointer', fontSize: 14,
                borderTop: i > 0 ? '1px solid var(--pink-light)' : 'none',
                lineHeight: 1.4
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--pink-light)'}
              onMouseLeave={e => e.currentTarget.style.background = 'white'}
            >
              <div style={{ fontWeight: 600, color: 'var(--text)' }}>{r.text}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {r.place_name.split(',').slice(1).join(',').trim()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
