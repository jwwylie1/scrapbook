import { useState, useEffect, useRef } from 'react';
import { getRestaurants, createRestaurant, updateRestaurant, deleteRestaurant, deleteRestaurantPhoto } from '../api';
import LocationSearch from '../components/LocationSearch';
import Drawer from '../components/Drawer';
import { PickedPreview, MediaTile, MediaViewer } from '../components/Media';
import { MAX_RESTAURANT_MEDIA, coverUrl, pickFiles, saveError, uploadAll } from '../media';
import { formatDay } from '../dates';
import { useAuth } from '../context/AuthContext';

const CUISINES = ['American', 'Italian', 'Mexican', 'Japanese', 'Chinese', 'Thai', 'Indian', 'Mediterranean', 'Greek', 'French', 'Korean', 'Vietnamese', 'Middle Eastern', 'Spanish', 'Cuban', 'Dessert', 'Other'];

const SORT_OPTIONS = [
  { key: 'score', label: 'Top Rated' },
  { key: 'recent', label: 'Recent' },
  { key: 'name', label: 'A–Z' }
];

function overallScore(r) {
  const { taste, vibe, service, value } = r.ratings || {};
  if (!taste) return null;
  let score = taste * 0.35;
  let weight = 0.35;
  if (vibe)    { score += vibe    * 0.30;  weight += 0.30; }
  if (service) { score += service * 0.175; weight += 0.175; }
  if (value)   { score += value   * 0.175; weight += 0.175; }
  return +(score / weight).toFixed(1);
}

function scoreColor(s) {
  if (!s) return 'var(--text-muted)';
  if (s >= 8) return '#16a34a';
  if (s >= 6) return '#d97706';
  return '#dc2626';
}

function formatDate(d) {
  if (!d) return '';
  return formatDay(d, { month: 'short', year: 'numeric' });
}

export default function RestaurantJournal() {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('score');
  const [showAdd, setShowAdd] = useState(false);
  const [detailTarget, setDetailTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [search, setSearch] = useState('');
  const [visitedByFilter, setVisitedByFilter] = useState(null);

  useEffect(() => { load(visitedByFilter); }, [visitedByFilter]);

  async function load(filter = visitedByFilter) {
    setLoading(true);
    try {
      const params = filter ? { visitedBy: filter } : {};
      const r = await getRestaurants(params);
      setRestaurants(r.data);
    } finally {
      setLoading(false);
    }
  }

  const sorted = [...restaurants]
    .filter(r => !search || r.name.toLowerCase().includes(search.toLowerCase()) || r.cuisine?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sort === 'score') return (overallScore(b) || 0) - (overallScore(a) || 0);
      if (sort === 'recent') return new Date(b.createdAt) - new Date(a.createdAt);
      return a.name.localeCompare(b.name);
    });

  return (
    <div>
      <div className="page-header">
        <span className="page-title">Eats</span>
        <button className="icon-btn" onClick={() => setShowAdd(true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
      </div>

      <input type="text" placeholder="🔍 Search restaurants…" value={search}
        onChange={e => setSearch(e.target.value)} style={{ marginBottom: 12 }} />

      <div className="filter-row" style={{ marginBottom: 8 }}>
        {SORT_OPTIONS.map(o => (
          <button key={o.key} className={`chip${sort === o.key ? ' active' : ''}`} onClick={() => setSort(o.key)}>
            {o.label}
          </button>
        ))}
      </div>

      <div className="filter-row" style={{ marginBottom: 12 }}>
        {['Both', 'Jonathan', 'Panayiota'].map(person => (
          <button key={person} className={`chip${visitedByFilter === person ? ' active' : ''}`}
            onClick={() => setVisitedByFilter(v => v === person ? null : person)}>
            {person}
          </button>
        ))}
        {visitedByFilter && (
          <button className="chip" onClick={() => setVisitedByFilter(null)}>Clear ✕</button>
        )}
      </div>

      {loading ? <div className="spinner" /> : sorted.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🍽️</div>
          <div className="empty-state-text">No restaurants yet — add your first!</div>
        </div>
      ) : (
        <div className="restaurant-list">
        {sorted.map((r, i) => {
          const score = overallScore(r);
          const cardBg = r.visitedBy === 'Jonathan' ? '#dbeeff' : r.visitedBy === 'Panayiota' ? '#fde8f0' : undefined;
          return (
            <div key={r._id} className="restaurant-card" onClick={() => setDetailTarget(r)}
              style={cardBg ? { background: cardBg } : undefined}>
              <div className="restaurant-rank">#{i + 1}</div>
              <div className="restaurant-info">
                <div className="restaurant-name">{r.name}</div>
                <div className="restaurant-meta">
                  {r.cuisine && <span>{r.cuisine}</span>}
                  {r.location?.city && <span> · {r.location.city}{r.location.country ? `, ${r.location.country}` : ''}</span>}
                  {r.dateVisited && <span> · First visited {formatDate(r.dateVisited)}</span>}
                  {r.timesVisited > 1 && <span> · {r.timesVisited}x</span>}
                </div>
                {r.ratings && (
                  <div className="score-breakdown">
                    {[['Taste', r.ratings.taste], ['Value', r.ratings.value], ['Vibe', r.ratings.vibe], ['Service', r.ratings.service]].map(([k, v]) => v ? (
                      <div key={k} className="score-item"><span>{k}</span><span>{v}</span></div>
                    ) : null)}
                  </div>
                )}
                {r.notes && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6, fontStyle: 'italic' }}>"{r.notes}"</div>}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
                {score && <div className="restaurant-score" style={{ color: scoreColor(score) }}>{score}</div>}
                {coverUrl(r.photos) && (
                  <img loading="lazy" src={coverUrl(r.photos)} alt="" style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover', opacity: 0.85 }} />
                )}
              </div>
            </div>
          );
        })}
        </div>
      )}

      {showAdd && (
        <RestaurantForm user={user} onClose={() => setShowAdd(false)} onSaved={() => { setShowAdd(false); load(visitedByFilter); }} />
      )}
      {detailTarget && !editTarget && (
        <RestaurantDetail
          restaurant={detailTarget}
          onClose={() => setDetailTarget(null)}
          onEdit={() => { setEditTarget(detailTarget); setDetailTarget(null); }}
        />
      )}
      {editTarget && (
        <RestaurantForm user={user} existing={editTarget} onClose={() => setEditTarget(null)}
          onSaved={() => { setEditTarget(null); load(visitedByFilter); }}
          onDeleted={() => { setEditTarget(null); load(visitedByFilter); }} />
      )}
    </div>
  );
}

