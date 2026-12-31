import { useEffect, useState } from 'react';
import { compatibleVideoUrl, downloadOriginal, fullSizeUrl, imageUrl, isVideo } from '../media';

// Preview of a file that hasn't been uploaded yet
export function PickedPreview({ item, ...props }) {
  return item.video
    ? <video src={`${item.preview}#t=0.001`} muted playsInline preload="metadata" {...props} />
    : <img src={item.preview} alt="" loading="lazy" decoding="async" {...props} />;
}

// Saved photo or video in a carousel
export function MediaTile({ media, height, onOpen }) {
  const src = imageUrl(media);
  return (
    <button type="button" className="media-tile" style={{ height }} onClick={onOpen}
      aria-label={isVideo(media) ? 'Play video' : 'Open photo'}>
      {src
        ? <img src={src} alt="" loading="lazy" width={media.width} height={media.height} />
        : <span className="media-tile-blank" />}
      {isVideo(media) && <span className="media-play">▶</span>}
    </button>
  );
}

// Sits on a photo in the edit form to choose the memory's cover
export function CoverButton({ selected, onSelect, disabled }) {
  return (
    <button type="button" className={`cover-btn${selected ? ' selected' : ''}`} aria-pressed={selected}
      disabled={disabled} onClick={onSelect}>{selected ? '★ Cover' : 'Set as cover'}</button>
  );
}

function VideoPlayer({ media }) {
  const [attempt, setAttempt] = useState(0);
  const src = attempt === 0 ? media.url : attempt === 1 ? compatibleVideoUrl(media) : null;
  if (!src) return <div className="viewer-note">This browser can't play this video. Download the original to watch it.</div>;
  return <video key={src} src={src} controls autoPlay playsInline onError={() => setAttempt(a => a + 1)} />;
}

export function MediaViewer({ items, index, onIndex, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const m = items[index];

  useEffect(() => {
    setError('');
    function onKey(e) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
      if (e.key === 'ArrowRight' && index < items.length - 1) onIndex(index + 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, items.length, onClose, onIndex]);

  async function download() {
    setBusy(true);
    setError('');
    try {
      await downloadOriginal(m);
    } catch {
      setError("Couldn't download. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label="Photo viewer">
      <div className="viewer-bar">
        <span>{index + 1} / {items.length}</span>
        <button type="button" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="viewer-stage">
        {isVideo(m)
          ? <VideoPlayer key={m.publicId} media={m} />
          : <img key={m.publicId} src={imageUrl(m, 'large')} alt="" />}
      </div>
      {error && <div className="viewer-note" role="alert">{error}</div>}
      <div className="viewer-bar">
        <button type="button" disabled={index === 0} onClick={() => onIndex(index - 1)} aria-label="Previous">‹</button>
        {!isVideo(m) && <a href={fullSizeUrl(m)} target="_blank" rel="noreferrer">View full size</a>}
        <button type="button" disabled={busy} onClick={download}>{busy ? 'Downloading…' : 'Download original'}</button>
        <button type="button" disabled={index === items.length - 1} onClick={() => onIndex(index + 1)} aria-label="Next">›</button>
      </div>
    </div>
  );
}
