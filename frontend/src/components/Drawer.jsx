import { useRef } from 'react';

// explicitClose: only the X (or the form's own Cancel) closes it, so a stray tap
// outside or a swipe down can't discard what was typed
export default function Drawer({ onClose: close, locked = false, explicitClose = false, title, children }) {
  // Locked while saving, so an upload can't be dismissed by accident
  const onClose = () => { if (!locked) close(); };
  const drawerRef = useRef();
  const startY = useRef(0);
  const dragY = useRef(0);

  function onTouchStart(e) {
    startY.current = e.touches[0].clientY;
    dragY.current = 0;
    drawerRef.current.style.transition = 'none';
  }

  function onTouchMove(e) {
    const delta = e.touches[0].clientY - startY.current;
    if (delta > 0) {
      dragY.current = delta;
      drawerRef.current.style.transform = `translateY(${delta}px)`;
    }
  }

  function onTouchEnd() {
    drawerRef.current.style.transition = 'transform 0.25s ease';
    if (dragY.current > 100 && !locked) {
      drawerRef.current.style.transform = 'translateY(100%)';
      setTimeout(onClose, 220);
    } else {
      drawerRef.current.style.transform = 'translateY(0)';
    }
    dragY.current = 0;
  }

  return (
    <div className="overlay" onClick={e => !explicitClose && e.target === e.currentTarget && onClose()}>
      <div className="drawer" ref={drawerRef}>
        {explicitClose ? (
          <button type="button" className="drawer-close" onClick={onClose} disabled={locked} aria-label="Close">×</button>
        ) : (
          <div
            className="drawer-handle"
            onClick={onClose}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            style={{ cursor: 'pointer', padding: '8px 0', margin: '-8px auto 8px', width: 60 }}
          />
        )}
        {title && <div className="drawer-title">{title}</div>}
        {children}
      </div>
    </div>
  );
}
