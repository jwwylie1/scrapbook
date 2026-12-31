import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { coverUrl } from '../media';

// Fix default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const pinIcon = new L.DivIcon({
  className: '',
  html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:var(--pink-dark,#db2777);transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -30]
});

export default function MapView({ memories, onMemoryClick }) {
  const withCoords = memories.filter(m => m.location?.lat && m.location?.lng);
  const center = withCoords.length > 0
    ? [withCoords[0].location.lat, withCoords[0].location.lng]
    : [20, 0];

  return (
    <MapContainer center={center} zoom={withCoords.length > 0 ? 5 : 2} className="map-container" scrollWheelZoom>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
      />
      {withCoords.map(m => (
        <Marker key={m._id} position={[m.location.lat, m.location.lng]} icon={pinIcon}>
          <Popup>
            <div style={{ cursor: 'pointer' }} onClick={() => onMemoryClick(m._id)}>
              <strong>{m.title}</strong><br />
              {m.location.place && <>{m.location.place}<br /></>}
              <span style={{ fontSize: 12, color: '#666' }}>
                {new Date(m.date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </span>
              {coverUrl(m.photos) && (
                <img src={coverUrl(m.photos)} alt="" style={{ width: '100%', marginTop: 6, borderRadius: 6, maxHeight: 80, objectFit: 'cover' }} />
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
