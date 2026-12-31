import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getMemories, updateMemory, deleteMemory, deleteMemoryPhoto, addComment } from '../api';
import { formatDay } from '../dates';
import { useAuth } from '../context/AuthContext';
import LocationsInput from '../components/LocationsInput';
import { fromRows, fullLabel, toRows } from '../locations';
import { CoverButton, PickedPreview, MediaTile, MediaViewer } from '../components/Media';
import { MAX_MEMORY_MEDIA, pickFiles, saveError, uploadAll } from '../media';

function formatDate(d) {
  return formatDay(d, { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function MemoryDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [memory, setMemory] = useState(null);
  const [editing, setEditing] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(true);
  const fileRef = useRef();
  const quickAddRef = useRef();

  // Edit state
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editLocations, setEditLocations] = useState([]);
  const [places, setPlaces] = useState([]);
  const [newPhotos, setNewPhotos] = useState([]);
  const [newCover, setNewCover] = useState(null); // cover picked from newPhotos, which can only be saved with them
  const [savingCover, setSavingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [percent, setPercent] = useState(null);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);

  useEffect(() => { load(); }, [id]);

  async function load() {
    setLoading(true);
    try {
      const r = await getMemories();
      const m = r.data.find(x => x._id === id);
      setPlaces([...new Set(r.data.flatMap(x => x.locations.map(l => l.place)).filter(Boolean))].sort());
      if (m) {
        setMemory(m);
        setEditTitle(m.title);
        setEditDate(m.date?.slice(0, 10) || '');
        setEditLocations(toRows(m.locations));
      }
    } finally {
      setLoading(false);
    }
  }

  // New photos are stored after the saved ones
  const newCoverIndex = newPhotos.indexOf(newCover);
  const coverIndex = newCoverIndex === -1 ? memory?.coverIndex : memory.photos.length + newCoverIndex;

  // Saves right away, leaving other unsaved edits alone
  async function chooseCover(index) {
    setNewCover(null);
    if (index === memory.coverIndex) return;
    setError('');
    setSavingCover(true);
    try {
      setMemory((await updateMemory(id, { coverIndex: index })).data);
    } catch (e) {
      setError(saveError(e));
    } finally {
      setSavingCover(false);
    }
  }

  async function saveEdit() {
    setSaving(true);
    setError('');
    try {
      if (newPhotos.length) setPercent(0);
      const uploaded = await uploadAll(newPhotos, setPercent);
      setPercent(null);
      const r = await updateMemory(id, {
        title: editTitle, date: editDate, locations: fromRows(editLocations),
        coverIndex: newCoverIndex === -1 ? undefined : coverIndex,
        photos: uploaded
      });
      setMemory(r.data);
      setEditLocations(toRows(r.data.locations));
      newPhotos.forEach(p => URL.revokeObjectURL(p.preview));
      setNewPhotos([]);
      setNewCover(null);
      setEditing(false);
    } catch (e) {
      setError(saveError(e));
    } finally {
      setPercent(null);
      setSaving(false);
    }
  }

  // The add tile: uploads and saves right away, without edit mode
  async function quickAdd(files) {
    const { items, problem } = pickFiles(files, MAX_MEMORY_MEDIA - memory.photos.length);
    setError(problem);
    if (!items.length) return;
    setSaving(true);
    setPercent(0);
    try {
      const uploaded = await uploadAll(items, setPercent);
      setPercent(null);
      setMemory((await updateMemory(id, { photos: uploaded })).data);
      items.forEach(p => URL.revokeObjectURL(p.preview));
    } catch (e) {
      // Hand over to the edit form, where Save Changes retries the unfinished ones
      setNewPhotos(p => [...p, ...items]);
      setEditing(true);
      setError(saveError(e));
    } finally {
      setPercent(null);
      setSaving(false);
    }
  }

  async function removePhoto(publicId) {
    if (!window.confirm('Permanently delete this photo or video?')) return;
    try {
      const r = await deleteMemoryPhoto(id, publicId);
      setMemory(r.data);
    } catch (e) {
      setError(saveError(e));
    }
  }

  async function submitComment() {
    if (!commentText.trim()) return;
    const r = await addComment(id, user, commentText.trim());
    setMemory(r.data);
    setCommentText('');
  }

  async function handleDelete() {
    if (!window.confirm('Delete this memory?')) return;
    await deleteMemory(id);
    navigate('/memories');
  }

  if (loading) return <div className="spinner" />;
  if (!memory) return <div className="empty-state"><div className="empty-state-icon">🔍</div><div>Memory not found</div></div>;

  const photoCount = memory.photos.length;
  const showAddTile = !editing && photoCount < MAX_MEMORY_MEDIA;

  return (
    <div>
      <div className="page-header">
        <button className="icon-btn" onClick={() => navigate('/memories')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        </button>
        <span className="page-title" style={{ fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {memory.title}
        </span>
        <button className="icon-btn" disabled={saving} onClick={() => setEditing(e => !e)} style={{ color: editing ? 'var(--pink-dark)' : undefined }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
      </div>

      <div className={`memory-detail${memory.photos?.length > 0 ? ' has-photos' : ''}`}>
      {/* Photo carousel */}
      {(photoCount > 0 || showAddTile) && (
        <div className={`photo-carousel${photoCount === 1 ? ' one-photo' : ''}`}>
          {memory.photos.map((p, i) => (
            <div key={i} style={{ position: 'relative', flexShrink: 0 }}>
              <MediaTile media={p} height={260} onOpen={() => setViewing(i)} />
              {editing && <CoverButton selected={coverIndex === i} disabled={saving || savingCover} onSelect={() => chooseCover(i)} />}
              {editing && !saving && !savingCover && (
                <button className="photo-remove" style={{ width: 28, height: 28, top: 8, right: 8 }} onClick={() => removePhoto(p.publicId)}>×</button>
              )}
            </div>
          ))}
          {showAddTile && (
            <button type="button" className={`add-tile${photoCount === 0 ? ' alone' : ''}`} disabled={saving}
              onClick={() => quickAddRef.current.click()}>
              {saving ? (percent === null ? 'Saving…' : `Uploading ${percent}%…`) : (
                <><span className="add-tile-plus" aria-hidden="true">+</span>{photoCount ? 'Add more photos' : 'Add photos'}</>
              )}
            </button>
          )}
        </div>
      )}
      <input ref={quickAddRef} type="file" accept="image/*,video/*" multiple hidden
        onChange={e => { quickAdd(e.target.files); e.target.value = ''; }} />

      {viewing !== null && memory.photos[viewing] && (
        <MediaViewer items={memory.photos} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}

      <div className="memory-side">
      {!editing && error && <div className="form-error" role="alert">{error}</div>}
      {/* Edit form */}
      {editing ? (
        <div style={{ marginTop: 16 }}>
          <div className="form-group">
            <label>Title</label>
            <input type="text" value={editTitle} onChange={e => setEditTitle(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Date</label>
            <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} />
          </div>

          <LocationsInput rows={editLocations} onChange={setEditLocations} places={places} disabled={saving} />

          {newPhotos.length > 0 && (
            <div className="photo-grid" style={{ marginBottom: 12 }}>
              {newPhotos.map((p, i) => (
                <div key={i} className="photo-thumb-wrap">
                  <PickedPreview item={p} className="photo-thumb" />
                  <CoverButton selected={coverIndex === memory.photos.length + i} disabled={saving} onSelect={() => setNewCover(p)} />
                  {!saving && <button className="photo-remove" onClick={() => {
                    URL.revokeObjectURL(p.preview);
                    setNewPhotos(ps => ps.filter((_, j) => j !== i));
                  }}>×</button>}
                </div>
              ))}
            </div>
          )}

          {!saving && (memory.photos.length + newPhotos.length) < MAX_MEMORY_MEDIA && (
            <>
              <button className="btn-secondary" onClick={() => fileRef.current.click()}>+ Add Photos & Videos</button>
              <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={e => {
                const { items, problem } = pickFiles(e.target.files, MAX_MEMORY_MEDIA - memory.photos.length - newPhotos.length);
                setNewPhotos(p => [...p, ...items]);
                setError(problem);
                e.target.value = '';
              }} />
            </>
          )}

          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="btn-primary" onClick={saveEdit} disabled={saving}>{!saving ? 'Save Changes' : percent === null ? 'Saving…' : `Uploading ${percent}%…`}</button>
          <button className="btn-secondary" onClick={handleDelete} disabled={saving} style={{ color: '#ef4444', borderColor: '#fca5a5', marginTop: 8 }}>
            Delete Memory
          </button>
        </div>
      ) : (
        <div style={{ marginTop: 16 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>{memory.title}</h2>
          <div className="memory-meta" style={{ marginTop: 6, fontSize: 14, gap: 10 }}>
            <span>📅 {formatDate(memory.date)}</span>
            {memory.locations.map((l, i) => <span key={i}>📍 {fullLabel(l)}</span>)}
            <span style={{ marginLeft: 'auto' }}>by {memory.createdBy}</span>
          </div>
        </div>
      )}

      {/* Comments */}
      <div style={{ marginTop: 24 }}>
        <div style={{ fontWeight: 700, marginBottom: 12, color: 'var(--text-muted)', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Comments ({memory.comments?.length || 0})
        </div>
        {memory.comments?.map((c, i) => (
          <div key={i} className="comment">
            <div className="comment-avatar">{c.author[0]}</div>
            <div className="comment-bubble">
              <div className="comment-author">{c.author}</div>
              <div className="comment-text">{c.text}</div>
            </div>
          </div>
        ))}
        <div className="comment-input-row">
          <input type="text" placeholder="Add a comment…" value={commentText}
            onChange={e => setCommentText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && submitComment()} />
          <button onClick={submitComment}>Send</button>
        </div>
      </div>
      </div>
      </div>
    </div>
  );
}
