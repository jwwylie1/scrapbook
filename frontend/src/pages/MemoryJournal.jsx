import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getMemories, getMemoryStats, createMemory } from '../api';
import { useAuth } from '../context/AuthContext';
import MapView from '../components/MapView';
import LocationSearch from '../components/LocationSearch';
import PlaceInput from '../components/PlaceInput';
import Drawer from '../components/Drawer';
import { PickedPreview } from '../components/Media';
import { MAX_MEMORY_MEDIA, coverUrl, pickFiles, saveError, uploadAll } from '../media';

const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);
const MapIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/>
    <line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>
  </svg>
);

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function MemoryJournal() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initFilter = location.state?.filterType || null;

  const [memories, setMemories] = useState([]);
  const [stats, setStats] = useState({ countryList: [], stateList: [], cityList: [], placeList: [] });
  const [loading, setLoading] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [activeFilterType, setActiveFilterType] = useState(initFilter);
  const [activeFilter, setActiveFilter] = useState(null);

  const filterList = activeFilterType === 'country' ? stats.countryList
    : activeFilterType === 'state' ? ['Outside US', ...stats.stateList.filter(s => s !== 'Outside US')]
    : activeFilterType === 'city' ? stats.cityList
    : activeFilterType === 'place' ? stats.placeList || []
    : [];

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const params = {};
      if (activeFilter && activeFilterType) params[activeFilterType] = activeFilter;
      const [mRes, sRes] = await Promise.all([getMemories(params), getMemoryStats()]);
      setMemories(mRes.data);
      setStats(sRes.data);
    } finally {
      setLoading(false);
    }
  }

  async function applyFilter(type, value) {
    setActiveFilterType(type);
    setActiveFilter(value);
    setLoading(true);
    try {
      const params = value ? { [type]: value } : {};
      const r = await getMemories(params);
      setMemories(r.data);
    } finally {
      setLoading(false);
    }
  }

  if (showMap) return (
    <div>
      <div className="page-header">
        <button className="icon-btn" onClick={() => setShowMap(false)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        </button>
        <span className="page-title">Memory Map</span>
        <div style={{ width: 40 }} />
      </div>
      <MapView memories={memories} onMemoryClick={id => { setShowMap(false); navigate(`/memories/${id}`); }} />
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <button className="icon-btn" onClick={() => setShowMap(true)}><MapIcon /></button>
        <span className="page-title">Memories</span>
        <button className="icon-btn" onClick={() => setShowCreate(true)}><PlusIcon /></button>
      </div>

      {/* Filter type tabs */}
      <div className="filter-row" style={{ marginBottom: 6 }}>
        {[['country', '🌍 Countries'], ['state', '🗺️ States'], ['city', '🏙️ Cities'], ['place', '📍 Places']].map(([type, label]) => (
          <button key={type} className={`chip${activeFilterType === type ? ' active' : ''}`}
            onClick={() => { setActiveFilterType(t => t === type ? null : type); setActiveFilter(null); }}>
            {label}
          </button>
        ))}
        {(activeFilterType || activeFilter) && (
          <button className="chip" onClick={() => applyFilter(null, null)}>
            Clear ✕
          </button>
        )}
      </div>

      {/* Filter values */}
      {activeFilterType && filterList.length > 0 && (
        <div className="filter-row">
          {filterList.map(val => (
            <button key={val} className={`chip${activeFilter === val ? ' active' : ''}`}
              onClick={() => applyFilter(activeFilterType, activeFilter === val ? null : val)}>
              {val}
            </button>
          ))}
        </div>
      )}

      {loading ? <div className="spinner" /> : memories.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📸</div>
          <div className="empty-state-text">No memories yet — add your first one!</div>
        </div>
      ) : (
        <div className="memory-list">
        {memories.map(m => (
          <div key={m._id} className="memory-card" onClick={() => navigate(`/memories/${m._id}`)}>
            <div className="memory-cover-wrap">
              {coverUrl(m.photos)
                ? <img loading="lazy" src={coverUrl(m.photos)} alt={m.title} className="memory-photo" />
                : <div className="memory-photo-placeholder">📸</div>}
              {m.photos?.length > 1 && (
                <span className="memory-photo-count">📷 {m.photos.length}</span>
              )}
            </div>
            <div className="memory-body">
              <div className="memory-title">{m.title}</div>
              <div className="memory-meta">
                <span>{formatDate(m.date)}</span>
                {(m.location?.place || m.location?.city) && <span>📍 {[m.location.place, m.location.city, m.location.country].filter(Boolean).join(', ')}</span>}
                {m.comments?.length > 0 && <span>💬 {m.comments.length}</span>}
              </div>
            </div>
          </div>
        ))}
        </div>
      )}

      {showCreate && (
        <CreateMemoryDrawer user={user} places={stats.placeList} onClose={() => setShowCreate(false)} onSaved={() => { setShowCreate(false); loadAll(); }} />
      )}
    </div>
  );
}

