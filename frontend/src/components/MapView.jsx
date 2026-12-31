import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { formatDay } from '../dates';
import { hasPin } from '../locations';
import { coverUrl } from '../media';

// Fix default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Shows a number when several memories share the spot
function pinIcon(count) {
  const number = count > 1 ? `<span class="map-pin-count">${count}</span>` : '';
  return new L.DivIcon({
    className: '',
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:var(--pink-dark,#db2777);transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)">${number}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -30]
  });
}

// One pin per exact lat/lng, holding every memory there. A memory with several
// locations appears at each of them, but only once per pin.
function groupByPoint(memories) {
  const points = new Map();
  memories.forEach(m => m.locations.filter(hasPin).forEach(l => {
    const key = `${l.lat},${l.lng}`;
    if (!points.has(key)) points.set(key, { key, position: [l.lat, l.lng], entries: new Map() });
    const { entries } = points.get(key);
    if (!entries.has(m._id)) entries.set(m._id, { m, labels: new Set() });
    const label = [l.place, l.city].filter(Boolean).join(', ');
    if (label) entries.get(m._id).labels.add(label);
  }));
  return [...points.values()].map(p => ({
    ...p,
    entries: [...p.entries.values()].map(({ m, labels }) => ({ m, label: [...labels].join(' · ') }))
  }));
}

const monthYear = m => formatDay(m.date, { month: 'short', year: 'numeric' });

function SinglePopup({ entry: { m, label }, onClick }) {
  const cover = coverUrl(m.photos, m.coverIndex);
  return (
    <div style={{ cursor: 'pointer' }} onClick={onClick}>
      <strong>{m.title}</strong><br />
      {label && <>{label}<br /></>}
      <span style={{ fontSize: 12, color: '#666' }}>{monthYear(m)}</span>
      {cover && (
        <img src={cover} alt="" style={{ width: '100%', marginTop: 6, borderRadius: 6, maxHeight: 80, objectFit: 'cover' }} />
      )}
    </div>
  );
}

function GroupPopup({ entries, onMemoryClick }) {
  return (
    <div className="map-group">
      <strong>{entries.length} memories here</strong>
      {entries.map(({ m, label }) => {
        const cover = coverUrl(m.photos, m.coverIndex);
        return (
          <button key={m._id} type="button" onClick={() => onMemoryClick(m._id)}>
            {cover ? <img src={cover} alt="" loading="lazy" /> : <span className="map-group-blank">📸</span>}
            <span className="map-group-text">
              <strong>{m.title}</strong>
              {label && <span>{label}</span>}
              <span>{monthYear(m)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function MapView({ memories, onMemoryClick }) {
  const points = groupByPoint(memories);
  const center = points.length > 0 ? points[0].position : [20, 0];

  return (
    <MapContainer center={center} zoom={points.length > 0 ? 5 : 2} className="map-container" scrollWheelZoom>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
      />
      {points.map(({ key, position, entries }) => (
        <Marker key={key} position={position} icon={pinIcon(entries.length)}>
          <Popup maxHeight={280} minWidth={entries.length > 1 ? 220 : 50}>
            {entries.length > 1
              ? <GroupPopup entries={entries} onMemoryClick={onMemoryClick} />
              : <SinglePopup entry={entries[0]} onClick={() => onMemoryClick(entries[0].m._id)} />}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