function RestaurantDetail({ restaurant: r, onClose, onEdit }) {
  const score = overallScore(r);
  const [viewing, setViewing] = useState(null);

  if (viewing !== null) return (
    <MediaViewer items={r.photos} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
  );

  return (
    <Drawer onClose={onClose} title={null}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', lineHeight: 1.2 }}>{r.name}</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            {r.cuisine && <span>{r.cuisine}</span>}
            {r.location?.city && <span> · {r.location.city}{r.location.country ? `, ${r.location.country}` : ''}</span>}
          </div>
        </div>
        {score && (
          <div style={{ flexShrink: 0, marginLeft: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 36, fontWeight: 800, color: scoreColor(score), lineHeight: 1 }}>{score}</div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>score</div>
          </div>
        )}
      </div>

      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {r.dateVisited && <span>First visited {formatDate(r.dateVisited)}</span>}
        {r.timesVisited > 1 && <span>· {r.timesVisited}x visited</span>}
      </div>

      {r.photos?.length > 0 && (
        <div style={{ margin: '0 -20px 20px', padding: '0 20px' }}>
          <div className="photo-carousel">
            {r.photos.map((p, i) => (
              <MediaTile key={i} media={p} height={220} onOpen={() => setViewing(i)} />
            ))}
          </div>
        </div>
      )}

      {r.ratings && Object.values(r.ratings).some(Boolean) && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>Ratings</div>
          {[['Taste', r.ratings.taste], ['Value', r.ratings.value], ['Vibe', r.ratings.vibe], ['Service', r.ratings.service]].map(([k, v]) => v ? (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span style={{ width: 60, fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', flexShrink: 0 }}>{k}</span>
              <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--pink-light)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${v * 10}%`, background: scoreColor(v), borderRadius: 3 }} />
              </div>
              <span style={{ width: 28, textAlign: 'right', fontWeight: 700, fontSize: 15, color: 'var(--text)', flexShrink: 0 }}>{v}</span>
            </div>
          ) : null)}
        </div>
      )}

      {r.notes && (
        <div style={{ background: 'var(--pink-light)', borderRadius: 'var(--radius-sm)', padding: '12px 14px', marginBottom: 20, fontStyle: 'italic', fontSize: 14, color: 'var(--text)' }}>
          "{r.notes}"
        </div>
      )}

      <button className="btn-primary" onClick={onEdit}>Edit</button>
      <button className="btn-secondary" onClick={onClose}>Close</button>
    </Drawer>
  );
}

function RatingRow({ label, value, onChange }) {
  return (
    <div className="rating-row">
      <span className="rating-label">{label}</span>
      <input type="range" min="1" max="10" step="0.5" value={value || 5} className="rating-slider"
        onChange={e => onChange(+e.target.value)} />
      <span className="rating-value">{value || '–'}</span>
    </div>
  );
}

function RestaurantForm({ user, existing, onClose, onSaved, onDeleted }) {
  const [name, setName] = useState(existing?.name || '');
  const [cuisine, setCuisine] = useState(existing?.cuisine || '');
  const [location, setLocation] = useState(() => {
    if (existing?.location?.city) {
      return {
        label: [existing.location.city, existing.location.country].filter(Boolean).join(', '),
        city: existing.location.city || '',
        state: existing.location.state || '',
        country: existing.location.country || '',
        lat: existing.location.lat,
        lng: existing.location.lng
      };
    }
    return null;
  });
  const [city, setCity] = useState(existing?.location?.city || '');
  const [state, setState] = useState(existing?.location?.state || '');
  const [country, setCountry] = useState(existing?.location?.country || '');
  const [dateVisited, setDateVisited] = useState(existing?.dateVisited?.slice(0, 10) || '');
  const [taste, setTaste] = useState(existing?.ratings?.taste || null);
  const [value, setValue] = useState(existing?.ratings?.value || null);
  const [vibe, setVibe] = useState(existing?.ratings?.vibe || null);
  const [service, setService] = useState(existing?.ratings?.service || null);
  const [timesVisited, setTimesVisited] = useState(existing?.timesVisited || 1);
  const [visitedBy, setVisitedBy] = useState(existing?.visitedBy || 'Both');
  const [notes, setNotes] = useState(existing?.notes || '');
  const [existingPhotos, setExistingPhotos] = useState(existing?.photos || []);
  const [newPhotos, setNewPhotos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [percent, setPercent] = useState(null);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);
  const fileRef = useRef();

  function handleLocationSelect(loc) {
    setLocation(loc);
    if (loc) { setCity(loc.city); setState(loc.state); setCountry(loc.country); }
    else { setCity(''); setState(''); setCountry(''); }
  }

  async function removeExistingPhoto(publicId) {
    if (!window.confirm('Permanently delete this photo or video?')) return;
    try {
      await deleteRestaurantPhoto(existing._id, publicId);
      setExistingPhotos(p => p.filter(x => x.publicId !== publicId));
    } catch (e) {
      setError(saveError(e));
    }
  }

  function addFiles(files) {
    const total = existingPhotos.length + newPhotos.length;
    const { items, problem } = pickFiles(files, MAX_RESTAURANT_MEDIA - total);
    setNewPhotos(p => [...p, ...items]);
    setError(problem);
  }

  async function save() {
    if (!name) return;
    setSaving(true);
    setError('');
    try {
      if (newPhotos.length) setPercent(0);
      const uploaded = await uploadAll(newPhotos, setPercent);
      setPercent(null);
      const data = {
        name, cuisine, city, state, country,
        lat: location?.lat, lng: location?.lng,
        dateVisited, timesVisited, notes, addedBy: user, visitedBy,
        taste: taste || undefined, value: value || undefined,
        vibe: vibe || undefined, service: service || undefined,
        photos: uploaded
      };
      if (existing) await updateRestaurant(existing._id, data);
      else await createRestaurant(data);
      onSaved();
    } catch (e) {
      setError(saveError(e));
    } finally {
      setPercent(null);
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm('Remove this restaurant?')) return;
    await deleteRestaurant(existing._id);
    onDeleted();
  }

  return (
    <>
    <Drawer onClose={onClose} locked={saving} title={existing ? 'Edit Restaurant' : 'New Restaurant'}>

        <div className="form-group">
          <label>Name *</label>
          <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Restaurant name" />
        </div>
        <div className="form-group">
          <label>Cuisine</label>
          <select value={cuisine} onChange={e => setCuisine(e.target.value)}>
            <option value="">Select cuisine</option>
            {CUISINES.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Visited By</label>
          <div className="filter-row" style={{ marginTop: 6 }}>
            {['Both', 'Jonathan', 'Panayiota'].map(person => (
              <button key={person} type="button" className={`chip${visitedBy === person ? ' active' : ''}`}
                onClick={() => setVisitedBy(person)}>
                {person}
              </button>
            ))}
          </div>
        </div>
        <div className="form-group">
          <label>Location</label>
          <LocationSearch value={location} onChange={handleLocationSelect} />
        </div>
        {location && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: -8, marginBottom: 16 }}>
            <div><label style={{ fontSize: 11 }}>City</label><input type="text" value={city} onChange={e => setCity(e.target.value)} style={{ fontSize: 13, padding: '8px 10px' }} /></div>
            <div><label style={{ fontSize: 11 }}>State</label><input type="text" value={state} onChange={e => setState(e.target.value)} style={{ fontSize: 13, padding: '8px 10px' }} /></div>
            <div><label style={{ fontSize: 11 }}>Country</label><input type="text" value={country} onChange={e => setCountry(e.target.value)} style={{ fontSize: 13, padding: '8px 10px' }} /></div>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className="form-group">
            <label>First Visited</label>
            <input type="date" value={dateVisited} onChange={e => setDateVisited(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Times Visited</label>
            <input type="number" min="1" value={timesVisited} onChange={e => setTimesVisited(+e.target.value)} />
          </div>
        </div>

        {/* Ratings — always visible */}
        <div style={{ marginBottom: 16 }}>
          <label>Ratings</label>
          <div style={{ marginTop: 8 }}>
            <RatingRow label="Taste" value={taste} onChange={setTaste} />
            <RatingRow label="Value" value={value} onChange={setValue} />
            <RatingRow label="Vibe" value={vibe} onChange={setVibe} />
            <RatingRow label="Service" value={service} onChange={setService} />
          </div>
        </div>

        {/* Photos — only shown/managed when editing, uploadable on create too */}
        {(existingPhotos.length > 0 || newPhotos.length > 0 || true) && (
          <div style={{ marginBottom: 16 }}>
            <label>Photos & videos ({existingPhotos.length + newPhotos.length}/{MAX_RESTAURANT_MEDIA})</label>
            {(existingPhotos.length > 0 || newPhotos.length > 0) && (
              <div className="photo-carousel" style={{ marginBottom: 8 }}>
                {existingPhotos.map((p, i) => (
                  <div key={i} style={{ position: 'relative', flexShrink: 0 }}>
                    <MediaTile media={p} height={120} onOpen={() => setViewing(i)} />
                    {!saving && <button className="photo-remove" style={{ width: 26, height: 26, top: 6, right: 6 }}
                      onClick={() => removeExistingPhoto(p.publicId)}>×</button>}
                  </div>
                ))}
                {newPhotos.map((p, i) => (
                  <div key={`new-${i}`} style={{ position: 'relative', flexShrink: 0 }}>
                    <PickedPreview item={p} style={{ height: 120, width: 'auto', borderRadius: 'var(--radius-sm)', objectFit: 'cover' }} />
                    {!saving && <button className="photo-remove" style={{ width: 26, height: 26, top: 6, right: 6 }}
                      onClick={() => { URL.revokeObjectURL(p.preview); setNewPhotos(ps => ps.filter((_, j) => j !== i)); }}>×</button>}
                  </div>
                ))}
              </div>
            )}
            {!saving && existingPhotos.length + newPhotos.length < MAX_RESTAURANT_MEDIA && (
              <>
                <button className="btn-secondary" style={{ padding: '8px 16px', width: 'auto', marginTop: 0 }}
                  onClick={() => fileRef.current.click()}>
                  + Add Photos & Videos
                </button>
                <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
              </>
            )}
          </div>
        )}

        <div className="form-group">
          <label>Notes</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Anything memorable?" />
        </div>

        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="btn-primary" onClick={save} disabled={saving || !name}>
          {saving ? (percent === null ? 'Saving…' : `Uploading ${percent}%…`) : existing ? 'Save Changes' : 'Add Restaurant'}
        </button>
        {existing && (
          <button className="btn-secondary" onClick={handleDelete} disabled={saving} style={{ color: '#ef4444', borderColor: '#fca5a5', marginTop: 8 }}>
            Remove
          </button>
        )}
        <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
    </Drawer>
    {viewing !== null && existingPhotos[viewing] && (
      <MediaViewer items={existingPhotos} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
    )}
    </>
  );
}