function CreateMemoryDrawer({ user, places, onClose, onSaved }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState(null);
  const [place, setPlace] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('');
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [percent, setPercent] = useState(null);
  const [error, setError] = useState('');
  const fileRef = useRef();

  function handleLocationSelect(loc) {
    setLocation(loc);
    if (loc) {
      setCity(loc.city);
      setState(loc.state);
      setCountry(loc.country);
    } else {
      setCity(''); setState(''); setCountry('');
    }
  }

  function addFiles(files) {
    const { items, problem } = pickFiles(files, MAX_MEMORY_MEDIA - photos.length);
    setPhotos(p => [...p, ...items]);
    setError(problem);
  }

  function removePhoto(i) {
    setPhotos(p => { URL.revokeObjectURL(p[i].preview); return p.filter((_, j) => j !== i); });
  }

  async function save() {
    if (!title) return;
    setSaving(true);
    setError('');
    try {
      if (photos.length) setPercent(0);
      const uploaded = await uploadAll(photos, setPercent);
      setPercent(null);
      await createMemory({
        title, date, place, city, state, country,
        lat: location?.lat, lng: location?.lng,
        createdBy: user, photos: uploaded
      });
      onSaved();
    } catch (e) {
      setError(saveError(e));
    } finally {
      setPercent(null);
      setSaving(false);
    }
  }

  return (
    <Drawer onClose={onClose} locked={saving} title="New Memory">

        <div className="form-group">
          <label>Title</label>
          <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="What happened?" />
        </div>
        <div className="form-group">
          <label>Date</label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        </div>

        <div className="form-group">
          <label>Location</label>
          <LocationSearch value={location} onChange={handleLocationSelect} />
        </div>

        {/* Editable overrides shown after a place is selected */}
        {location && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: -8, marginBottom: 16 }}>
            <div>
              <label style={{ fontSize: 11 }}>City</label>
              <input type="text" value={city} onChange={e => setCity(e.target.value)} style={{ fontSize: 13, padding: '8px 10px' }} />
            </div>
            <div>
              <label style={{ fontSize: 11 }}>State</label>
              <input type="text" value={state} onChange={e => setState(e.target.value)} style={{ fontSize: 13, padding: '8px 10px' }} />
            </div>
            <div>
              <label style={{ fontSize: 11 }}>Country</label>
              <input type="text" value={country} onChange={e => setCountry(e.target.value)} style={{ fontSize: 13, padding: '8px 10px' }} />
            </div>
          </div>
        )}

        <PlaceInput value={place} onChange={setPlace} suggestions={places} />

        <label>Photos & videos ({photos.length}/{MAX_MEMORY_MEDIA})</label>
        <div className="photo-grid" style={{ marginBottom: 16 }}>
          {photos.map((p, i) => (
            <div key={i} className="photo-thumb-wrap">
              <PickedPreview item={p} className="photo-thumb" />
              {!saving && <button className="photo-remove" onClick={() => removePhoto(i)}>×</button>}
            </div>
          ))}
          {!saving && photos.length < MAX_MEMORY_MEDIA && (
            <div className="photo-upload-btn" onClick={() => fileRef.current.click()}>+</div>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />

        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="btn-primary" onClick={save} disabled={saving || !title}>
          {!saving ? 'Save Memory' : percent === null ? 'Saving…' : `Uploading ${percent}%…`}
        </button>
        <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
    </Drawer>
  );
}
